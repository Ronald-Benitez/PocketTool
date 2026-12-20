const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert');
const ts = require('typescript');
const { DatabaseSync } = require('node:sqlite');

const ROOT = path.resolve(__dirname, '..');

require.extensions['.ts'] = function (module, filename) {
  const source = fs.readFileSync(filename, 'utf8');
  const output = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
      esModuleInterop: true,
      resolveJsonModule: true,
      jsx: ts.JsxEmit.ReactJSX,
    },
    fileName: filename,
  });
  module._compile(output.outputText, filename);
};

const migrateDb = require(path.join(ROOT, 'src/db/migration.ts')).default;

// The ORM imports `useSQLiteContext` from expo-sqlite, which is a React Native
// module and cannot load under plain Node. Only the ORM class is exercised here.
const Module = require('node:module');
const originalLoad = Module._load;
const originalResolve = Module._resolveFilename;
Module._load = function (request, parent, isMain) {
  if (request === 'expo-sqlite') {
    return {
      useSQLiteContext: () => {
        throw new Error('useSQLiteContext is not available outside React Native');
      },
    };
  }
  return originalLoad.call(this, request, parent, isMain);
};
Module._resolveFilename = function (request, ...args) {
  if (request.startsWith('@/')) {
    return originalResolve.call(this, path.join(ROOT, request.slice(2)), ...args);
  }
  return originalResolve.call(this, request, ...args);
};
const { SCHEMA_VERSION } = require(
  path.join(ROOT, 'src/db/schema/tables.ts')
);
const { ORM } = require(path.join(ROOT, 'src/orm/index.ts'));
const { resolveRecordSources } = require(
  path.join(ROOT, 'src/db/repositories/recordSources.ts')
);
const { buildSqlDump, validateSqlDump } = require(path.join(ROOT, 'src/db/utils/sql-dump.ts'));
const {
  BACKUP_FORMAT_VERSION,
  createBackupSql,
  parseBackupMetadata,
} = require(path.join(ROOT, 'src/db/utils/backup.ts'));
const {
  recordInputSchema,
  groupInputSchema,
  chartPreferenceInputSchema,
  budgetLineInputSchema,
  budgetPlanInputSchema,
  personSettlementInputSchema,
  savingInputSchema,
  shoppingListInputSchema,
  shoppingListItemInputSchema,
  shoppingPurchaseInputSchema,
  bagInputSchema,
  bagItemInputSchema,
  recordImageInputSchema,
  vehicleInputSchema,
} = require(path.join(ROOT, 'src/validation/entities.ts'));
const { bagTotalCents } = require(path.join(ROOT, 'src/domain/bags/totals.ts'));
const { getCreditPeriods } = require(path.join(ROOT, 'src/utils/creditPeriods.ts'));

const normalizeParams = (params) => {
  if (params.length === 1 && Array.isArray(params[0])) return params[0];
  return params;
};

const shim = (db) => ({
  execAsync: async (sql) => { db.exec(sql); },
  runAsync: async (sql, ...params) => {
    const stmt = db.prepare(sql);
    const info = stmt.run(...normalizeParams(params));
    return { lastInsertRowId: Number(info.lastInsertRowid), changes: Number(info.changes) };
  },
  getAllAsync: async (sql, params = []) => db.prepare(sql).all(...normalizeParams([params])),
  getFirstAsync: async (sql, params = []) => db.prepare(sql).get(...normalizeParams([params])) ?? null,
  withTransactionAsync: async (fn) => {
    db.exec('BEGIN');
    try { await fn(); db.exec('COMMIT'); }
    catch (e) { db.exec('ROLLBACK'); throw e; }
  },
  withExclusiveTransactionAsync: async (fn) => {
    db.exec('BEGIN EXCLUSIVE');
    try { await fn(shim(db)); db.exec('COMMIT'); }
    catch (e) { db.exec('ROLLBACK'); throw e; }
  },
});

const q = (db, sql, params = []) => db.prepare(sql).all(...params);

const legacySchema = `
CREATE TABLE Groups (id INTEGER PRIMARY KEY AUTOINCREMENT, group_name TEXT NOT NULL, goal REAL NOT NULL, year INTEGER NOT NULL, month INTEGER NOT NULL, deleted_at DATETIME DEFAULT NULL);
CREATE TABLE PaymentTypes (id INTEGER PRIMARY KEY AUTOINCREMENT, payment_type_name TEXT, payment_color TEXT DEFAULT '#000000', deleted_at DATETIME DEFAULT NULL);
CREATE TABLE PaymentMethods (id INTEGER PRIMARY KEY AUTOINCREMENT, method_name TEXT NOT NULL UNIQUE, closing_date INTEGER, payment_type_id INTEGER REFERENCES PaymentTypes(id), payment_date INTEGER, deleted_at DATETIME DEFAULT NULL);
CREATE TABLE Categories (id INTEGER PRIMARY KEY AUTOINCREMENT, category_name TEXT NOT NULL UNIQUE, deleted_at DATETIME DEFAULT NULL);
CREATE TABLE RecordTypes (id INTEGER PRIMARY KEY AUTOINCREMENT, type_name TEXT NOT NULL UNIQUE, effect TEXT DEFAULT '=', record_color TEXT DEFAULT '#000000', deleted_at DATETIME DEFAULT NULL);
CREATE TABLE Fixed (id INTEGER PRIMARY KEY AUTOINCREMENT, fixed_amount REAL NOT NULL, fixed_name TEXT NOT NULL, fixed_day INTEGER NOT NULL, record_type_id INTEGER, category_id INTEGER, payment_method_id INTEGER, deleted_at DATETIME DEFAULT NULL);
CREATE TABLE Records (id INTEGER PRIMARY KEY AUTOINCREMENT, amount REAL NOT NULL, record_name TEXT NOT NULL, date INTEGER NOT NULL, record_type_id INTEGER, group_id INTEGER, category_id INTEGER, payment_method_id INTEGER, fixed_id INTEGER, paid_credit_id INTEGER, deleted_at DATETIME DEFAULT NULL);
CREATE TABLE PaidCredits (id INTEGER PRIMARY KEY AUTOINCREMENT, amount REAL NOT NULL, date INTEGER NOT NULL, group_id INTEGER, payment_method_id INTEGER, deleted_at DATETIME DEFAULT NULL);
CREATE TABLE BudgetTemplates (id INTEGER PRIMARY KEY AUTOINCREMENT, template_name TEXT NOT NULL UNIQUE, description TEXT, deleted_at DATETIME DEFAULT NULL);
CREATE TABLE BudgetTemplateItems (id INTEGER PRIMARY KEY AUTOINCREMENT, budget_template_id INTEGER NOT NULL, amount REAL NOT NULL, record_type_id INTEGER NOT NULL, category_id INTEGER NOT NULL, deleted_at DATETIME DEFAULT NULL);
CREATE TABLE Budgets (id INTEGER PRIMARY KEY AUTOINCREMENT, amount REAL NOT NULL, record_type_id INTEGER, group_id INTEGER, category_id INTEGER, deleted_at DATETIME DEFAULT NULL);
CREATE TABLE Savings (id INTEGER PRIMARY KEY AUTOINCREMENT, saving_name TEXT NOT NULL, amount REAL NOT NULL, deleted_at DATETIME DEFAULT NULL);
CREATE TABLE SavingsHistory (id INTEGER PRIMARY KEY AUTOINCREMENT, savings_id INTEGER, previous_amount REAL NOT NULL, new_amount REAL NOT NULL, change_date INTEGER NOT NULL, deleted_at DATETIME DEFAULT NULL);
CREATE TABLE Migrations (id INTEGER PRIMARY KEY AUTOINCREMENT, migration_name TEXT NOT NULL, applied_at INTEGER NOT NULL);
CREATE TABLE fuel_refills (id INTEGER PRIMARY KEY AUTOINCREMENT, date DATETIME DEFAULT CURRENT_TIMESTAMP, odometer_reading REAL NOT NULL, total_cost REAL NOT NULL, gallons REAL NOT NULL, price_per_gallon REAL NOT NULL, is_full_tank INTEGER NOT NULL, notes TEXT, deleted_at DATETIME DEFAULT NULL);
CREATE TABLE trip_logs (id INTEGER PRIMARY KEY AUTOINCREMENT, date DATETIME DEFAULT CURRENT_TIMESTAMP, distance_traveled REAL NOT NULL, average_consumption REAL, is_counter_reset INTEGER, trip_type TEXT, notes TEXT, deleted_at DATETIME DEFAULT NULL);
`;

const legacySeed = `
INSERT INTO PaymentTypes (payment_type_name, payment_color) VALUES ('Credit', '#4CAF50'), ('Debit', '#2196F3');
INSERT INTO PaymentMethods (method_name, closing_date, payment_type_id) VALUES ('Visa', 15, 1), ('Cash', 0, 2);
INSERT INTO RecordTypes (type_name, effect, record_color) VALUES ('Income', '+', '#4CAF50'), ('Expense', '-', '#F44336'), ('Transfer', '=', '#FF9800'), ('Credit expenses', '=', '#9C27B0'), ('Payments', '-', '#F44376');
INSERT INTO Categories (category_name) VALUES ('Salary'), ('Groceries');
INSERT INTO Groups (group_name, goal, year, month) VALUES ('Legacy Group', 5000.50, 2024, 3);
INSERT INTO Groups (group_name, goal, year, month) VALUES ('Legacy December', 1000, 2024, 12);
INSERT INTO Records (amount, record_name, date, record_type_id, group_id, category_id, payment_method_id) VALUES (1000.25, 'Salary', 1700000000000, 1, 1, 1, 1), (200.75, 'Groceries', 1700000001000, 2, 1, 2, 2);
INSERT INTO PaidCredits (amount, date, group_id, payment_method_id) VALUES (50.50, '2024-01-15 10:00:00', 1, 1);
INSERT INTO Fixed (fixed_amount, fixed_name, fixed_day, record_type_id, category_id, payment_method_id) VALUES (99.99, 'Rent', 5, 2, 2, 2);
INSERT INTO Budgets (amount, record_type_id, group_id, category_id) VALUES (300.33, 2, 1, 2);
INSERT INTO Savings (saving_name, amount) VALUES ('Emergency', 123.45);
INSERT INTO SavingsHistory (savings_id, previous_amount, new_amount, change_date) VALUES (1, 100.10, 123.45, 1700000000);
INSERT INTO fuel_refills (date, odometer_reading, total_cost, gallons, price_per_gallon, is_full_tank) VALUES ('2024-01-15 10:00:00', 1000.5, 45.67, 10, 3.50, 1);
INSERT INTO trip_logs (date, distance_traveled, average_consumption, is_counter_reset, trip_type) VALUES ('2024-01-15', 10.5, 7.2, 0, 'city');
`;

