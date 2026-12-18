import type { SQLiteDatabase } from 'expo-sqlite';

import { APP_SCHEMA } from '../schema/tables';
import {
  createIndexSql,
  createTableSql,
  createTimestampTriggerSql,
  quoteIdent,
} from '../schema/sql';

const tableExists = async (db: SQLiteDatabase, name: string) => {
  const row = await db.getFirstAsync<{ name: string }>(
    `SELECT name FROM sqlite_master WHERE type = 'table' AND lower(name) = lower(?)`,
    [name]
  );
  return row?.name ?? null;
};

/**
 * The original schema declared `category_name` with an inline UNIQUE, which
 * also covers soft-deleted rows. SQLite exposes that constraint as an
 * automatic index (`sqlite_autoindex_categories_*`) with origin `u`.
 */
const hasInlineUnique = async (db: SQLiteDatabase, table: string) => {
  const indexes = await db.getAllAsync<{ name: string; origin: string }>(
    `PRAGMA index_list(${quoteIdent(table)})`
  );
  for (const index of indexes) {
    if (index.origin !== 'u') continue;
    const columns = await db.getAllAsync<{ name: string }>(
      `PRAGMA index_info(${quoteIdent(index.name)})`
    );
    if (columns.some((column) => column.name === 'category_name')) return true;
  }
  return false;
};

const rebuildCategories = async (db: SQLiteDatabase) => {
  const table = APP_SCHEMA.Categories.sqlName;
  const legacyName = '__legacy_categories_name_unique';

  // Renaming must not rewrite the FKs of other tables to the legacy name.
  await db.execAsync('PRAGMA legacy_alter_table = ON;');
  try {
    let source = await tableExists(db, legacyName);
    if (!source) {
      await db.execAsync(
        `ALTER TABLE ${quoteIdent(table)} RENAME TO ${quoteIdent(legacyName)};`
      );
      source = legacyName;
    }

    await db.execAsync(createTableSql(APP_SCHEMA.Categories));

    const columns = await db.getAllAsync<{ name: string }>(
      `PRAGMA table_info(${quoteIdent(source)})`
    );
    const targetColumns = new Set(
      APP_SCHEMA.Categories.columns.map((column) => column.name)
    );
    const copyable = columns
      .filter((column) => targetColumns.has(column.name))
      .map((column) => quoteIdent(column.name));
    if (copyable.length > 0) {
      await db.execAsync(
        `INSERT INTO ${quoteIdent(table)} (${copyable.join(', ')})
         SELECT ${copyable.join(', ')} FROM ${quoteIdent(source)};`
      );
    }
    await db.execAsync(`DROP TABLE ${quoteIdent(source)};`);
    for (const sql of createTimestampTriggerSql(APP_SCHEMA.Categories)) {
      await db.execAsync(sql);
    }
  } finally {
    await db.execAsync('PRAGMA legacy_alter_table = OFF;');
  }
};

/**
 * Replaces the inline UNIQUE on `categories.category_name` with a partial
 * unique index (`WHERE deleted_at IS NULL`) so soft-deleted rows stop
 * reserving their name.
 */
const up = async (db: SQLiteDatabase) => {
  const table = await tableExists(db, APP_SCHEMA.Categories.sqlName);
  if (!table) return;

  if (await hasInlineUnique(db, table)) {
    await rebuildCategories(db);
  }

  for (const sql of createIndexSql(APP_SCHEMA.Categories)) {
    await db.execAsync(sql);
  }
};

export default {
  version: 34,
  name: '0034_categories_partial_unique',
  up,
};
