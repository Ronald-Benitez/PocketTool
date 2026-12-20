import type { SQLiteDatabase } from 'expo-sqlite';

import { APP_SCHEMA } from '../schema/tables';
import { createIndexSql, createTableSql } from '../schema/sql';

const up = async (db: SQLiteDatabase) => {
  const table = APP_SCHEMA.RecordImages;
  await db.execAsync(createTableSql(table));
  for (const sql of createIndexSql(table)) {
    await db.execAsync(sql);
  }
};

export default {
  version: 35,
  name: '0035_record_images',
  up,
};