async function testLegacyMigration() {
  const raw = new DatabaseSync(':memory:');
  raw.exec(legacySchema);
  raw.exec(legacySeed);
  const db = shim(raw);

  await migrateDb(db);

  const tables = q(raw, "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name").map(r => r.name);
  for (const expected of ['groups', 'payment_types', 'payment_methods', 'categories', 'record_types', 'fixed_records', 'records', 'paid_credits', 'budget_templates', 'budget_template_items', 'budget_plans', 'budget_lines', 'savings', 'savings_history', 'migrations', 'financings', 'financing_payments', 'financing_adjustments', 'group_closings', 'group_closing_lines', 'chart_preferences', 'vehicles', 'vehicle_fuel_entries', 'vehicle_maintenance', 'vehicle_maintenance_items', 'vehicle_reminders', 'vehicle_settings', 'vehicle_expense_links', 'fuel_refills_legacy', 'trip_logs_legacy']) {
    assert.ok(tables.includes(expected), `missing table ${expected}`);
  }
  assert.ok(!tables.includes('Groups'), 'legacy Groups should be gone');
  assert.ok(!tables.some(t => t.startsWith('__legacy_')), 'temp tables should be gone');
  assert.ok(!tables.includes('fuel_refills'), 'old fuel table should be replaced');
  assert.ok(!tables.includes('trip_logs'), 'old trip table should be replaced');
  assert.strictEqual(q(raw, 'SELECT COUNT(*) AS c FROM vehicle_settings')[0].c, 8);
  assert.ok(
    q(raw, 'PRAGMA table_info(vehicle_expense_links)').some(
      (column) => column.name === 'record_id'
    )
  );
  const fuelColumns = q(raw, 'PRAGMA table_info(vehicle_fuel_entries)');
  assert.ok(
    fuelColumns.some((column) => column.name === 'is_baseline'),
    'fuel entries should have is_baseline'
  );
  for (const name of ['volume', 'price_per_unit', 'total_cost']) {
    assert.strictEqual(
      fuelColumns.find((column) => column.name === name)?.notnull,
      0,
      `${name} should be nullable`
    );
  }

  const group = q(raw, 'SELECT * FROM groups')[0];
  assert.strictEqual(group.goal, 500050, 'goal should be cents');
  assert.strictEqual(group.deleted_at, null);
  assert.strictEqual(group.period_mode, 'calendar_month');
  assert.ok(
    q(raw, 'PRAGMA table_info(groups)').some((column) => column.name === 'period_start'),
    'groups should have period_start'
  );
  const december = q(raw, "SELECT * FROM groups WHERE group_name = 'Legacy December'")[0];
  assert.strictEqual(december.month, 11, '1-based December should become zero-based');

  const categoryColumns = q(raw, 'PRAGMA table_info(categories)');
  const iconKind = categoryColumns.find((column) => column.name === 'icon_kind');
  assert.ok(iconKind, 'categories should have icon_kind');
  assert.strictEqual(iconKind.notnull, 1, 'icon_kind should be NOT NULL');
  assert.strictEqual(iconKind.dflt_value, "'none'", "icon_kind should default to 'none'");
  for (const name of ['icon_value', 'icon_color']) {
    assert.ok(
      categoryColumns.some((column) => column.name === name),
      `categories should have ${name}`
    );
  }
  assert.ok(
    q(raw, 'SELECT icon_kind FROM categories').every((row) => row.icon_kind === 'none'),
    'legacy categories should default to icon_kind none'
  );
  assert.strictEqual(
    q(raw, 'PRAGMA user_version')[0].user_version,
    SCHEMA_VERSION,
    'legacy database should migrate to the current schema version'
  );

  const records = q(raw, 'SELECT * FROM records ORDER BY id');
  assert.strictEqual(records.length, 2);
  assert.deepStrictEqual(records.map(r => r.amount), [100025, 20075]);
  assert.deepStrictEqual(records.map(r => r.date), [1700000000000, 1700000001000]);
  assert.strictEqual(records[0].deleted_at, null);

  const paid = q(raw, 'SELECT * FROM paid_credits')[0];
  assert.strictEqual(paid.amount, 5050);
  assert.strictEqual(paid.date, Date.UTC(2024, 0, 15, 10, 0, 0), 'text date should become ms');

  const fixed = q(raw, 'SELECT * FROM fixed_records')[0];
  assert.strictEqual(fixed.fixed_amount, 9999);

  const budgetPlan = q(raw, 'SELECT * FROM budget_plans')[0];
  assert.strictEqual(budgetPlan.group_id, 1);
  assert.ok(
    !q(raw, 'PRAGMA table_info(budget_plans)').some((column) => column.name === 'status'),
    'budget plan status should be removed'
  );
  const budget = q(raw, 'SELECT * FROM budget_lines')[0];
  assert.strictEqual(budget.budget_plan_id, budgetPlan.id);
  assert.strictEqual(budget.planned_amount, 30033);
  assert.strictEqual(budget.record_type_id, 2);
  assert.strictEqual(budget.scope, 'category');
  assert.strictEqual(q(raw, 'SELECT COUNT(*) AS c FROM budget_plans')[0].c, 1);
  assert.strictEqual(q(raw, 'SELECT COUNT(*) AS c FROM budget_lines')[0].c, 1);
  assert.ok(!tables.includes('budgets_legacy'), 'legacy budget table should be dropped');
  assert.throws(() =>
    raw
      .prepare(
        `INSERT INTO budget_lines (budget_plan_id, category_id, record_type_id, scope, source, planned_amount, priority, sort_order)
         VALUES (?, ?, ?, 'category', 'manual', ?, 2, 0)`
      )
      .run(budgetPlan.id, budget.category_id, budget.record_type_id, 1000)
  );
  assert.ok(
    q(raw, 'PRAGMA table_info(budget_template_items)').some(
      (column) => column.name === 'fixed_id'
    )
  );
  assert.ok(
    q(raw, 'PRAGMA table_info(budget_templates)').some(
      (column) => column.name === 'is_default'
    )
  );

  const saving = q(raw, 'SELECT * FROM savings')[0];
  assert.strictEqual(saving.amount, 12345);

  const history = q(raw, 'SELECT * FROM savings_history')[0];
  assert.strictEqual(history.previous_amount, 10010);
  assert.strictEqual(history.new_amount, 12345);
  assert.strictEqual(history.change_date, 1700000000000, 'seconds should become ms');

  const fuel = q(raw, 'SELECT * FROM fuel_refills_legacy')[0];
  assert.strictEqual(fuel.total_cost, 45.67);
  assert.strictEqual(fuel.price_per_gallon, 3.5);

  const trip = q(raw, 'SELECT * FROM trip_logs_legacy')[0];
  assert.strictEqual(trip.distance_traveled, 10.5);

  const indexes = q(raw, "SELECT name FROM sqlite_master WHERE type='index'").map(r => r.name);
  assert.ok(indexes.includes('idx_groups_active'));
  assert.ok(indexes.includes('idx_records_group_date'));
  assert.ok(indexes.includes('idx_records_fixed'));
  assert.ok(indexes.includes('idx_fixed_category'));
  assert.ok(indexes.includes('idx_budget_lines_category'));
  assert.ok(indexes.includes('idx_budget_plans_group_active'));

  const counts = {};
  for (const t of tables) counts[t] = q(raw, `SELECT COUNT(*) AS c FROM "${t}"`)[0].c;

  await migrateDb(db);
  for (const t of tables) {
    assert.strictEqual(q(raw, `SELECT COUNT(*) AS c FROM "${t}"`)[0].c, counts[t], `second run duplicated ${t}`);
  }
  assert.strictEqual(q(raw, 'SELECT COUNT(*) AS c FROM groups')[0].c, 2);
  assert.strictEqual(q(raw, 'SELECT COUNT(*) AS c FROM categories')[0].c, 6);

  const fk = q(raw, 'PRAGMA foreign_key_list(records)');
  assert.ok(fk.every(row => !String(row.table).startsWith('__legacy_')), 'FK should not point at temp tables');

  // ORM behavior on the migrated database.
  const recordsOrm = new ORM(db, 'Records');
  const joined = await recordsOrm.joinMany(['RecordTypes', 'Categories', 'PaymentMethods', 'PaymentMethods.PaymentTypes']).order('date', 'ASC').getAll();
  assert.strictEqual(joined.length, 2);
  assert.strictEqual(joined[0].amount, 100025);
  assert.strictEqual(joined[0].RecordTypes.type_name, 'Income');
  assert.strictEqual(joined[0].Categories.category_name, 'Salary');
  assert.strictEqual(joined[0].PaymentMethods.method_name, 'Visa');
  assert.strictEqual(joined[0].PaymentMethods.PaymentTypes.payment_type_name, 'Credit');

  const explicitId = await recordsOrm.insert({ id: 999, amount: 1, record_name: 'Explicit', date: Date.now(), group_id: 1 });
  assert.strictEqual(explicitId, 999);
  assert.strictEqual(q(raw, 'SELECT COUNT(*) AS c FROM records WHERE id=999')[0].c, 1);

  await new ORM(db, 'Records').update(999, { record_name: 'Renamed' });
  const renamed = q(raw, 'SELECT record_name FROM records WHERE id=999')[0];
  assert.strictEqual(renamed.record_name, 'Renamed');

  const baseQualified = await new ORM(db, 'Records').where('Records.category_id', 2).getAll();
  assert.strictEqual(baseQualified.length, 1);
  assert.strictEqual(baseQualified[0].record_name, 'Groceries');

  const relational = await new ORM(db, 'Records').where('PaymentMethods.method_name', 'Visa').getAll();
  assert.strictEqual(relational.length, 1);
  assert.strictEqual(relational[0].record_name, 'Salary');

  const recordsForMethods = new ORM(db, 'Records');
  assert.strictEqual(await recordsForMethods.exists(), true);
  assert.strictEqual((await recordsForMethods.getById(1))?.record_name, 'Salary');
  assert.throws(() => new ORM(db, 'Records').where('not_a_column', 1));

  const beforeRollback = q(raw, 'SELECT COUNT(*) AS c FROM records')[0].c;
  await assert.rejects(
    new ORM(db, 'Records').transaction(async (txn) => {
      await txn.insert({
        amount: 1,
        record_name: 'Rollback',
        date: Date.now(),
        group_id: 1,
      });
      throw new Error('force rollback');
    })
  );
  assert.strictEqual(q(raw, 'SELECT COUNT(*) AS c FROM records')[0].c, beforeRollback);

  const beforeCommit = q(raw, 'SELECT COUNT(*) AS c FROM records')[0].c;
  await new ORM(db, 'Records').transaction(async (txn) => {
    await txn.insert({
      amount: 2,
      record_name: 'Committed',
      date: Date.now(),
      group_id: 1,
    });
  });
  assert.strictEqual(q(raw, 'SELECT COUNT(*) AS c FROM records')[0].c, beforeCommit + 1);

  const base = new ORM(db, 'Records');
  const [visaRecords, cashRecords] = await Promise.all([
    base.where('payment_method_id', 1).getAll(),
    base.where('payment_method_id', 2).getAll(),
  ]);
  assert.ok(visaRecords.length > 0);
  assert.ok(visaRecords.every(record => record.payment_method_id === 1));
  assert.ok(cashRecords.length > 0);
  assert.ok(cashRecords.every(record => record.payment_method_id === 2));

  const page = await new ORM(db, 'Records')
    .where('group_id', 1)
    .order('id', 'ASC')
    .limit(2)
    .offset(1)
    .getAll();
  assert.strictEqual(page.length, 2);
  assert.ok(page[0].id > 1);

  // Pending fixed deduplication reads records by fixed_id across groups.
  const fixedId = await new ORM(db, 'Fixed').insert({
    fixed_amount: 1000,
    fixed_name: 'Pending fixed check',
    fixed_day: 5,
  });
  const fixedRecordId = await new ORM(db, 'Records').insert({
    amount: 1000,
    record_name: 'Fixed record',
    date: Date.now(),
    group_id: 1,
    fixed_id: fixedId,
  });
  const deletedFixedRecordId = await new ORM(db, 'Records').insert({
    amount: 1000,
    record_name: 'Deleted fixed record',
    date: Date.now(),
    group_id: 1,
    fixed_id: fixedId,
  });
  await new ORM(db, 'Records').delete(deletedFixedRecordId);
  const fixedRecords = await new ORM(db, 'Records')
    .where('fixed_id', [fixedId], 'IN')
    .getAll();
  assert.strictEqual(fixedRecords.length, 1);
  assert.strictEqual(fixedRecords[0].id, fixedRecordId);
  assert.strictEqual(fixedRecords[0].fixed_id, fixedId);

  await recordsOrm.delete(999);
  const visible = await new ORM(db, 'Records').getAll();
  assert.ok(!visible.some(r => r.id === 999), 'soft deleted row should be hidden');
  const all = await new ORM(db, 'Records').getAll({ includeDeleted: true });
  assert.ok(all.some(r => r.id === 999), 'includeDeleted should show row');

  raw.close();
  console.log('legacy migration + ORM: OK');
}

async function testTextFallbacks() {
  const raw = new DatabaseSync(':memory:');
  raw.exec(`
    CREATE TABLE PaymentTypes (id INTEGER PRIMARY KEY AUTOINCREMENT, payment_type_name TEXT, payment_color TEXT);
    CREATE TABLE RecordTypes (id INTEGER PRIMARY KEY AUTOINCREMENT, type_name TEXT, effect TEXT, record_color TEXT);
    CREATE TABLE PaymentMethods (id INTEGER PRIMARY KEY AUTOINCREMENT, method_name TEXT NOT NULL, closing_date INTEGER, payment_type TEXT);
    CREATE TABLE Categories (id INTEGER PRIMARY KEY AUTOINCREMENT, category_name TEXT);
    CREATE TABLE Groups (id INTEGER PRIMARY KEY AUTOINCREMENT, group_name TEXT, goal REAL, year INTEGER, month INTEGER);
    CREATE TABLE Budgets (id INTEGER PRIMARY KEY AUTOINCREMENT, amount REAL, budget_type TEXT, group_id INTEGER, category_id INTEGER);
  `);
  raw.exec(`
    INSERT INTO PaymentTypes (payment_type_name, payment_color) VALUES ('Credit', '#111'), ('Debit', '#222');
    INSERT INTO RecordTypes (type_name, effect, record_color) VALUES ('Income', '+', '#111'), ('Expense', '-', '#222');
    INSERT INTO PaymentMethods (method_name, closing_date, payment_type) VALUES ('Visa', 15, 'credit');
    INSERT INTO Budgets (amount, budget_type, group_id, category_id) VALUES (10.25, 'expense', 1, 1);
  `);
  const db = shim(raw);
  await migrateDb(db);

  const method = q(raw, 'SELECT * FROM payment_methods')[0];
  assert.strictEqual(method.payment_type_id, 1, 'text payment_type should map to id');
  const budget = q(raw, 'SELECT * FROM budget_lines')[0];
  assert.strictEqual(budget.record_type_id, 2, 'text budget_type should map to id');
  assert.strictEqual(budget.planned_amount, 1025);
  raw.close();
  console.log('text fallbacks: OK');
}

async function testNullOldIdWithTextFallback() {
  const raw = new DatabaseSync(':memory:');
  raw.exec(`
    CREATE TABLE PaymentTypes (id INTEGER PRIMARY KEY AUTOINCREMENT, payment_type_name TEXT, payment_color TEXT);
    CREATE TABLE RecordTypes (id INTEGER PRIMARY KEY AUTOINCREMENT, type_name TEXT, effect TEXT, record_color TEXT);
    CREATE TABLE PaymentMethods (id INTEGER PRIMARY KEY AUTOINCREMENT, method_name TEXT NOT NULL, closing_date INTEGER, payment_type_id INTEGER, payment_type TEXT);
    CREATE TABLE Categories (id INTEGER PRIMARY KEY AUTOINCREMENT, category_name TEXT);
    CREATE TABLE Groups (id INTEGER PRIMARY KEY AUTOINCREMENT, group_name TEXT, goal REAL, year INTEGER, month INTEGER);
    CREATE TABLE Budgets (id INTEGER PRIMARY KEY AUTOINCREMENT, amount REAL, record_type_id INTEGER, budget_type TEXT, group_id INTEGER, category_id INTEGER);
  `);
  raw.exec(`
    INSERT INTO PaymentTypes (payment_type_name, payment_color) VALUES ('Credit', '#111');
    INSERT INTO RecordTypes (type_name, effect, record_color) VALUES ('Expense', '-', '#222');
    INSERT INTO PaymentMethods (method_name, closing_date, payment_type_id, payment_type) VALUES ('Visa', 15, NULL, 'Credit');
    INSERT INTO Budgets (amount, record_type_id, budget_type, group_id, category_id) VALUES (10.25, NULL, 'expense', 1, 1);
  `);
  const db = shim(raw);
  await migrateDb(db);
  assert.strictEqual(q(raw, 'SELECT payment_type_id FROM payment_methods')[0].payment_type_id, 1);
  assert.strictEqual(q(raw, 'SELECT record_type_id FROM budget_lines')[0].record_type_id, 1);
  raw.close();
  console.log('null old id + text fallback: OK');
}

async function testBudgetIdFallback() {
  const raw = new DatabaseSync(':memory:');
  raw.exec(`
    CREATE TABLE Budgets (id_budget INTEGER PRIMARY KEY AUTOINCREMENT, amount REAL, budget_type TEXT, group_id INTEGER, category_id INTEGER);
  `);
  raw.exec(`INSERT INTO Budgets (id_budget, amount, budget_type, group_id, category_id) VALUES (5, 10.25, 'income', 1, 1);`);
  const db = shim(raw);
  await migrateDb(db);
  const budget = q(raw, 'SELECT * FROM budget_lines')[0];
  assert.strictEqual(budget.planned_amount, 1025);
  assert.strictEqual(q(raw, "SELECT type_name FROM record_types WHERE id = ?", [budget.record_type_id])[0].type_name, 'Income');
  raw.close();
  console.log('id_budget fallback: OK');
}

