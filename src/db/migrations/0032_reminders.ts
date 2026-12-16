import type { SQLiteDatabase } from 'expo-sqlite';

import { APP_SCHEMA } from '../schema/tables';
import { createIndexSql, createTableSql } from '../schema/sql';

const up = async (db: SQLiteDatabase) => {
  const table = APP_SCHEMA.Reminders;
  await db.execAsync(createTableSql(table));
  for (const sql of createIndexSql(table)) {
    await db.execAsync(sql);
  }
};

export default {
  version: 32,
  name: '0032_reminders',
  up,
};
