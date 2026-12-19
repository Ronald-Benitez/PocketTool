import type { SQLiteDatabase } from 'expo-sqlite';

import { APP_SCHEMA } from '../schema/tables';
import { quoteIdent } from '../schema/sql';

const addColumnIfMissing = async (
  db: SQLiteDatabase,
  tableName: string,
  columnName: string,
  definition: string
) => {
  const columns = await db.getAllAsync<{ name: string }>(
    `PRAGMA table_info(${quoteIdent(tableName)})`
  );
  if (columns.some((column) => column.name === columnName)) return;
  await db.execAsync(
    `ALTER TABLE ${quoteIdent(tableName)} ADD COLUMN ${quoteIdent(columnName)} ${definition};`
  );
};

const ZWJ = '\u200d';
const VARIATION_SELECTOR = '\ufe0f';
const SKIN_TONE = /^[\u{1F3FB}-\u{1F3FF}]$/u;
const EXTENDED_PICTOGRAPHIC = /^\p{Extended_Pictographic}$/u;

const isEmojiPart = (value: string) =>
  value === ZWJ || value === VARIATION_SELECTOR || SKIN_TONE.test(value);

/**
 * Splits a leading emoji from a category name. The emoji is an
 * Extended_Pictographic plus joiners, variation selectors and skin tones, up
 * to 4 code points as defined by the plan. Only the initial emoji moves:
 * emojis in the middle of the name stay in the text.
 */
export const splitLeadingEmoji = (
  name: string
): { emoji: string; rest: string } | null => {
  const codePoints = Array.from(name ?? '');
  if (codePoints.length === 0) return null;
  if (!EXTENDED_PICTOGRAPHIC.test(codePoints[0])) return null;

  let end = 1;
  while (end < codePoints.length && end < 4) {
    const current = codePoints[end];
    const previous = codePoints[end - 1];
    if (isEmojiPart(current)) {
      end += 1;
      continue;
    }
    if (previous === ZWJ && EXTENDED_PICTOGRAPHIC.test(current)) {
      end += 1;
      continue;
    }
    break;
  }

  // Do not leave a dangling joiner or variation selector in the emoji.
  while (end > 1 && isEmojiPart(codePoints[end - 1])) end -= 1;

  return {
    emoji: codePoints.slice(0, end).join(''),
    rest: codePoints.slice(end).join('').trim(),
  };
};

const migrateEmojiNames = async (db: SQLiteDatabase) => {
  const table = quoteIdent(APP_SCHEMA.Categories.sqlName);
  const rows = await db.getAllAsync<{ id: number; category_name: string }>(
    `SELECT id, category_name FROM ${table}
     WHERE icon_kind IS NULL OR icon_kind = 'none'
     ORDER BY id`
  );
  if (rows.length === 0) return;

  // `category_name` is unique, so a trimmed name can only be reused when no
  // other row (including soft-deleted ones) already holds it.
  const existing = await db.getAllAsync<{ category_name: string }>(
    `SELECT category_name FROM ${table}`
  );
  const taken = new Set(existing.map((row) => row.category_name));

  for (const row of rows) {
    const split = splitLeadingEmoji(row.category_name);
    if (!split) continue;

    const canRename = split.rest.length > 0 && !taken.has(split.rest);
    const nextName = canRename ? split.rest : row.category_name;

    await db.runAsync(
      `UPDATE ${table} SET icon_kind = 'emoji', icon_value = ?, category_name = ? WHERE id = ?`,
      split.emoji,
      nextName,
      row.id
    );
    if (canRename) taken.add(nextName);
  }
};

const up = async (db: SQLiteDatabase) => {
  const table = APP_SCHEMA.Categories.sqlName;

  await addColumnIfMissing(db, table, 'icon_kind', "TEXT NOT NULL DEFAULT 'none'");
  await addColumnIfMissing(db, table, 'icon_value', 'TEXT');
  await addColumnIfMissing(db, table, 'icon_color', 'TEXT');

  await migrateEmojiNames(db);
};

export default {
  version: 33,
  name: '0033_category_icons',
  up,
};