async function testEmptyDatabase() {
  const raw = new DatabaseSync(':memory:');
  const db = shim(raw);
  await migrateDb(db);

  const tables = q(raw, "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").map(r => r.name);
  for (const expected of ['groups', 'records', 'payment_types', 'record_types', 'categories', 'payment_methods', 'group_closings', 'group_closing_lines', 'chart_preferences', 'migrations']) {
    assert.ok(tables.includes(expected), `fresh database missing ${expected}`);
  }
  assert.strictEqual(q(raw, 'SELECT COUNT(*) AS c FROM groups')[0].c, 1);
  assert.strictEqual(q(raw, 'SELECT COUNT(*) AS c FROM records')[0].c, 5);
  assert.strictEqual(q(raw, 'SELECT goal FROM groups')[0].goal, 500000);
  assert.strictEqual(q(raw, 'SELECT amount FROM records ORDER BY id')[0].amount, 100000);
  assert.strictEqual(q(raw, 'SELECT migration_name FROM migrations')[0].migration_name, '0001_baseline');
  const visa = q(
    raw,
    "SELECT credit_limit, is_credit_card FROM payment_methods WHERE method_name = 'Visa'"
  )[0];
  assert.strictEqual(visa.credit_limit, 500000, 'Visa seed credit limit');
  assert.strictEqual(visa.is_credit_card, 1, 'Visa seed credit card flag');
  const mastercard = q(
    raw,
    "SELECT credit_limit, is_credit_card FROM payment_methods WHERE method_name = 'MasterCard'"
  )[0];
  assert.strictEqual(mastercard.credit_limit, 300000, 'MasterCard seed credit limit');
  assert.strictEqual(mastercard.is_credit_card, 1, 'MasterCard seed credit card flag');
  assert.strictEqual(
    q(raw, 'PRAGMA user_version')[0].user_version,
    SCHEMA_VERSION
  );
  const seededGroup = q(raw, 'SELECT month, period_start, period_end, period_mode FROM groups')[0];
  assert.strictEqual(seededGroup.month, new Date().getMonth());
  assert.ok(seededGroup.period_start != null, 'seed group should have a period start');
  assert.ok(seededGroup.period_end != null, 'seed group should have a period end');
  assert.strictEqual(seededGroup.period_mode, 'calendar_month');
  const groupIndexes = q(raw, "SELECT name FROM sqlite_master WHERE type='index' AND tbl_name='groups'").map(r => r.name);
  assert.ok(groupIndexes.includes('idx_groups_period'), 'groups should have a period index');
  const recordColumns = q(raw, 'PRAGMA table_info(records)').map(c => c.name);
  assert.ok(recordColumns.includes('created_at'));
  assert.ok(recordColumns.includes('updated_at'));
  const triggers = q(raw, "SELECT name FROM sqlite_master WHERE type='trigger'").map(row => row.name);
  assert.ok(triggers.includes('trg_records_timestamps_insert'));
  assert.ok(triggers.includes('trg_records_timestamps_update'));

  const counts = {};
  for (const t of tables) counts[t] = q(raw, `SELECT COUNT(*) AS c FROM "${t}"`)[0].c;
  await migrateDb(db);
  for (const t of tables) {
    assert.strictEqual(q(raw, `SELECT COUNT(*) AS c FROM "${t}"`)[0].c, counts[t], `second bootstrap duplicated ${t}`);
  }

  raw.close();
  console.log('fresh database bootstrap: OK');
}

async function testExportImport() {
  const sourceRaw = new DatabaseSync(':memory:');
  sourceRaw.exec(legacySchema);
  sourceRaw.exec(legacySeed);
  const source = shim(sourceRaw);
  await migrateDb(source);

  const dump = await buildSqlDump(source);
  validateSqlDump(dump);
  assert.throws(() => validateSqlDump(''));
  assert.throws(() => validateSqlDump('CREATE TABLE foo (id INTEGER);'));
  assert.doesNotThrow(() => validateSqlDump(`${legacySchema}\n${legacySeed}`));

  const backupSql = await createBackupSql(source, 'test-version');
  const metadata = parseBackupMetadata(backupSql);
  assert.ok(metadata);
  assert.strictEqual(metadata.formatVersion, BACKUP_FORMAT_VERSION);
  assert.strictEqual(metadata.appVersion, 'test-version');
  assert.strictEqual(metadata.schemaVersion, SCHEMA_VERSION);
  assert.ok(metadata.tables.includes('records'));
  assert.doesNotThrow(() => validateSqlDump(backupSql));
  assert.strictEqual(parseBackupMetadata(dump), null);

  const backupWithSettings = await createBackupSql(source, 'test-version', {
    configs: '{"recordTypes":[1,2]}',
    appLanguage: 'es',
    experienceSettings:
      '{"version":1,"presetId":"essential","enabled":{"summaries":true,"quickAdd":true,"smartDefaults":true}}',
  });
  const settingsMetadata = parseBackupMetadata(backupWithSettings);
  assert.deepStrictEqual(settingsMetadata.settings, {
    configs: '{"recordTypes":[1,2]}',
    appLanguage: 'es',
    experienceSettings:
      '{"version":1,"presetId":"essential","enabled":{"summaries":true,"quickAdd":true,"smartDefaults":true}}',
  });

  const targetRaw = new DatabaseSync(':memory:');
  const target = shim(targetRaw);
  targetRaw.exec('PRAGMA foreign_keys = OFF;');
  targetRaw.exec(backupSql);
  targetRaw.exec('PRAGMA foreign_keys = ON;');
  await migrateDb(target);

  for (const table of ['groups', 'records', 'paid_credits', 'fixed_records', 'budget_plans', 'budget_lines', 'savings', 'savings_history']) {
    assert.strictEqual(
      q(targetRaw, `SELECT COUNT(*) AS c FROM ${table}`)[0].c,
      q(sourceRaw, `SELECT COUNT(*) AS c FROM ${table}`)[0].c,
      `imported row count differs for ${table}`
    );
  }
  assert.deepStrictEqual(
    q(targetRaw, 'SELECT amount FROM records ORDER BY id').map((row) => row.amount),
    q(sourceRaw, 'SELECT amount FROM records ORDER BY id').map((row) => row.amount)
  );
  assert.deepStrictEqual(
    q(targetRaw, 'SELECT date FROM records ORDER BY id').map((row) => row.date),
    q(sourceRaw, 'SELECT date FROM records ORDER BY id').map((row) => row.date)
  );

  sourceRaw.close();
  targetRaw.close();
  console.log('export/import dump: OK');
}

async function testAuditTimestampMigration() {
  const raw = new DatabaseSync(':memory:');
  const db = shim(raw);
  await migrateDb(db);

  raw.exec('DROP TRIGGER IF EXISTS trg_records_timestamps_insert;');
  raw.exec('DROP TRIGGER IF EXISTS trg_records_timestamps_update;');
  raw.exec('ALTER TABLE records DROP COLUMN created_at;');
  raw.exec('ALTER TABLE records DROP COLUMN updated_at;');
  raw.exec("DELETE FROM migrations WHERE migration_name = '0002_audit_timestamps';");
  raw.exec('PRAGMA user_version = 1;');

  await migrateDb(db);

  const columns = q(raw, 'PRAGMA table_info(records)').map((column) => column.name);
  assert.ok(columns.includes('created_at'));
  assert.ok(columns.includes('updated_at'));
  const backfilled = q(raw, 'SELECT created_at, updated_at FROM records LIMIT 1')[0];
  assert.ok(backfilled.created_at > 0);
  assert.ok(backfilled.updated_at > 0);
  assert.strictEqual(
    q(raw, 'PRAGMA user_version')[0].user_version,
    SCHEMA_VERSION
  );
  assert.strictEqual(
    q(raw, "SELECT COUNT(*) AS c FROM migrations WHERE migration_name = '0002_audit_timestamps'")[0].c,
    1
  );

  raw.close();
  console.log('audit timestamp migration: OK');
}

async function testValidationSchemas() {
  assert.doesNotThrow(() =>
    recordInputSchema.parse({
      amount: 1000,
      record_name: 'Salary',
      date: Date.now(),
      record_type_id: 1,
      group_id: 1,
      category_id: 1,
      payment_method_id: 1,
    })
  );
  assert.throws(() =>
    recordInputSchema.parse({
      amount: 10.5,
      record_name: 'Invalid cents',
      date: Date.now(),
    })
  );
  assert.throws(() =>
    recordInputSchema.parse({
      amount: 10,
      record_name: 'Unknown column',
      date: Date.now(),
      not_a_column: true,
    })
  );
  assert.doesNotThrow(() =>
    recordInputSchema.parse({
      amount: 1000,
      record_name: 'Shared record',
      date: Date.now(),
      paid_by_person_id: 1,
      paid_scope: 'own',
    })
  );
  assert.throws(() =>
    recordInputSchema.parse({
      amount: 1000,
      record_name: 'Invalid scope',
      date: Date.now(),
      paid_scope: 'other',
    })
  );
  const settlement = personSettlementInputSchema.parse({
    person_id: 1,
    group_id: null,
    date: Date.now(),
    amount_cents: 500,
    direction: 'they_paid_me',
  });
  assert.strictEqual(settlement.direction, 'they_paid_me');
  assert.throws(() =>
    personSettlementInputSchema.parse({
      person_id: 1,
      date: Date.now(),
      amount_cents: -1,
      direction: 'they_paid_me',
    })
  );
  assert.doesNotThrow(() =>
    savingInputSchema.parse({
      saving_name: 'Zero saving',
      amount: 0,
    })
  );
  assert.throws(() =>
    groupInputSchema.parse({
      group_name: '',
      goal: 100,
      year: 2026,
      month: 1,
    })
  );
  const groupWithPeriod = groupInputSchema.parse({
    group_name: 'Period group',
    goal: 100,
    year: 2026,
    month: 1,
    period_start: new Date(2026, 1, 15).getTime(),
    period_end: new Date(2026, 2, 14, 23, 59, 59, 999).getTime(),
  });
  assert.strictEqual(groupWithPeriod.period_mode, 'calendar_month');
  assert.throws(() =>
    groupInputSchema.parse({
      group_name: 'Incomplete period',
      goal: 100,
      year: 2026,
      month: 1,
      period_start: new Date(2026, 1, 15).getTime(),
    })
  );
  assert.throws(() =>
    groupInputSchema.parse({
      group_name: 'Reversed period',
      goal: 100,
      year: 2026,
      month: 1,
      period_start: new Date(2026, 2, 15).getTime(),
      period_end: new Date(2026, 1, 14).getTime(),
    })
  );
  assert.throws(() =>
    groupInputSchema.parse({
      group_name: 'Invalid month',
      goal: 100,
      year: 2026,
      month: 12,
    })
  );
  const chartPreference = chartPreferenceInputSchema.parse({
    chart_key: 'vehicle.fuel.consumption',
    collapsed: true,
    hidden_series: ['shared'],
    data_limit: 20,
    zoom: 1.5,
  });
  assert.strictEqual(chartPreference.collapsed, true);
  assert.deepStrictEqual(chartPreference.hidden_series, ['shared']);
  assert.throws(() =>
    chartPreferenceInputSchema.parse({
      chart_key: '',
      collapsed: false,
    })
  );
  assert.throws(() =>
    chartPreferenceInputSchema.parse({
      chart_key: 'chart',
      zoom: 0,
    })
  );
  const plan = budgetPlanInputSchema.parse({
    group_id: 1,
    plan_name: 'Test',
  });
  assert.strictEqual(plan.group_id, 1);
  assert.doesNotThrow(() =>
    budgetLineInputSchema.parse({
      budget_plan_id: 1,
      planned_amount: 500,
      record_type_id: 1,
      category_id: 1,
      scope: 'category',
    })
  );
  assert.throws(() =>
    budgetLineInputSchema.parse({
      budget_plan_id: 1,
      planned_amount: 0,
      record_type_id: 1,
      category_id: 1,
      scope: 'category',
    })
  );
  const shoppingList = shoppingListInputSchema.parse({
    list_name: 'Groceries',
  });
  assert.strictEqual(shoppingList.status, 'open');
  assert.strictEqual(shoppingList.record_id ?? null, null);

  const shoppingItem = shoppingListItemInputSchema.parse({
    shopping_list_id: 1,
    item_name: 'Milk',
    price_cents: 350,
    quantity: 2,
    unit: 'kg',
  });
  assert.strictEqual(shoppingItem.is_checked, 0);
  assert.strictEqual(shoppingItem.sort_order, 0);
  assert.strictEqual(shoppingItem.quantity, 2);
  assert.strictEqual(shoppingItem.unit, 'kg');
  assert.throws(() =>
    shoppingListItemInputSchema.parse({
      shopping_list_id: 1,
      item_name: 'Negative',
      price_cents: -1,
    })
  );

  const shoppingPurchase = shoppingPurchaseInputSchema.parse({
    mode: 'create',
    amount_cents: 550,
    date: Date.now(),
    group_id: 1,
    record_type_id: 1,
    category_id: 1,
    payment_method_id: 1,
  });
  assert.strictEqual(shoppingPurchase.mode, 'create');
  assert.throws(() =>
    shoppingPurchaseInputSchema.parse({ mode: 'unknown' })
  );

  console.log('validation schemas: OK');
}

async function testCreditPeriods() {
  const card = { closing_date: 15 };
  const afterCutoff = new Date(2026, 9, 28);
  const after = getCreditPeriods(card, afterCutoff);
  assert.strictEqual(after.currentPeriodStart, new Date(2026, 9, 16).getTime());
  assert.strictEqual(after.currentPeriodEnd, new Date(2026, 10, 15, 23, 59, 59, 999).getTime());
  assert.strictEqual(after.previousPeriodStart, new Date(2026, 8, 16).getTime());
  assert.strictEqual(after.previousPeriodEnd, new Date(2026, 9, 15, 23, 59, 59, 999).getTime());

  const beforeCutoff = new Date(2026, 9, 10);
  const before = getCreditPeriods(card, beforeCutoff);
  assert.strictEqual(before.currentPeriodStart, new Date(2026, 8, 16).getTime());
  assert.strictEqual(before.currentPeriodEnd, new Date(2026, 9, 15, 23, 59, 59, 999).getTime());
  assert.strictEqual(before.previousPeriodStart, new Date(2026, 7, 16).getTime());
  assert.strictEqual(before.previousPeriodEnd, new Date(2026, 8, 15, 23, 59, 59, 999).getTime());

  // A record after the last cutoff belongs to the current period.
  const recordAfterCutoff = new Date(2026, 9, 20).getTime();
  assert.ok(recordAfterCutoff >= after.currentPeriodStart && recordAfterCutoff <= after.currentPeriodEnd);
  assert.ok(recordAfterCutoff < after.previousPeriodStart || recordAfterCutoff > after.previousPeriodEnd);

  // A record before the cutoff belongs to the previous period when today is after it.
  const recordBeforeCutoff = new Date(2026, 9, 10).getTime();
  assert.ok(recordBeforeCutoff >= after.previousPeriodStart && recordBeforeCutoff <= after.previousPeriodEnd);
  assert.ok(recordBeforeCutoff < after.currentPeriodStart);

  console.log('credit periods: OK');
}

