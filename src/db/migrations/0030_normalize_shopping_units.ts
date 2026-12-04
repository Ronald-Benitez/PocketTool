import type { SQLiteDatabase } from 'expo-sqlite';

import { normalizeShoppingUnit } from '../../domain/shopping/units';
import { quoteIdent } from '../schema/sql';
import { APP_SCHEMA } from '../schema/tables';

type ItemRow = {
  id: number;
  unit: string | null;
};

const up = async (db: SQLiteDatabase) => {
  const table = quoteIdent(APP_SCHEMA.ShoppingListItems.sqlName);
  const rows = await db.getAllAsync<ItemRow>(
    `SELECT id, unit
       FROM ${table}
      WHERE unit IS NOT NULL`
  );

  for (const row of rows) {
    const normalized = normalizeShoppingUnit(row.unit);
    if (normalized === row.unit) continue;
    await db.runAsync(
      `UPDATE ${table} SET unit = ? WHERE id = ?`,
      [normalized, row.id]
    );
  }
};

export default {
  version: 30,
  name: '0030_normalize_shopping_units',
  up,
};
