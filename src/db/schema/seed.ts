import type { SQLiteDatabase } from 'expo-sqlite';

import { APP_SCHEMA, type TableName } from './tables';
import { quoteIdent } from './sql';

export const seedReferenceData = async (db: SQLiteDatabase) => {
  const paymentTypes = [
    ['Credit', '#4CAF50'],
    ['Debit', '#2196F3'],
  ];
  for (const [name, color] of paymentTypes) {
    await db.runAsync(
      `INSERT OR IGNORE INTO ${quoteIdent(APP_SCHEMA.PaymentTypes.sqlName)} (payment_type_name, payment_color)
       VALUES (?, ?)`,
      name,
      color
    );
  }

  const recordTypes = [
    ['Income', '+', '#4CAF50'],
    ['Expense', '-', '#F44336'],
    ['Transfer', '=', '#FF9800'],
    ['Credit expenses', '=', '#9C27B0'],
    ['Payments', '-', '#F44376'],
  ];
  for (const [name, effect, color] of recordTypes) {
    await db.runAsync(
      `INSERT OR IGNORE INTO ${quoteIdent(APP_SCHEMA.RecordTypes.sqlName)} (type_name, effect, record_color)
       VALUES (?, ?, ?)`,
      name,
      effect,
      color
    );
  }

  const categories = ['Groceries', 'Gas', 'Entertainment', 'Utilities', 'Rent', 'Salary'];
  for (const name of categories) {
    // `category_name` is only unique among active rows (soft-deleted rows keep
    // their name free), so check every row explicitly to avoid resurrecting a
    // category the user deleted.
    await db.runAsync(
      `INSERT INTO ${quoteIdent(APP_SCHEMA.Categories.sqlName)} (category_name)
       SELECT ? WHERE NOT EXISTS (
         SELECT 1 FROM ${quoteIdent(APP_SCHEMA.Categories.sqlName)} WHERE category_name = ?
       )`,
      name,
      name
    );
  }

  const paymentMethods: [
    string,
    number,
    string,
    boolean,
    number | null,
  ][] = [
    ['Visa', 15, 'Credit', true, 500000],
    ['MasterCard', 20, 'Credit', true, 300000],
    ['Cash', 0, 'Debit', false, null],
    ['Bank Transfer', 0, 'Debit', false, null],
  ];
  for (const [
    name,
    closingDate,
    typeName,
    isCreditCard,
    creditLimit,
  ] of paymentMethods) {
    const typeRow = await db.getFirstAsync<{ id: number }>(
      `SELECT id FROM ${quoteIdent(APP_SCHEMA.PaymentTypes.sqlName)} WHERE lower(payment_type_name) = lower(?)`,
      [typeName]
    );
    await db.runAsync(
      `INSERT OR IGNORE INTO ${quoteIdent(APP_SCHEMA.PaymentMethods.sqlName)}
         (method_name, closing_date, payment_type_id, is_credit_card, credit_limit)
       VALUES (?, ?, ?, ?, ?)`,
      name,
      closingDate,
      typeRow?.id ?? null,
      isCreditCard ? 1 : 0,
      creditLimit
    );
  }
};

export const seedSampleData = async (db: SQLiteDatabase) => {
  const groupCount = await db.getFirstAsync<{ total: number }>(
    `SELECT COUNT(*) AS total FROM ${quoteIdent(APP_SCHEMA.Groups.sqlName)}`
  );
  const recordCount = await db.getFirstAsync<{ total: number }>(
    `SELECT COUNT(*) AS total FROM ${quoteIdent(APP_SCHEMA.Records.sqlName)}`
  );

  if ((groupCount?.total ?? 0) > 0 || (recordCount?.total ?? 0) > 0) {
    return;
  }

  const now = new Date();
  const month = now.getMonth();
  const periodStart = new Date(now.getFullYear(), month, 1).getTime();
  const periodEnd = new Date(
    now.getFullYear(),
    month + 1,
    0,
    23,
    59,
    59,
    999
  ).getTime();
  const result = await db.runAsync(
    `INSERT INTO ${quoteIdent(APP_SCHEMA.Groups.sqlName)} (group_name, goal, year, month, period_start, period_end, period_mode)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    'Default Group',
    500000,
    now.getFullYear(),
    month,
    periodStart,
    periodEnd,
    'calendar_month'
  );
  const groupId = result.lastInsertRowId;

  const lookupId = async (table: TableName, nameColumn: string, name: string) => {
    const row = await db.getFirstAsync<{ id: number }>(
      `SELECT id FROM ${quoteIdent(APP_SCHEMA[table].sqlName)} WHERE lower(${quoteIdent(nameColumn)}) = lower(?)`,
      [name]
    );
    return row?.id ?? null;
  };

  const incomeId = await lookupId('RecordTypes', 'type_name', 'Income');
  const expenseId = await lookupId('RecordTypes', 'type_name', 'Expense');
  const groceriesId = await lookupId('Categories', 'category_name', 'Groceries');
  const gasId = await lookupId('Categories', 'category_name', 'Gas');
  const entertainmentId = await lookupId('Categories', 'category_name', 'Entertainment');
  const rentId = await lookupId('Categories', 'category_name', 'Rent');
  const salaryId = await lookupId('Categories', 'category_name', 'Salary');
  const visaId = await lookupId('PaymentMethods', 'method_name', 'Visa');
  const cashId = await lookupId('PaymentMethods', 'method_name', 'Cash');
  const bankTransferId = await lookupId('PaymentMethods', 'method_name', 'Bank Transfer');

  const records: [number, string, number, number | null, number | null, number | null][] = [
    [100000, 'Salary for January', incomeId ?? 0, salaryId, visaId, groupId],
    [20000, 'Groceries', expenseId ?? 0, groceriesId, cashId, groupId],
    [15000, 'Gas', expenseId ?? 0, gasId, cashId, groupId],
    [10000, 'Entertainment', expenseId ?? 0, entertainmentId, bankTransferId, groupId],
    [120000, 'Rent for January', expenseId ?? 0, rentId, bankTransferId, groupId],
  ];

  for (const [amount, name, recordTypeId, categoryId, paymentMethodId, group] of records) {
    await db.runAsync(
      `INSERT INTO ${quoteIdent(APP_SCHEMA.Records.sqlName)}
       (amount, record_name, date, record_type_id, group_id, category_id, payment_method_id)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      amount,
      name,
      now.getTime(),
      recordTypeId,
      group,
      categoryId,
      paymentMethodId
    );
  }
};

export const seedDefaults = async (db: SQLiteDatabase) => {
  // Startup seeding runs on the provider's connection. `withExclusiveTransaction`
  // opens a second connection and can collide with the startup WAL lock.
  await db.withTransactionAsync(async () => {
    await seedReferenceData(db);
    await seedSampleData(db);
  });
};