async function testCreditTotalsWithPeriods() {
  const raw = new DatabaseSync(':memory:');
  const db = shim(raw);
  await migrateDb(db);

  const currentDate = new Date(2026, 9, 20).getTime();
  const previousDate = new Date(2026, 9, 10).getTime();
  const periods = getCreditPeriods({ closing_date: 15 }, new Date(2026, 9, 28));

  const methodId = await new ORM(db, 'PaymentMethods').insert({
    method_name: 'Period Test Card',
    closing_date: 15,
    payment_type_id: 1,
  });

  const records = new ORM(db, 'Records');
  await records.insert({
    amount: 10000,
    record_name: 'Current period',
    date: currentDate,
    group_id: 1,
    payment_method_id: methodId,
  });
  await records.insert({
    amount: 20000,
    record_name: 'Previous period',
    date: previousDate,
    group_id: 1,
    payment_method_id: methodId,
  });

  const [currentRows, previousRows] = await Promise.all([
    new ORM(db, 'Records')
      .where('payment_method_id', methodId)
      .where('date', [periods.currentPeriodStart, periods.currentPeriodEnd], 'BETWEEN')
      .getAll(),
    new ORM(db, 'Records')
      .where('payment_method_id', methodId)
      .where('date', [periods.previousPeriodStart, periods.previousPeriodEnd], 'BETWEEN')
      .getAll(),
  ]);

  assert.strictEqual(currentRows.reduce((total, row) => total + row.amount, 0), 10000);
  assert.strictEqual(previousRows.reduce((total, row) => total + row.amount, 0), 20000);

  raw.close();
  console.log('credit totals by period: OK');
}

async function testQueryPlans() {
  const raw = new DatabaseSync(':memory:');
  const db = shim(raw);
  await migrateDb(db);

  const checks = [
    {
      name: 'records by group/date',
      sql: 'EXPLAIN QUERY PLAN SELECT * FROM records WHERE group_id = 1 AND deleted_at IS NULL ORDER BY date ASC',
    },
    {
      name: 'records by payment method/date',
      sql: 'EXPLAIN QUERY PLAN SELECT * FROM records WHERE payment_method_id = 1 AND date BETWEEN 0 AND 9999999999999 AND deleted_at IS NULL',
    },
    {
      name: 'records by category',
      sql: 'EXPLAIN QUERY PLAN SELECT * FROM records WHERE category_id = 1 AND deleted_at IS NULL',
    },
    {
      name: 'paid credits by group/date',
      sql: 'EXPLAIN QUERY PLAN SELECT * FROM paid_credits WHERE group_id = 1 AND date BETWEEN 0 AND 9999999999999 AND deleted_at IS NULL',
    },
    {
      name: 'budget lines by plan',
      sql: 'EXPLAIN QUERY PLAN SELECT * FROM budget_lines WHERE budget_plan_id = 1 AND deleted_at IS NULL',
    },
    {
      name: 'budget plans by group',
      sql: 'EXPLAIN QUERY PLAN SELECT * FROM budget_plans WHERE group_id = 1 AND deleted_at IS NULL',
    },
    {
      name: 'active fixed records',
      sql: 'EXPLAIN QUERY PLAN SELECT * FROM fixed_records WHERE deleted_at IS NULL',
    },
  ];

  for (const check of checks) {
    const plan = q(raw, check.sql).map((row) => row.detail).join(' | ');
    assert.match(plan, /USING (COVERING )?INDEX/i, `${check.name} should use an index: ${plan}`);
  }

  raw.close();
  console.log('query plans: OK');
}

function testNoLegacyHandlerImports() {
  const roots = [path.join(ROOT, 'src'), path.join(ROOT, 'app')];
  const forbidden = /db\/handlers|records-handler|groups-handler|budget-handler|savings-handler|savings-history-handler|payment-methods-handler|categories-handler/;
  const extensions = new Set(['.ts', '.tsx', '.js', '.jsx']);

  const walk = (directory) => {
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      const fullPath = path.join(directory, entry.name);
      if (entry.isDirectory()) {
        walk(fullPath);
      } else if (extensions.has(path.extname(entry.name))) {
        const content = fs.readFileSync(fullPath, 'utf8');
        assert.ok(
          !forbidden.test(content),
          `Legacy handler import found in ${path.relative(ROOT, fullPath)}`
        );
      }
    }
  };

  for (const root of roots) walk(root);
  console.log('legacy handler imports: OK');
}

async function testTimestampTriggers() {
  const raw = new DatabaseSync(':memory:');
  const db = shim(raw);
  await migrateDb(db);

  const id = await new ORM(db, 'Records').insert({
    amount: 1234,
    record_name: 'Trigger insert',
    date: Date.now(),
    group_id: 1,
  });

  const inserted = q(raw, 'SELECT created_at, updated_at FROM records WHERE id = ?', [id])[0];
  assert.ok(inserted.created_at > 0);
  assert.ok(inserted.updated_at >= inserted.created_at);
  assert.ok(Math.abs(inserted.created_at - Date.now()) < 60_000);

  await new Promise((resolve) => setTimeout(resolve, 5));

  await new ORM(db, 'Records').update(id, { record_name: 'Trigger update' });
  const updated = q(raw, 'SELECT created_at, updated_at FROM records WHERE id = ?', [id])[0];
  assert.strictEqual(updated.created_at, inserted.created_at);
  assert.ok(updated.updated_at > inserted.updated_at);

  // Raw inserts must also receive timestamps from the trigger.
  raw.exec(`
    INSERT INTO records (amount, record_name, date, group_id)
    VALUES (77, 'Raw insert', ${Date.now()}, 1);
  `);
  const rawRow = q(raw, "SELECT created_at, updated_at FROM records WHERE record_name = 'Raw insert'")[0];
  assert.ok(rawRow.created_at > 0);
  assert.ok(rawRow.updated_at > 0);

  raw.close();
  console.log('timestamp triggers: OK');
}

async function testBudgetStatusRemoval() {
  const raw = new DatabaseSync(':memory:');
  const db = shim(raw);
  await migrateDb(db);

  raw.exec("ALTER TABLE budget_plans ADD COLUMN status TEXT NOT NULL DEFAULT 'draft';");
  raw.exec("DELETE FROM migrations WHERE migration_name = '0006_drop_budget_plan_status';");
  raw.exec('PRAGMA user_version = 5;');

  await migrateDb(db);

  const columns = q(raw, 'PRAGMA table_info(budget_plans)').map((column) => column.name);
  assert.ok(!columns.includes('status'), 'status column should be dropped');
  raw.close();
  console.log('budget plan status removal: OK');
}

async function testCreditCardsAndFinancingsMigration() {
  const raw = new DatabaseSync(':memory:');
  raw.exec(`
    CREATE TABLE payment_types (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      payment_type_name TEXT,
      payment_color TEXT DEFAULT '#000000',
      deleted_at INTEGER
    );
    CREATE TABLE payment_methods (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      method_name TEXT NOT NULL,
      closing_date INTEGER,
      payment_date INTEGER,
      payment_type_id INTEGER,
      deleted_at INTEGER
    );
    INSERT INTO payment_types (payment_type_name, payment_color) VALUES ('Credit', '#112233');
    INSERT INTO payment_methods (method_name, closing_date, payment_date, payment_type_id)
      VALUES ('Visa', 15, 5, 1);
    INSERT INTO payment_methods (method_name, payment_date, payment_type_id)
      VALUES ('Cash', 1, 1);
  `);
  const migration = require(path.join(
    ROOT,
    'src/db/migrations/0011_credit_cards_and_financings.ts'
  )).default;
  await migration.up(shim(raw));

  const columns = q(raw, 'PRAGMA table_info(payment_methods)').map(
    (column) => column.name
  );
  for (const name of [
    'is_credit_card',
    'credit_limit',
    'visual_kind',
    'card_brand',
    'card_style',
    'card_color',
    'card_last4',
    'card_holder',
    'card_issuer',
  ]) {
    assert.ok(columns.includes(name), `payment_methods missing ${name}`);
  }
  const rows = q(
    raw,
    'SELECT method_name, is_credit_card, visual_kind, card_color FROM payment_methods ORDER BY id'
  );
  assert.strictEqual(rows[0].is_credit_card, 1);
  assert.strictEqual(rows[0].visual_kind, 'credit_card');
  assert.strictEqual(rows[0].card_color, '#112233');
  assert.strictEqual(rows[1].is_credit_card, 0);
  assert.strictEqual(rows[1].visual_kind, 'debit_card');
  const tables = q(
    raw,
    "SELECT name FROM sqlite_master WHERE type='table'"
  ).map((row) => row.name);
  for (const name of [
    'financings',
    'financing_payments',
    'financing_adjustments',
  ]) {
    assert.ok(tables.includes(name), `missing table ${name}`);
  }
  raw.close();
  console.log('credit cards and financings migration: OK');
}

async function testFinancingPaymentCentsMigration() {
  const raw = new DatabaseSync(':memory:');
  raw.exec(`
    CREATE TABLE financings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      financed_cents INTEGER NOT NULL DEFAULT 0,
      annual_rate_bps INTEGER NOT NULL DEFAULT 0,
      term_months INTEGER NOT NULL DEFAULT 1
    );
    INSERT INTO financings (name, financed_cents, annual_rate_bps, term_months)
      VALUES ('Legacy', 100000, 0, 12);
  `);
  const migration = require(path.join(
    ROOT,
    'src/db/migrations/0012_financing_payment_cents.ts'
  )).default;
  await migration.up(shim(raw));

  const columns = q(raw, 'PRAGMA table_info(financings)').map(
    (column) => column.name
  );
  assert.ok(columns.includes('payment_cents'), 'missing payment_cents');
  const row = q(raw, 'SELECT payment_cents FROM financings')[0];
  assert.strictEqual(row.payment_cents, null);
  raw.close();
  console.log('financing payment cents migration: OK');
}

async function testRecordsSharedAmountsMigration() {
  const raw = new DatabaseSync(':memory:');
  raw.exec(`
    CREATE TABLE records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      amount INTEGER NOT NULL,
      record_name TEXT NOT NULL,
      date INTEGER NOT NULL
    );
    INSERT INTO records (amount, record_name, date) VALUES (1000, 'Test', 1);
  `);
  const migration = require(path.join(
    ROOT,
    'src/db/migrations/0015_records_shared_amounts.ts'
  )).default;
  await migration.up(shim(raw));

  const row = q(
    raw,
    'SELECT own_amount_cents, shared_amount_cents FROM records'
  )[0];
  assert.strictEqual(row.own_amount_cents, 1000);
  assert.strictEqual(row.shared_amount_cents, 0);
  raw.close();
  console.log('records shared amounts migration: OK');
}

async function testPeopleAndSharedParticipantsMigration() {
  const raw = new DatabaseSync(':memory:');
  raw.exec(`
    CREATE TABLE financings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      is_shared INTEGER NOT NULL DEFAULT 0,
      shared_percent REAL,
      shared_counterparty TEXT,
      deleted_at INTEGER
    );
    INSERT INTO financings (name, is_shared, shared_percent, shared_counterparty)
      VALUES ('Shared loan', 1, 50, 'Ana');
  `);
  const migration = require(path.join(
    ROOT,
    'src/db/migrations/0014_people_and_shared_participants.ts'
  )).default;
  await migration.up(shim(raw));

  const tables = q(
    raw,
    "SELECT name FROM sqlite_master WHERE type='table'"
  ).map((row) => row.name);
  assert.ok(tables.includes('people'), 'missing people table');
  assert.ok(
    tables.includes('shared_expense_participants'),
    'missing shared_expense_participants table'
  );
  const person = q(raw, 'SELECT id, name FROM people')[0];
  assert.strictEqual(person.name, 'Ana');
  const participant = q(
    raw,
    'SELECT owner_type, owner_id, person_id, share_percent FROM shared_expense_participants'
  )[0];
  assert.strictEqual(participant.owner_type, 'financing');
  assert.strictEqual(participant.owner_id, 1);
  assert.strictEqual(participant.person_id, person.id);
  assert.strictEqual(participant.share_percent, 50);
  raw.close();
  console.log('people and shared participants migration: OK');
}

async function testVehicleSettingsRecordTypeMigration() {
  const raw = new DatabaseSync(':memory:');
  raw.exec(`
    CREATE TABLE vehicle_settings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      setting_key TEXT NOT NULL UNIQUE,
      category_id INTEGER,
      payment_method_id INTEGER
    );
    INSERT INTO vehicle_settings (setting_key) VALUES ('fuel');
  `);
  const migration = require(path.join(
    ROOT,
    'src/db/migrations/0013_vehicle_settings_record_type.ts'
  )).default;
  await migration.up(shim(raw));

  const columns = q(raw, 'PRAGMA table_info(vehicle_settings)').map(
    (column) => column.name
  );
  assert.ok(columns.includes('record_type_id'), 'missing record_type_id');
  const row = q(raw, 'SELECT record_type_id FROM vehicle_settings')[0];
  assert.strictEqual(row.record_type_id, null);
  raw.close();
  console.log('vehicle settings record type migration: OK');
}

async function testPeopleInsert() {
  const raw = new DatabaseSync(':memory:');
  const db = shim(raw);
  await migrateDb(db);
  const orm = new ORM(db, 'People');
  const id = await orm.insert({ name: 'Ana' });
  assert.ok(id > 0, 'person id should be positive');
  const person = q(raw, 'SELECT name, is_active FROM people WHERE id = ?', [id])[0];
  assert.strictEqual(person.name, 'Ana');
  assert.strictEqual(person.is_active, 1);
  raw.close();
  console.log('people insert: OK');
}

async function testSavingsGoalsAndMovements() {
  const raw = new DatabaseSync(':memory:');
  const db = shim(raw);
  await migrateDb(db);

  const savingColumns = q(raw, 'PRAGMA table_info(savings)').map((c) => c.name);
  for (const column of [
    'target_amount_cents',
    'target_date',
    'status',
    'goal_reached_at',
    'records_mode',
    'contribution_rule',
    'contribution_percent_bps',
    'contribution_amount_cents',
    'own_amount_cents',
    'shared_amount_cents',
  ]) {
    assert.ok(savingColumns.includes(column), `missing savings.${column}`);
  }

  const movementColumns = q(raw, 'PRAGMA table_info(savings_history)').map(
    (c) => c.name
  );
  for (const column of [
    'person_id',
    'kind',
    'amount_cents',
    'period_year',
    'period_month',
    'record_id',
    'record_type_id',
  ]) {
    assert.ok(
      movementColumns.includes(column),
      `missing savings_history.${column}`
    );
  }

  const savings = new ORM(db, 'Savings');
  const savingId = await savings.insert({
    saving_name: 'Trip',
    amount: 10000,
    status: 'active',
    records_mode: 'separate',
    contribution_rule: 'none',
    own_amount_cents: 10000,
    shared_amount_cents: 0,
  });
  assert.ok(savingId > 0);

  const history = new ORM(db, 'SavingsHistory');
  const movementId = await history.insert({
    savings_id: savingId,
    kind: 'initial',
    amount_cents: 10000,
    previous_amount: 0,
    new_amount: 10000,
    change_date: 1700000000000,
    period_year: 2023,
    period_month: 11,
  });
  assert.ok(movementId > 0);

  assert.strictEqual(
    q(raw, "SELECT trophy_color FROM savings_settings WHERE setting_key = 'savings'")[0]
      .trophy_color,
    '#C9A227'
  );

  raw.close();
  console.log('savings goals and movements: OK');
}

async function testSavingsLegacyMigrationAndMovement() {
  const raw = new DatabaseSync(':memory:');
  raw.exec(`
    CREATE TABLE record_types (id INTEGER PRIMARY KEY AUTOINCREMENT);
    CREATE TABLE payment_methods (id INTEGER PRIMARY KEY AUTOINCREMENT);
    CREATE TABLE categories (id INTEGER PRIMARY KEY AUTOINCREMENT);
    CREATE TABLE shared_expense_participants (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      owner_type TEXT,
      owner_id INTEGER,
      person_id INTEGER,
      share_percent REAL,
      notes TEXT,
      deleted_at INTEGER
    );
    CREATE TABLE savings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      saving_name TEXT NOT NULL,
      amount INTEGER NOT NULL,
      created_at INTEGER,
      updated_at INTEGER,
      deleted_at INTEGER
    );
    CREATE TABLE savings_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      savings_id INTEGER,
      previous_amount INTEGER NOT NULL,
      new_amount INTEGER NOT NULL,
      change_date INTEGER NOT NULL,
      created_at INTEGER,
      updated_at INTEGER,
      deleted_at INTEGER
    );
    INSERT INTO savings (saving_name, amount, created_at)
      VALUES ('Legacy', 12500, 1700000000000);
    INSERT INTO savings_history
      (savings_id, previous_amount, new_amount, change_date)
      VALUES (1, 10000, 12500, 1700000001000);
  `);

  const goals = require(path.join(
    ROOT,
    'src/db/migrations/0017_savings_goals_and_sharing.ts'
  )).default;
  const movements = require(path.join(
    ROOT,
    'src/db/migrations/0018_savings_movements.ts'
  )).default;
  await goals.up(shim(raw));
  await movements.up(shim(raw));

  const saving = q(
    raw,
    'SELECT status, records_mode, contribution_rule, own_amount_cents, shared_amount_cents FROM savings'
  )[0];
  assert.strictEqual(saving.status, 'active');
  assert.strictEqual(saving.records_mode, 'separate');
  assert.strictEqual(saving.contribution_rule, 'none');
  assert.strictEqual(saving.own_amount_cents, 12500);
  assert.strictEqual(saving.shared_amount_cents, 0);

  const initial = q(
    raw,
    "SELECT kind, amount_cents, previous_amount, new_amount FROM savings_history WHERE kind = 'initial'"
  )[0];
  assert.strictEqual(initial.amount_cents, 10000);
  assert.strictEqual(initial.previous_amount, 0);
  assert.strictEqual(initial.new_amount, 10000);

  const deposit = q(
    raw,
    "SELECT kind, amount_cents, period_year, period_month FROM savings_history WHERE kind = 'deposit'"
  )[0];
  assert.strictEqual(deposit.amount_cents, 2500);
  assert.strictEqual(deposit.period_year, 2023);
  assert.strictEqual(deposit.period_month, 11);

  const db = shim(raw);
  const { insertSavingMovement, syncSavingTotals } = require(
    path.join(ROOT, 'src/db/repositories/savings.ts')
  );
  const savings = new ORM(db, 'Savings');
  const current = await savings.getById(1);
  const movementId = await insertSavingMovement(
    db,
    {
      savings_id: 1,
      kind: 'withdrawal',
      amount_cents: 2500,
      change_date: 1700000002000,
    },
    current,
    null
  );
  assert.ok(movementId > 0);
  await syncSavingTotals(db, 1);

  const updated = q(raw, 'SELECT amount, own_amount_cents, shared_amount_cents FROM savings')[0];
  assert.strictEqual(updated.amount, 10000);
  assert.strictEqual(updated.own_amount_cents, 10000);
  assert.strictEqual(updated.shared_amount_cents, 0);

  const refreshed = await savings.getById(1);
  await assert.rejects(
    () =>
      insertSavingMovement(
        db,
        {
          savings_id: 1,
          kind: 'withdrawal',
          amount_cents: 999999,
          change_date: 1700000003000,
        },
        refreshed,
        null
      ),
    /SAVING_INSUFFICIENT_FUNDS/
  );

  raw.close();
  console.log('savings legacy migration and movement: OK');
}

async function testSavingsInitialRepairMigration() {
  const raw = new DatabaseSync(':memory:');
  raw.exec(`
    CREATE TABLE record_types (id INTEGER PRIMARY KEY AUTOINCREMENT);
    CREATE TABLE payment_methods (id INTEGER PRIMARY KEY AUTOINCREMENT);
    CREATE TABLE categories (id INTEGER PRIMARY KEY AUTOINCREMENT);
    CREATE TABLE shared_expense_participants (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      owner_type TEXT,
      owner_id INTEGER,
      person_id INTEGER,
      share_percent REAL,
      notes TEXT,
      deleted_at INTEGER
    );
    CREATE TABLE savings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      saving_name TEXT NOT NULL,
      amount INTEGER NOT NULL,
      created_at INTEGER,
      updated_at INTEGER,
      deleted_at INTEGER
    );
    CREATE TABLE savings_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      savings_id INTEGER,
      previous_amount INTEGER NOT NULL,
      new_amount INTEGER NOT NULL,
      change_date INTEGER NOT NULL,
      created_at INTEGER,
      updated_at INTEGER,
      deleted_at INTEGER
    );
    INSERT INTO savings (saving_name, amount, created_at)
      VALUES ('Already migrated', 12500, 1700000003000);
    INSERT INTO savings_history
      (savings_id, previous_amount, new_amount, change_date)
      VALUES (1, 10000, 12500, 1700000001000);
  `);

  const goals = require(path.join(
    ROOT,
    'src/db/migrations/0017_savings_goals_and_sharing.ts'
  )).default;
  const movements = require(path.join(
    ROOT,
    'src/db/migrations/0018_savings_movements.ts'
  )).default;
  const repair = require(path.join(
    ROOT,
    'src/db/migrations/0029_savings_initial_order.ts'
  )).default;
  await goals.up(shim(raw));
  await movements.up(shim(raw));

  // Simulate a database that already ran 0018 with a late initial and an
  // extra initial that should be consolidated.
  raw.exec(`
    INSERT INTO savings_history
      (savings_id, kind, amount_cents, previous_amount, new_amount, change_date,
       period_year, period_month)
    VALUES (1, 'initial', 9999, 0, 9999, 1700000004000, 2023, 11);
  `);

  const before = q(
    raw,
    "SELECT id, kind, amount_cents, change_date FROM savings_history WHERE kind = 'initial' AND deleted_at IS NULL ORDER BY change_date"
  );
  assert.strictEqual(before.length, 2);
  assert.ok(before[1].change_date > 1700000001000);

  await repair.up(shim(raw));

  const initials = q(
    raw,
    "SELECT id, amount_cents, previous_amount, new_amount, change_date FROM savings_history WHERE kind = 'initial' AND deleted_at IS NULL ORDER BY change_date"
  );
  assert.strictEqual(initials.length, 1);
  assert.strictEqual(initials[0].amount_cents, 10000);
  assert.strictEqual(initials[0].previous_amount, 0);
  assert.strictEqual(initials[0].new_amount, 10000);
  assert.strictEqual(initials[0].change_date, 1700000000999);

  const repairedSaving = q(
    raw,
    'SELECT amount, own_amount_cents, shared_amount_cents FROM savings WHERE id = 1'
  )[0];
  assert.strictEqual(repairedSaving.amount, 12500);
  assert.strictEqual(repairedSaving.own_amount_cents, 12500);
  assert.strictEqual(repairedSaving.shared_amount_cents, 0);

  await repair.up(shim(raw));
  const afterSecondRun = q(
    raw,
    "SELECT id, amount_cents, change_date FROM savings_history WHERE kind = 'initial' AND deleted_at IS NULL"
  );
  assert.strictEqual(afterSecondRun.length, 1);
  assert.strictEqual(afterSecondRun[0].amount_cents, 10000);
  assert.strictEqual(afterSecondRun[0].change_date, 1700000000999);

  raw.close();
  console.log('savings initial repair migration: OK');
}

async function testRecordsSavingSourceMigration() {
  const raw = new DatabaseSync(':memory:');
  raw.exec(`
    CREATE TABLE records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      amount INTEGER NOT NULL,
      record_name TEXT NOT NULL,
      date INTEGER NOT NULL
    );
    CREATE TABLE savings_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      savings_id INTEGER,
      record_id INTEGER,
      deleted_at INTEGER
    );
    INSERT INTO records (amount, record_name, date) VALUES (1000, 'Expense', 1);
    INSERT INTO records (amount, record_name, date) VALUES (2000, 'Saving · Trip', 2);
    INSERT INTO savings_history (savings_id, record_id) VALUES (7, 1);
    INSERT INTO savings_history (savings_id, record_id) VALUES (8, 2);
  `);
  const migration = require(path.join(
    ROOT,
    'src/db/migrations/0019_records_saving_source.ts'
  )).default;
  await migration.up(shim(raw));
  assert.strictEqual(
    q(raw, 'SELECT saving_id FROM records WHERE id = 1')[0].saving_id,
    7
  );
  // Records created from a movement must stay regular records.
  assert.strictEqual(
    q(raw, 'SELECT saving_id FROM records WHERE id = 2')[0].saving_id,
    null
  );

  // Simulate a database that ran the first version of 0019 and got the marker.
  raw.exec('UPDATE records SET saving_id = 8 WHERE id = 2');
  const cleanup = require(path.join(
    ROOT,
    'src/db/migrations/0020_clear_movement_saving_source.ts'
  )).default;
  await cleanup.up(shim(raw));
  assert.strictEqual(
    q(raw, 'SELECT saving_id FROM records WHERE id = 1')[0].saving_id,
    7
  );
  assert.strictEqual(
    q(raw, 'SELECT saving_id FROM records WHERE id = 2')[0].saving_id,
    null
  );
  raw.close();
  console.log('records saving source migration: OK');
}

async function testSavingsRecordLink() {
  const raw = new DatabaseSync(':memory:');
  const db = shim(raw);
  await migrateDb(db);

  const records = new ORM(db, 'Records');
  const recordId = await records.insert({
    amount: 2500,
    own_amount_cents: 2500,
    shared_amount_cents: 0,
    record_name: 'Saving expense',
    date: 1700000002000,
  });

  const savings = new ORM(db, 'Savings');
  const savingId = await savings.insert({
    saving_name: 'Linked',
    amount: 10000,
    status: 'active',
    records_mode: 'linked',
    contribution_rule: 'none',
    own_amount_cents: 10000,
    shared_amount_cents: 0,
  });

  const {
    assertRecordAvailable,
    insertSavingMovement,
    syncSavingTotals,
  } = require(path.join(ROOT, 'src/db/repositories/savings.ts'));
  const current = await savings.getById(savingId);

  await insertSavingMovement(
    db,
    {
      savings_id: savingId,
      kind: 'initial',
      amount_cents: 10000,
      change_date: 1700000000000,
    },
    current,
    null
  );

  const refreshed = await savings.getById(savingId);
  const linkedMovement = await insertSavingMovement(
    db,
    {
      savings_id: savingId,
      kind: 'withdrawal',
      amount_cents: 2500,
      change_date: 1700000002000,
    },
    refreshed,
    recordId
  );
  await syncSavingTotals(db, savingId);

  const linkedRow = q(
    raw,
    'SELECT record_id FROM savings_history WHERE id = ?',
    [linkedMovement]
  )[0];
  assert.strictEqual(linkedRow.record_id, recordId);
  assert.strictEqual(
    q(raw, 'SELECT amount FROM savings WHERE id = ?', [savingId])[0].amount,
    7500
  );

  await assert.rejects(
    () => assertRecordAvailable(db, recordId),
    /RECORD_ALREADY_LINKED/,
    'a record already linked to a saving must be rejected'
  );

  // The movement detail view enriches movements with their linked record.
  const enriched = await records
    .where('id', [recordId], 'IN')
    .joinMany(['Categories', 'PaymentMethods', 'RecordTypes'])
    .getAll();
  assert.strictEqual(enriched.length, 1);
  assert.strictEqual(enriched[0].record_name, 'Saving expense');

  const beforeCount = q(raw, 'SELECT COUNT(*) AS c FROM records')[0].c;
  const currentAfterLink = await savings.getById(savingId);
  await insertSavingMovement(
    db,
    {
      savings_id: savingId,
      kind: 'withdrawal',
      amount_cents: 1000,
      change_date: 1700000003000,
    },
    currentAfterLink,
    null
  );
  await syncSavingTotals(db, savingId);
  assert.strictEqual(
    q(raw, 'SELECT amount FROM savings WHERE id = ?', [savingId])[0].amount,
    6500
  );
  assert.strictEqual(
    q(raw, 'SELECT COUNT(*) AS c FROM records')[0].c,
    beforeCount,
    'an unlinked movement must not create a record'
  );

  raw.close();
  console.log('savings record link and unlink: OK');
}

async function testMoneyRebuildKeepsCents() {
  const raw = new DatabaseSync(':memory:');
  raw.exec(`
    CREATE TABLE paid_credits (id INTEGER PRIMARY KEY AUTOINCREMENT);
    CREATE TABLE savings (id INTEGER PRIMARY KEY AUTOINCREMENT);
    CREATE TABLE records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      amount INTEGER NOT NULL,
      record_name TEXT NOT NULL,
      date INTEGER NOT NULL,
      record_type_id INTEGER,
      group_id INTEGER,
      category_id INTEGER,
      payment_method_id INTEGER,
      fixed_id INTEGER,
      paid_credit_id INTEGER,
      created_at INTEGER,
      updated_at INTEGER,
      deleted_at INTEGER
    );
    INSERT INTO records (amount, record_name, date) VALUES (2500, 'Test', 1);
  `);
  const { ensureSchema } = require(path.join(ROOT, 'src/db/schema/apply.ts'));
  await ensureSchema(shim(raw));
  assert.strictEqual(
    q(raw, 'SELECT amount FROM records')[0].amount,
    2500,
    'integer cents must not be multiplied again during a rebuild'
  );
  raw.close();
  console.log('money rebuild idempotency: OK');
}

async function testSharedPaymentAllocations() {
  const raw = new DatabaseSync(':memory:');
  const db = shim(raw);
  await migrateDb(db);
  const tables = q(
    raw,
    "SELECT name FROM sqlite_master WHERE type='table'"
  ).map((row) => row.name);
  assert.ok(
    tables.includes('shared_payment_allocations'),
    'missing shared_payment_allocations table'
  );

  const people = new ORM(db, 'People');
  const personId = await people.insert({ name: 'Ana' });
  const records = new ORM(db, 'Records');
  const recordId = await records.insert({
    amount: 5000,
    own_amount_cents: 5000,
    shared_amount_cents: 5000,
    record_name: 'Shared rent',
    date: 1,
  });
  const allocations = new ORM(db, 'SharedPaymentAllocations');
  await allocations.insert({
    person_id: personId,
    owner_type: 'fixed',
    owner_id: 1,
    record_id: recordId,
    label: 'Shared rent',
    date: 1,
    amount_cents: 5000,
    share_percent: 50,
  });

  const total = q(
    raw,
    'SELECT SUM(amount_cents) AS total FROM shared_payment_allocations WHERE person_id = ?',
    [personId]
  )[0].total;
  assert.strictEqual(total, 5000);
  raw.close();
  console.log('shared payment allocations: OK');
}

async function testRecordsPayerAndSettlements() {
  const raw = new DatabaseSync(':memory:');
  const db = shim(raw);
  await migrateDb(db);

  const recordColumns = q(raw, 'PRAGMA table_info(records)').map((row) => row.name);
  assert.ok(recordColumns.includes('paid_by_person_id'), 'missing paid_by_person_id');
  assert.ok(recordColumns.includes('paid_scope'), 'missing paid_scope');

  const tables = q(raw, "SELECT name FROM sqlite_master WHERE type='table'").map(
    (row) => row.name
  );
  assert.ok(tables.includes('person_settlements'), 'missing person_settlements table');

  raw.exec(`
    INSERT INTO records (amount, record_name, date)
    VALUES (1000, 'Default payer', 1);
  `);
  const defaultRecord = q(
    raw,
    "SELECT paid_by_person_id, paid_scope FROM records WHERE record_name = 'Default payer'"
  )[0];
  assert.strictEqual(defaultRecord.paid_by_person_id, null);
  assert.strictEqual(defaultRecord.paid_scope, 'full');

  const people = new ORM(db, 'People');
  const personId = await people.insert({ name: 'Ana' });
  const records = new ORM(db, 'Records');
  const recordId = await records.insert({
    amount: 5000,
    own_amount_cents: 5000,
    shared_amount_cents: 5000,
    record_name: 'Shared groceries',
    date: 2,
    paid_by_person_id: personId,
    paid_scope: 'full',
  });

  const stored = q(
    raw,
    'SELECT paid_by_person_id, paid_scope FROM records WHERE id = ?',
    [recordId]
  )[0];
  assert.strictEqual(stored.paid_by_person_id, personId);
  assert.strictEqual(stored.paid_scope, 'full');

  const settlements = new ORM(db, 'PersonSettlements');
  const settlementId = await settlements.insert({
    person_id: personId,
    group_id: null,
    date: 3,
    amount_cents: 5000,
    direction: 'they_paid_me',
    notes: 'Settle',
  });
  const settlement = q(
    raw,
    'SELECT person_id, direction, amount_cents FROM person_settlements WHERE id = ?',
    [settlementId]
  )[0];
  assert.strictEqual(settlement.person_id, personId);
  assert.strictEqual(settlement.direction, 'they_paid_me');
  assert.strictEqual(settlement.amount_cents, 5000);

  await settlements.delete(settlementId);
  assert.strictEqual((await settlements.getAll()).length, 0);

  raw.close();
  console.log('records payer and settlements: OK');
}

async function testSharedParticipantAmounts() {
  const raw = new DatabaseSync(':memory:');
  const db = shim(raw);
  await migrateDb(db);

  const columns = q(
    raw,
    'PRAGMA table_info(shared_expense_participants)'
  ).map((row) => row.name);
  assert.ok(columns.includes('share_mode'), 'missing share_mode');
  assert.ok(columns.includes('share_amount_cents'), 'missing share_amount_cents');

  const people = new ORM(db, 'People');
  const personId = await people.insert({ name: 'Ana' });
  const participants = new ORM(db, 'SharedExpenseParticipants');
  const percentId = await participants.insert({
    owner_type: 'record',
    owner_id: 1,
    person_id: personId,
    share_percent: 50,
  });
  const amountId = await participants.insert({
    owner_type: 'record',
    owner_id: 1,
    person_id: personId,
    share_percent: 0,
    share_mode: 'amount',
    share_amount_cents: 250,
  });

  const percent = q(
    raw,
    'SELECT share_mode, share_amount_cents FROM shared_expense_participants WHERE id = ?',
    [percentId]
  )[0];
  const amount = q(
    raw,
    'SELECT share_mode, share_amount_cents FROM shared_expense_participants WHERE id = ?',
    [amountId]
  )[0];
  assert.strictEqual(percent.share_mode, 'percent');
  assert.strictEqual(percent.share_amount_cents, null);
  assert.strictEqual(amount.share_mode, 'amount');
  assert.strictEqual(amount.share_amount_cents, 250);

  raw.close();
  console.log('shared participant amounts: OK');
}

async function testVehicleInsert() {
  const raw = new DatabaseSync(':memory:');
  const db = shim(raw);
  await migrateDb(db);
  const orm = new ORM(db, 'Vehicles');
  const payload = vehicleInputSchema.parse({
    name: 'Test car',
    make: 'Test',
    model: null,
    year: null,
    plate: null,
    color: '#3366ff',
    vehicle_type: 'suv',
    fuel_type: 'gasoline',
    distance_unit: 'mi',
    volume_unit: 'gal',
    consumption_format: 'mi_gal',
    tank_capacity: null,
    tank_capacity_unit: null,
    is_default: true,
    notes: null,
  });
  const shouldDefault =
    payload.is_default === true || payload.is_default === 1;
  const id = await orm.insert({
    ...payload,
    is_default: shouldDefault ? 1 : 0,
  });
  const row = q(raw, 'SELECT * FROM vehicles WHERE id = ?', [id])[0];
  assert.strictEqual(row.name, 'Test car');
  assert.strictEqual(row.color, '#3366ff');
  assert.strictEqual(row.vehicle_type, 'suv');
  raw.close();
  console.log('vehicle insert: OK');
}

async function testVehicleTypeMigration() {
  const raw = new DatabaseSync(':memory:');
  raw.exec(`
    CREATE TABLE vehicles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      color TEXT,
      is_default INTEGER NOT NULL DEFAULT 0,
      deleted_at INTEGER
    );
    INSERT INTO vehicles (name, color) VALUES ('Test', 'Rojo');
  `);
  const migration = require(path.join(
    ROOT,
    'src/db/migrations/0009_vehicle_type.ts'
  )).default;
  await migration.up(shim(raw));
  const columns = q(raw, 'PRAGMA table_info(vehicles)');
  assert.ok(columns.some((column) => column.name === 'vehicle_type'));
  assert.strictEqual(
    q(raw, 'SELECT vehicle_type FROM vehicles')[0].vehicle_type,
    'car'
  );
  raw.close();
  console.log('vehicle type migration: OK');
}

async function testVehicleTypeModelsMigration() {
  const raw = new DatabaseSync(':memory:');
  raw.exec(`
    CREATE TABLE vehicles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      vehicle_type TEXT NOT NULL DEFAULT 'car',
      deleted_at INTEGER
    );
    INSERT INTO vehicles (name, vehicle_type) VALUES ('Sedan', 'car');
    INSERT INTO vehicles (name, vehicle_type) VALUES ('Van', 'van');
    INSERT INTO vehicles (name, vehicle_type) VALUES ('SUV', 'suv');
  `);
  const migration = require(path.join(
    ROOT,
    'src/db/migrations/0010_vehicle_type_models.ts'
  )).default;
  await migration.up(shim(raw));
  const rows = q(raw, 'SELECT vehicle_type FROM vehicles ORDER BY id');
  assert.deepStrictEqual(
    rows.map((row) => row.vehicle_type),
    ['sedan', 'furgon', 'suv']
  );
  raw.close();
  console.log('vehicle type models migration: OK');
}

async function testFuelBaselineMigration() {
  const raw = new DatabaseSync(':memory:');
  raw.exec(`
    CREATE TABLE vehicles (id INTEGER PRIMARY KEY AUTOINCREMENT);
    INSERT INTO vehicles (id) VALUES (1);
    CREATE TABLE vehicle_fuel_entries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      vehicle_id INTEGER NOT NULL,
      date INTEGER NOT NULL,
      odometer REAL,
      odometer_source TEXT,
      distance_unit TEXT NOT NULL DEFAULT 'mi',
      distance_traveled REAL,
      distance_source TEXT,
      volume REAL NOT NULL,
      volume_unit TEXT NOT NULL DEFAULT 'gal',
      price_per_unit INTEGER NOT NULL,
      total_cost INTEGER NOT NULL,
      is_full_tank INTEGER NOT NULL DEFAULT 1,
      station TEXT,
      notes TEXT,
      created_at INTEGER,
      updated_at INTEGER,
      deleted_at INTEGER
    );
    INSERT INTO vehicle_fuel_entries
      (vehicle_id, date, odometer, distance_unit, volume, volume_unit, price_per_unit, total_cost, is_full_tank)
    VALUES (1, 1700000000000, 1000, 'mi', 10, 'gal', 350, 3500, 1);
  `);

  const migration = require(path.join(
    ROOT,
    'src/db/migrations/0008_fuel_baseline.ts'
  )).default;
  await migration.up(shim(raw));

  const columns = q(raw, 'PRAGMA table_info(vehicle_fuel_entries)');
  assert.ok(columns.some((column) => column.name === 'is_baseline'));
  for (const name of ['volume', 'price_per_unit', 'total_cost']) {
    assert.strictEqual(
      columns.find((column) => column.name === name)?.notnull,
      0,
      `${name} should be nullable after migration`
    );
  }
  const row = q(raw, 'SELECT * FROM vehicle_fuel_entries')[0];
  assert.strictEqual(row.volume, 10);
  assert.strictEqual(row.total_cost, 3500);
  assert.strictEqual(row.is_baseline, 0);
  raw.close();
  console.log('fuel baseline migration: OK');
}

async function testInterruptedRebuild() {
  const raw = new DatabaseSync(':memory:');
  raw.exec(legacySchema);
  raw.exec(legacySeed);
  // Simulate a crash after renaming Groups but before creating the new table.
  raw.exec('ALTER TABLE Groups RENAME TO __legacy_groups');
  const db = shim(raw);
  await migrateDb(db);
  const tables = q(raw, "SELECT name FROM sqlite_master WHERE type='table'").map(r => r.name);
  assert.ok(!tables.includes('__legacy_groups'));
  assert.strictEqual(q(raw, 'SELECT group_name FROM groups')[0].group_name, 'Legacy Group');
  assert.strictEqual(q(raw, 'SELECT goal FROM groups')[0].goal, 500050);
  raw.close();
  console.log('interrupted rebuild recovery: OK');
}

async function testImportWithLegacyForeignKeys() {
  const raw = new DatabaseSync(':memory:');
  const db = shim(raw);
  await migrateDb(db);

  const groupId = q(raw, 'SELECT id FROM groups ORDER BY id LIMIT 1')[0].id;
  raw.exec('PRAGMA foreign_keys = OFF;');
  raw.exec('ALTER TABLE groups RENAME TO __legacy_groups;');
  raw.exec('CREATE TABLE groups (id INTEGER PRIMARY KEY, group_name TEXT);');
  raw.exec(
    `INSERT INTO groups (id, group_name)
     SELECT id, group_name FROM __legacy_groups;`
  );

  const { ensureSchema } = require(
    path.join(ROOT, 'src/db/schema/apply.ts')
  );
  await ensureSchema(shim(raw));

  const recordsFks = q(raw, 'PRAGMA foreign_key_list(records)');
  assert.ok(
    recordsFks.some((foreignKey) => foreignKey.table === 'groups'),
    'records FK should point to groups after import repair'
  );
  assert.ok(
    !recordsFks.some((foreignKey) => foreignKey.table === '__legacy_groups'),
    'records FK should not keep the legacy target'
  );

  raw.exec('PRAGMA foreign_keys = ON;');
  raw.exec(
    `INSERT INTO records (amount, record_name, date, group_id)
     VALUES (1000, 'Repair check', ${Date.now()}, ${groupId});`
  );

  raw.close();
  console.log('import with legacy foreign keys: OK');
}

async function testGroupClosings() {
  const raw = new DatabaseSync(':memory:');
  const db = shim(raw);
  await migrateDb(db);

  const groups = new ORM(db, 'Groups');
  const group = (await groups.getAll())[0];
  const groupId = group.id;
  const closings = new ORM(db, 'GroupClosings');
  const lines = new ORM(db, 'GroupClosingLines');
  const now = Date.now();

  const base = {
    group_id: groupId,
    close_name: 'Cierre de prueba',
    close_date: now,
    period_start: now - 86400000,
    period_end: now,
    editable_until: now + 86400000,
    status: 'draft',
    notes: null,
    total_available_cents: 1000,
    total_reserve_cents: 500,
    total_obligations_cents: 800,
    result_cents: 200,
    total_resolution_cents: 200,
    remaining_cents: 0,
  };

  const closingId = await closings.insert(base);
  await lines.insert({
    closing_id: closingId,
    section: 'available',
    kind: 'manual',
    label: 'Disponible',
    operation: 'add',
    amount_cents: 1000,
    sort_order: 0,
  });
  await lines.insert({
    closing_id: closingId,
    section: 'obligation',
    kind: 'manual',
    label: 'Pago',
    operation: 'add',
    amount_cents: 800,
    sort_order: 1,
  });

  const storedLines = await lines.where('closing_id', closingId).getAll();
  assert.strictEqual(storedLines.length, 2);
  assert.strictEqual(storedLines[0].amount_cents, 1000);

  const paymentMethodId = q(
    raw,
    'SELECT id FROM payment_methods ORDER BY id LIMIT 1'
  )[0].id;
  await lines.insert({
    closing_id: closingId,
    section: 'obligation',
    kind: 'card',
    label: 'Card',
    operation: 'add',
    amount_cents: 1000,
    payment_method_id: paymentMethodId,
    sort_order: 2,
  });
  let duplicateSourceFailed = false;
  try {
    await lines.insert({
      closing_id: closingId,
      section: 'obligation',
      kind: 'card',
      label: 'Card duplicate',
      operation: 'add',
      amount_cents: 1000,
      payment_method_id: paymentMethodId,
      sort_order: 3,
    });
  } catch {
    duplicateSourceFailed = true;
  }
  assert.ok(
    duplicateSourceFailed,
    'the same registered source cannot be added twice'
  );

  const indexes = q(raw, 'PRAGMA index_list(group_closings)');
  const finalIndex = indexes.find((index) => index.name === 'idx_group_closings_final');
  assert.ok(finalIndex, 'final closing index should exist');
  assert.strictEqual(finalIndex.unique, 1);

  await closings.update(closingId, { status: 'final' });
  let secondFinalFailed = false;
  try {
    await closings.insert({ ...base, status: 'final' });
  } catch {
    secondFinalFailed = true;
  }
  assert.ok(secondFinalFailed, 'only one final closing per group is allowed');

  await closings.delete(closingId);
  const replacementFinal = await closings.insert({
    ...base,
    status: 'final',
  });
  assert.ok(replacementFinal > 0, 'a final closing can be created after soft delete');

  const timestamp = q(
    raw,
    'SELECT created_at FROM group_closings WHERE id = ?',
    [replacementFinal]
  )[0];
  assert.ok(timestamp.created_at != null, 'audit timestamps should be filled');

  await lines.deleteWhere('closing_id', replacementFinal);
  await closings.delete(replacementFinal);
  assert.strictEqual(
    (await closings.getAll()).length,
    0,
    'soft deleted closings should be hidden'
  );

  raw.close();
  console.log('group closings: OK');
}

async function testShoppingLists() {
  const raw = new DatabaseSync(':memory:');
  raw.exec('PRAGMA foreign_keys = ON');
  const db = shim(raw);
  await migrateDb(db);

  const lists = new ORM(db, 'ShoppingLists');
  const items = new ORM(db, 'ShoppingListItems');

  const listId = await lists.insert(
    shoppingListInputSchema.parse({ list_name: 'Groceries' })
  );
  const milkId = await items.insert(
    shoppingListItemInputSchema.parse({
      shopping_list_id: listId,
      item_name: 'Milk',
      price_cents: 350,
      quantity: 1.5,
      unit: 'kg',
      is_checked: true,
      sort_order: 0,
    })
  );
  await items.insert(
    shoppingListItemInputSchema.parse({
      shopping_list_id: listId,
      item_name: 'Bread',
      price_cents: null,
      is_checked: true,
      sort_order: 1,
    })
  );

  const listRow = q(raw, 'SELECT * FROM shopping_lists WHERE id = ?', [listId])[0];
  assert.strictEqual(listRow.status, 'open');
  assert.ok(listRow.created_at != null, 'shopping list audit timestamp');

  const itemRows = q(
    raw,
    'SELECT * FROM shopping_list_items WHERE shopping_list_id = ? ORDER BY sort_order',
    [listId]
  );
  assert.strictEqual(itemRows.length, 2);
  assert.strictEqual(itemRows[0].id, milkId);
  assert.strictEqual(itemRows[0].quantity, 1.5);
  assert.strictEqual(itemRows[0].unit, 'kg');
  assert.strictEqual(itemRows[1].price_cents, null);

  const indexes = q(
    raw,
    "SELECT name FROM sqlite_master WHERE type = 'index' AND tbl_name IN ('shopping_lists', 'shopping_list_items')"
  );
  assert.ok(indexes.some((index) => index.name === 'idx_shopping_lists_status'));
  assert.ok(indexes.some((index) => index.name === 'idx_shopping_lists_record'));
  assert.ok(indexes.some((index) => index.name === 'idx_shopping_list_items_list'));

  const records = new ORM(db, 'Records');
  const recordId = await records.insert({
    amount: 350,
    own_amount_cents: 350,
    shared_amount_cents: 0,
    record_name: 'Milk',
    date: Date.now(),
  });
  await lists.update(listId, {
    record_id: recordId,
    record_total_cents: 350,
    purchase_date: Date.now(),
    status: 'closed',
    closed_at: Date.now(),
  });

  const secondId = await lists.insert(
    shoppingListInputSchema.parse({ list_name: 'Second' })
  );
  await assert.rejects(
    () => lists.update(secondId, { record_id: recordId }),
    'record_id must be unique per shopping list'
  );

  raw.exec(`DELETE FROM records WHERE id = ${recordId}`);
  const unlinked = q(raw, 'SELECT record_id FROM shopping_lists WHERE id = ?', [
    listId,
  ])[0];
  assert.strictEqual(unlinked.record_id, null, 'record FK uses SET NULL');

  await items.deleteWhere('shopping_list_id', listId);
  await lists.delete(listId);
  assert.strictEqual((await lists.getAll()).length, 1);
  assert.strictEqual(
    (await items.where('shopping_list_id', listId).getAll()).length,
    0,
    'items of a deleted list are hidden'
  );

  raw.close();
  console.log('shopping lists: OK');
}

async function testBags() {
  const raw = new DatabaseSync(':memory:');
  raw.exec('PRAGMA foreign_keys = ON');
  const db = shim(raw);
  await migrateDb(db);

  const bags = new ORM(db, 'Bags');
  const items = new ORM(db, 'BagItems');

  const bagId = await bags.insert(bagInputSchema.parse({ bag_name: 'Diciembre' }));
  const bagRow = q(raw, 'SELECT * FROM bags WHERE id = ?', [bagId])[0];
  assert.strictEqual(bagRow.bag_name, 'Diciembre');
  assert.ok(bagRow.created_at != null, 'bag audit timestamp');

  const addId = await items.insert(
    bagItemInputSchema.parse({
      bag_id: bagId,
      item_name: 'Ahorro Viaje',
      description: 'Ahorro «Viaje» · 4 dic 2026',
      amount_cents: 125000,
      direction: 'add',
      source_kind: 'saving',
      source_id: 9,
      source_name: 'Viaje',
      source_date: Date.now(),
    })
  );
  await items.insert(
    bagItemInputSchema.parse({
      bag_id: bagId,
      item_name: 'Súper semanal',
      amount_cents: 32050,
      direction: 'subtract',
      source_kind: 'shopping',
    })
  );
  await items.insert(
    bagItemInputSchema.parse({
      bag_id: bagId,
      item_name: 'Ingresos',
      amount_cents: 200000,
      direction: 'add',
      source_kind: 'summary',
    })
  );

  const rows = await items.where('bag_id', bagId).order('id', 'ASC').getAll();
  assert.strictEqual(rows.length, 3);
  assert.strictEqual(rows[0].id, addId);
  assert.strictEqual(rows[0].source_kind, 'saving');
  assert.strictEqual(rows[0].source_id, 9);
  assert.strictEqual(bagTotalCents(rows), 292950);

  const defaults = await items.insert(
    bagItemInputSchema.parse({
      bag_id: bagId,
      item_name: 'Manual',
      amount_cents: 100,
    })
  );
  const manual = q(raw, 'SELECT * FROM bag_items WHERE id = ?', [defaults])[0];
  assert.strictEqual(manual.direction, 'add');
  assert.strictEqual(manual.source_kind, 'manual');

  await assert.rejects(
    async () =>
      items.insert(
        bagItemInputSchema.parse({
          bag_id: bagId,
          item_name: 'Bad',
          amount_cents: 0,
        })
      ),
    'bag items require a positive amount'
  );
  await assert.rejects(
    async () =>
      items.insert(
        bagItemInputSchema.parse({
          bag_id: bagId,
          item_name: 'Bad direction',
          amount_cents: 100,
          direction: 'divide',
        })
      ),
    'bag direction is limited to add/subtract'
  );

  const indexes = q(
    raw,
    "SELECT name FROM sqlite_master WHERE type = 'index' AND tbl_name IN ('bags', 'bag_items')"
  );
  assert.ok(indexes.some((index) => index.name === 'idx_bags_active'));
  assert.ok(indexes.some((index) => index.name === 'idx_bag_items_bag'));

  await items.deleteWhere('bag_id', bagId);
  await bags.delete(bagId);
  assert.strictEqual((await bags.getAll()).length, 0);
  assert.strictEqual(
    (await items.where('bag_id', bagId).getAll()).length,
    0,
    'items of a deleted bag are hidden'
  );

  raw.close();
  console.log('bags: OK');
}

async function testShoppingUnitNormalizationMigration() {  const raw = new DatabaseSync(':memory:');
  raw.exec(`
    CREATE TABLE shopping_list_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      unit TEXT
    );
    INSERT INTO shopping_list_items (unit) VALUES ('u'), ('KGS'), ('oz'), (NULL);
  `);

  const migration = require(path.join(
    ROOT,
    'src/db/migrations/0030_normalize_shopping_units.ts'
  )).default;
  await migration.up(shim(raw));

  const units = raw
    .prepare('SELECT unit FROM shopping_list_items ORDER BY id')
    .all()
    .map((row) => row.unit);
  assert.deepStrictEqual(units, ['unit', 'kg', 'oz', null]);

  raw.close();
  console.log('shopping unit normalization: OK');
}

async function testCategoryIconsMigration() {
  const raw = new DatabaseSync(':memory:');
  raw.exec(`
    CREATE TABLE Categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      category_name TEXT NOT NULL UNIQUE,
      created_at INTEGER,
      updated_at INTEGER,
      deleted_at INTEGER
    );
    CREATE TABLE Migrations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      migration_name TEXT NOT NULL UNIQUE,
      applied_at INTEGER NOT NULL
    );
    INSERT INTO Migrations (migration_name, applied_at) VALUES ('0032_reminders', 0);
    INSERT INTO Categories (category_name) VALUES
      ('🏠 Casa'), ('🍕 Comida'), ('Comida'), ('Mascotas'), ('😀');
    PRAGMA user_version = 32;
  `);

  const db = shim(raw);
  await migrateDb(db);

  assert.strictEqual(
    q(raw, 'PRAGMA user_version')[0].user_version,
    SCHEMA_VERSION,
    'category icons database should be at the current schema version'
  );

  const casa = q(raw, "SELECT * FROM categories WHERE category_name = 'Casa'")[0];
  assert.ok(casa, 'the emoji prefix should be trimmed from the name');
  assert.strictEqual(casa.icon_kind, 'emoji');
  assert.strictEqual(casa.icon_value, '🏠');

  const collision = q(raw, "SELECT * FROM categories WHERE category_name = '🍕 Comida'")[0];
  assert.ok(collision, 'a colliding name keeps its original text');
  assert.strictEqual(collision.icon_kind, 'emoji');
  assert.strictEqual(collision.icon_value, '🍕');

  const plain = q(raw, "SELECT * FROM categories WHERE category_name = 'Mascotas'")[0];
  assert.strictEqual(plain.icon_kind, 'none');
  assert.strictEqual(plain.icon_value, null);

  const emojiOnly = q(raw, "SELECT * FROM categories WHERE category_name = '😀'")[0];
  assert.strictEqual(emojiOnly.icon_kind, 'emoji');
  assert.strictEqual(emojiOnly.icon_value, '😀');

  const selectIcons =
    'SELECT id, category_name, icon_kind, icon_value FROM categories ORDER BY id';
  const snapshot = q(raw, selectIcons);

  await migrateDb(db);
  assert.deepStrictEqual(
    q(raw, selectIcons),
    snapshot,
    'second run should not duplicate rows or rename again'
  );

  const migration = require(path.join(
    ROOT,
    'src/db/migrations/0033_category_icons.ts'
  )).default;
  await migration.up(shim(raw));
  assert.deepStrictEqual(q(raw, selectIcons), snapshot, 'migration up should be idempotent');

  raw.close();
  console.log('category icons migration: OK');
}

async function testCategoriesPartialUniqueMigration() {
  const raw = new DatabaseSync(':memory:');
  raw.exec(`
    CREATE TABLE Categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      category_name TEXT NOT NULL UNIQUE,
      icon_kind TEXT NOT NULL DEFAULT 'none',
      icon_value TEXT,
      icon_color TEXT,
      created_at INTEGER,
      updated_at INTEGER,
      deleted_at INTEGER
    );
    CREATE TABLE Migrations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      migration_name TEXT NOT NULL UNIQUE,
      applied_at INTEGER NOT NULL
    );
    INSERT INTO Migrations (migration_name, applied_at) VALUES ('0033_category_icons', 0);
    INSERT INTO Categories (id, category_name, icon_kind, icon_value, created_at, updated_at, deleted_at) VALUES
      (1, 'Custom One', 'none', NULL, 1000, 1000, NULL),
      (2, 'Custom Two', 'emoji', '🛒', 2000, 2000, 3000),
      (3, 'Custom Three', 'none', NULL, 3000, 3000, NULL),
      (5, 'Custom Four', 'none', NULL, 5000, 5000, 4000);
    PRAGMA user_version = 33;
  `);

  const db = shim(raw);
  await migrateDb(db);

  assert.strictEqual(
    q(raw, 'PRAGMA user_version')[0].user_version,
    SCHEMA_VERSION,
    'pending migrations should leave user_version at the current schema version'
  );

  const selectColumns =
    'id, category_name, icon_kind, icon_value, created_at, updated_at, deleted_at';
  assert.deepStrictEqual(
    q(raw, `SELECT ${selectColumns} FROM categories WHERE id IN (1, 2, 3, 5) ORDER BY id`).map(
      (row) => ({ ...row })
    ),
    [
      { id: 1, category_name: 'Custom One', icon_kind: 'none', icon_value: null, created_at: 1000, updated_at: 1000, deleted_at: null },
      { id: 2, category_name: 'Custom Two', icon_kind: 'emoji', icon_value: '🛒', created_at: 2000, updated_at: 2000, deleted_at: 3000 },
      { id: 3, category_name: 'Custom Three', icon_kind: 'none', icon_value: null, created_at: 3000, updated_at: 3000, deleted_at: null },
      { id: 5, category_name: 'Custom Four', icon_kind: 'none', icon_value: null, created_at: 5000, updated_at: 5000, deleted_at: 4000 },
    ],
    'existing rows, ids and columns should survive the table rebuild'
  );

  const indexes = q(raw, "PRAGMA index_list('categories')");
  assert.ok(
    !indexes.some((index) => index.origin === 'u'),
    'the inline UNIQUE autoindex should be gone'
  );
  const partial = indexes.find(
    (index) => index.name === 'idx_categories_category_name_unique'
  );
  assert.ok(partial, 'the partial unique index should exist');
  assert.strictEqual(partial.unique, 1);
  assert.strictEqual(partial.partial, 1, 'the index should be partial');
  assert.deepStrictEqual(
    q(raw, "PRAGMA index_info('idx_categories_category_name_unique')").map(
      (column) => column.name
    ),
    ['category_name']
  );

  const triggers = q(
    raw,
    "SELECT name FROM sqlite_master WHERE type = 'trigger' AND tbl_name = 'categories'"
  ).map((trigger) => trigger.name);
  assert.ok(triggers.includes('trg_categories_timestamps_insert'));
  assert.ok(triggers.includes('trg_categories_timestamps_update'));

  // A soft-deleted row must not reserve its name for INSERT...
  raw.prepare("INSERT INTO categories (category_name) VALUES ('Custom Two')").run();
  assert.strictEqual(
    q(raw, "SELECT COUNT(*) AS c FROM categories WHERE category_name = 'Custom Two' AND deleted_at IS NULL")[0].c,
    1
  );

  // ...nor for UPDATE.
  raw.prepare("UPDATE categories SET category_name = 'Custom Four' WHERE id = 3").run();
  assert.strictEqual(
    q(raw, 'SELECT category_name FROM categories WHERE id = 3')[0].category_name,
    'Custom Four'
  );

  // Active duplicates are still rejected.
  assert.throws(
    () => raw.prepare("INSERT INTO categories (category_name) VALUES ('Custom One')").run(),
    /UNIQUE constraint failed/
  );
  assert.throws(
    () => raw.prepare("UPDATE categories SET category_name = 'Custom Two' WHERE id = 1").run(),
    /UNIQUE constraint failed/
  );

  const snapshot = q(raw, 'SELECT * FROM categories ORDER BY id');
  const migration = require(path.join(
    ROOT,
    'src/db/migrations/0034_categories_partial_unique.ts'
  )).default;
  await migration.up(shim(raw));
  await migrateDb(db);
  assert.deepStrictEqual(
    q(raw, 'SELECT * FROM categories ORDER BY id'),
    snapshot,
    'running the migration again should not rebuild or duplicate rows'
  );
  assert.strictEqual(q(raw, 'PRAGMA user_version')[0].user_version, SCHEMA_VERSION);
  assert.strictEqual(
    q(raw, "PRAGMA index_list('categories')").find(
      (index) => index.name === 'idx_categories_category_name_unique'
    ).partial,
    1,
    'the index should stay partial after a second run'
  );

  raw.close();
  console.log('categories partial unique migration: OK');
}

async function testRecordSources() {
  const raw = new DatabaseSync(':memory:');
  const db = shim(raw);
  await migrateDb(db);

  const listId = await new ORM(db, 'ShoppingLists').insert(
    shoppingListInputSchema.parse({ list_name: 'Groceries' })
  );
  await new ORM(db, 'ShoppingListItems').insert(
    shoppingListItemInputSchema.parse({
      shopping_list_id: listId,
      item_name: 'Milk',
      price_cents: 350,
      is_checked: 1,
      sort_order: 0,
    })
  );
  const shoppingRecord = await new ORM(db, 'Records').insert({
    amount: 350,
    record_name: 'Shopping',
    date: Date.now(),
  });
  await new ORM(db, 'ShoppingLists').update(listId, {
    record_id: shoppingRecord,
  });
  const shoppingSources = await resolveRecordSources(db, shoppingRecord);
  assert.strictEqual(shoppingSources.length, 1);
  assert.strictEqual(shoppingSources[0].kind, 'shopping');
  assert.strictEqual(shoppingSources[0].totalCents, 350);
  assert.strictEqual(shoppingSources[0].checkedCount, 1);
  assert.strictEqual(shoppingSources[0].items.length, 1);

  const savingId = await new ORM(db, 'Savings').insert({
    saving_name: 'Trip',
    amount: 10000,
    status: 'active',
    records_mode: 'separate',
    contribution_rule: 'none',
    own_amount_cents: 10000,
    shared_amount_cents: 0,
  });
  const savingRecord = await new ORM(db, 'Records').insert({
    amount: 500,
    record_name: 'Deposit',
    date: Date.now(),
  });
  await new ORM(db, 'SavingsHistory').insert({
    savings_id: savingId,
    kind: 'deposit',
    amount_cents: 500,
    previous_amount: 9500,
    new_amount: 10000,
    change_date: Date.now(),
    period_year: 2026,
    period_month: 10,
    record_id: savingRecord,
  });
  const savingSources = await resolveRecordSources(db, savingRecord);
  assert.strictEqual(savingSources.length, 1);
  assert.strictEqual(savingSources[0].kind, 'saving');
  assert.strictEqual(savingSources[0].name, 'Trip');

  const vehicleId = await new ORM(db, 'Vehicles').insert({ name: 'Car' });
  const fuelId = await new ORM(db, 'VehicleFuelEntries').insert({
    vehicle_id: vehicleId,
    date: Date.now(),
    odometer: 1000,
    volume: 10,
    total_cost: 500,
  });
  const fuelRecord = await new ORM(db, 'Records').insert({
    amount: 500,
    record_name: 'Fuel',
    date: Date.now(),
  });
  await new ORM(db, 'VehicleExpenseLinks').insert({
    record_id: fuelRecord,
    fuel_entry_id: fuelId,
  });
  const fuelSources = await resolveRecordSources(db, fuelRecord);
  assert.strictEqual(fuelSources.length, 1);
  assert.strictEqual(fuelSources[0].kind, 'vehicle_fuel');
  assert.strictEqual(fuelSources[0].name, 'Car');
  assert.strictEqual(fuelSources[0].odometer, 1000);

  const maintenanceId = await new ORM(db, 'VehicleMaintenance').insert({
    vehicle_id: vehicleId,
    date: Date.now(),
    service_type: 'oil_change',
    title: 'Oil change',
    cost: 800,
  });
  await new ORM(db, 'VehicleMaintenanceItems').insert({
    maintenance_id: maintenanceId,
    name: 'Filter',
    cost: 200,
  });
  const maintenanceRecord = await new ORM(db, 'Records').insert({
    amount: 800,
    record_name: 'Maintenance',
    date: Date.now(),
  });
  await new ORM(db, 'VehicleExpenseLinks').insert({
    record_id: maintenanceRecord,
    maintenance_id: maintenanceId,
  });
  const maintenanceSources = await resolveRecordSources(
    db,
    maintenanceRecord
  );
  assert.strictEqual(maintenanceSources.length, 1);
  assert.strictEqual(maintenanceSources[0].kind, 'vehicle_maintenance');
  assert.strictEqual(maintenanceSources[0].title, 'Oil change');
  assert.strictEqual(maintenanceSources[0].items.length, 1);

  const financingId = await new ORM(db, 'Financings').insert({
    name: 'Loan',
    kind: 'loan',
    start_date: Date.now(),
  });
  const financingRecord = await new ORM(db, 'Records').insert({
    amount: 1000,
    record_name: 'Payment',
    date: Date.now(),
  });
  await new ORM(db, 'FinancingPayments').insert({
    financing_id: financingId,
    date: Date.now(),
    amount_cents: 1000,
    principal_cents: 900,
    interest_cents: 100,
    record_id: financingRecord,
  });
  const financingSources = await resolveRecordSources(db, financingRecord);
  assert.strictEqual(financingSources.length, 1);
  assert.strictEqual(financingSources[0].kind, 'financing');
  assert.strictEqual(financingSources[0].principalCents, 900);

  const fixedId = await new ORM(db, 'Fixed').insert({
    fixed_amount: 1000,
    fixed_name: 'Rent',
    fixed_day: 1,
  });
  const fixedRecord = await new ORM(db, 'Records').insert({
    amount: 1000,
    record_name: 'Rent',
    date: Date.now(),
    fixed_id: fixedId,
  });
  const fixedSources = await resolveRecordSources(db, fixedRecord);
  assert.strictEqual(fixedSources.length, 1);
  assert.strictEqual(fixedSources[0].kind, 'fixed');
  assert.strictEqual(fixedSources[0].name, 'Rent');

  const creditId = await new ORM(db, 'PaidCredits').insert({
    amount: 1000,
    date: Date.now(),
  });
  const creditRecord = await new ORM(db, 'Records').insert({
    amount: 1000,
    record_name: 'Card payment',
    date: Date.now(),
    paid_credit_id: creditId,
  });
  const creditSources = await resolveRecordSources(db, creditRecord);
  assert.strictEqual(creditSources.length, 1);
  assert.strictEqual(creditSources[0].kind, 'credit');
  assert.strictEqual(creditSources[0].name, 'Card payment');

  raw.close();
  console.log('record sources: OK');
}

async function testRecordImages() {
  const raw = new DatabaseSync(':memory:');
  raw.exec('PRAGMA foreign_keys = ON');
  const db = shim(raw);
  await migrateDb(db);

  const records = new ORM(db, 'Records');
  const images = new ORM(db, 'RecordImages');

  const recordId = await records.insert({
    amount: 2500,
    record_name: 'Compra de prueba',
    date: Date.now(),
  });

  const imageId = await images.insert(
    recordImageInputSchema.parse({
      record_id: recordId,
      file_name: 'rec-1000-abc123.jpg',
    })
  );
  const imageRow = q(raw, 'SELECT * FROM record_images WHERE id = ?', [imageId])[0];
  assert.strictEqual(imageRow.record_id, recordId);
  assert.strictEqual(imageRow.file_name, 'rec-1000-abc123.jpg');
  assert.ok(imageRow.created_at != null, 'record image audit timestamp');

  // Whitelist de nombres y FK explícita.
  assert.throws(() =>
    recordImageInputSchema.parse({ record_id: recordId, file_name: '../evil.jpg' })
  );
  assert.throws(() =>
    recordImageInputSchema.parse({ record_id: recordId, file_name: 'rec.heic' })
  );
  await assert.rejects(() =>
    images.insert({ record_id: 999999, file_name: 'rec-1001-def456.jpg' })
  );

  // Único parcial entre filas activas: tras el soft delete se puede reutilizar.
  await assert.rejects(() =>
    images.insert({ record_id: recordId, file_name: 'rec-1000-abc123.jpg' })
  );
  await images.delete(imageId);
  const reusedId = await images.insert({
    record_id: recordId,
    file_name: 'rec-1000-abc123.jpg',
  });
  const active = await images.where('record_id', recordId).getAll();
  assert.strictEqual(active.length, 1);
  assert.strictEqual(active[0].id, reusedId);

  // La FK en cascada limpia las imágenes si el registro se borra de verdad.
  raw.exec('PRAGMA foreign_keys = ON');
  raw.prepare('DELETE FROM records WHERE id = ?').run(recordId);
  assert.strictEqual(
    q(raw, 'SELECT COUNT(*) AS total FROM record_images WHERE record_id = ?', [recordId])[0]
      .total,
    0
  );

  raw.close();
  console.log('record images: OK');
}

(async () => {
  await testLegacyMigration();
  await testTextFallbacks();
  await testNullOldIdWithTextFallback();
  await testBudgetIdFallback();
  await testEmptyDatabase();
  await testExportImport();
  await testAuditTimestampMigration();
  await testTimestampTriggers();
  await testValidationSchemas();
  await testCreditPeriods();
  await testCreditTotalsWithPeriods();
  await testQueryPlans();
  testNoLegacyHandlerImports();
  await testBudgetStatusRemoval();
  await testCreditCardsAndFinancingsMigration();
  await testFinancingPaymentCentsMigration();
  await testRecordsSharedAmountsMigration();
  await testPeopleAndSharedParticipantsMigration();
  await testPeopleInsert();
  await testMoneyRebuildKeepsCents();
  await testSavingsGoalsAndMovements();
  await testSavingsLegacyMigrationAndMovement();
  await testSavingsInitialRepairMigration();
  await testRecordsSavingSourceMigration();
  await testSavingsRecordLink();
  await testSharedPaymentAllocations();
  await testRecordsPayerAndSettlements();
  await testSharedParticipantAmounts();
  await testGroupClosings();
  await testShoppingLists();
  await testBags();
  await testShoppingUnitNormalizationMigration();
  await testCategoryIconsMigration();
  await testCategoriesPartialUniqueMigration();
  await testRecordImages();
  await testImportWithLegacyForeignKeys();
  await testRecordSources();
  await testVehicleSettingsRecordTypeMigration();
  await testVehicleInsert();
  await testVehicleTypeMigration();
  await testVehicleTypeModelsMigration();
  await testFuelBaselineMigration();
  await testInterruptedRebuild();
  console.log('ALL TESTS PASSED');
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
