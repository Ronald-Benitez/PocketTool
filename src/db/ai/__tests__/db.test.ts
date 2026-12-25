import { createAiEnvelope } from '@/src/domain/ai/contract';
import { refFor } from '@/src/domain/ai/refs';
import { createDefaultEnabled } from '@/src/features/normalize';
import { APP_SCHEMA } from '@/src/db/schema/tables';
import { createTableSql } from '@/src/db/schema/sql';
import { ORM } from '@/src/orm';

import { collectAiData } from '../export';
import { applyAiImport, previewAiImport } from '../import';

jest.mock('expo-sqlite', () => ({
  useSQLiteContext: () => {
    throw new Error('useSQLiteContext is not used in these tests');
  },
}));

jest.mock('expo-constants', () => ({
  __esModule: true,
  default: { expoConfig: { version: '4.0.7' } },
}));

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

type RawStatement = {
  run(...params: unknown[]): { lastInsertRowid: number | bigint; changes: number | bigint };
  all(...params: unknown[]): unknown[];
  get(...params: unknown[]): unknown;
};

type RawDatabase = {
  exec(sql: string): void;
  prepare(sql: string): RawStatement;
};

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { DatabaseSync } = require('node:sqlite') as {
  DatabaseSync: new (path: string) => RawDatabase;
};

type FailFn = (sql: string, call: number) => boolean;

type Shim = {
  execAsync: (sql: string) => Promise<void>;
  runAsync: (
    sql: string,
    ...params: unknown[]
  ) => Promise<{ lastInsertRowId: number; changes: number }>;
  getAllAsync: (sql: string, params?: unknown) => Promise<unknown[]>;
  getFirstAsync: (sql: string, params?: unknown) => Promise<unknown>;
  withTransactionAsync: (fn: () => Promise<void>) => Promise<void>;
  withExclusiveTransactionAsync: (
    fn: (txn: Shim) => Promise<void>
  ) => Promise<void>;
};

const normalizeParams = (params: unknown[]): unknown[] => {
  const values =
    params.length === 1 && Array.isArray(params[0]) ? params[0] : params;
  return values.map((value) =>
    typeof value === 'boolean' ? (value ? 1 : 0) : value
  );
};

const createShim = (raw: RawDatabase, fail?: FailFn): Shim => {
  let calls = 0;
  const db: Shim = {
    execAsync: async (sql: string) => raw.exec(sql),
    runAsync: async (sql: string, ...params: unknown[]) => {
      calls += 1;
      if (fail?.(sql, calls)) throw new Error('FORCED_IMPORT_FAILURE');
      const statement = raw.prepare(sql);
      const info = statement.run(...normalizeParams(params));
      return {
        lastInsertRowId: Number(info.lastInsertRowid),
        changes: Number(info.changes),
      };
    },
    getAllAsync: async (sql: string, params: unknown = []) =>
      raw.prepare(sql).all(...normalizeParams([params])),
    getFirstAsync: async (sql: string, params: unknown = []) =>
      raw.prepare(sql).get(...normalizeParams([params])) ?? null,
    withTransactionAsync: async (fn: () => Promise<void>) => {
      raw.exec('BEGIN');
      try {
        await fn();
        raw.exec('COMMIT');
      } catch (error) {
        raw.exec('ROLLBACK');
        throw error;
      }
    },
    withExclusiveTransactionAsync: async (
      fn: (txn: Shim) => Promise<void>
    ) => {
      raw.exec('BEGIN EXCLUSIVE');
      try {
        await fn(db);
        raw.exec('COMMIT');
      } catch (error) {
        raw.exec('ROLLBACK');
        throw error;
      }
    },
  };
  return db;
};

const createDatabase = (fail?: FailFn) => {
  const raw = new DatabaseSync(':memory:');
  raw.exec('PRAGMA foreign_keys = OFF;');
  for (const table of Object.values(APP_SCHEMA)) {
    raw.exec(createTableSql(table));
  }
  return { raw, db: createShim(raw, fail) };
};

const q = (raw: RawDatabase, sql: string, params: unknown[] = []) =>
  raw.prepare(sql).all(...params) as Record<string, unknown>[];

const envelope = (
  data: Record<string, unknown[]>,
  blocks: Parameters<typeof createAiEnvelope>[0]['blocks']
) =>
  createAiEnvelope({
    blocks,
    data: data as never,
    appVersion: '4.0.7',
    promptToken: 'ai1-test',
    now: Date.UTC(2026, 11, 5, 12, 0, 0, 0),
  });

const insertGroup = async (
  db: Shim,
  name: string,
  month = 11,
  year = 2026
) => {
  const orm = new ORM(db as never, 'Groups');
  const start = new Date(year, month, 1).getTime();
  const end = new Date(year, month + 1, 0, 23, 59, 59, 999).getTime();
  return orm.insert({
    group_name: name,
    goal: 100_000,
    year,
    month,
    period_start: start,
    period_end: end,
    period_mode: 'calendar_month',
  } as never);
};

describe('ai export integration', () => {
  it('keeps the prompt token stable when exporting one group', async () => {
    const { db } = createDatabase();
    await insertGroup(db, 'Diciembre 2026', 11);
    await insertGroup(db, 'Enero 2027', 0);
    await new ORM(db as never, 'Categories').insert({
      category_name: 'Comida',
    } as never);
    await new ORM(db as never, 'People').insert({ name: 'Ana' } as never);

    const all = await collectAiData(db as never, {}, {
      appVersion: '4.0.7',
      locale: 'es',
      now: 1,
    });
    const one = await collectAiData(
      db as never,
      { groups: ['Groups:1'] },
      { appVersion: '4.0.7', locale: 'es', now: 1 }
    );

    expect(one.envelope.promptToken).toBe(all.envelope.promptToken);
    expect(all.envelope.context.groups).toHaveLength(2);
    expect(one.envelope.context.groups).toHaveLength(1);
    expect(one.envelope.context.groups[0].name).toBe('Diciembre 2026');
    expect(one.envelope.scope.groups).toEqual([refFor('Groups', 1)]);
  });

  it('orders context groups by year and month without mixing years', async () => {
    const { db } = createDatabase();
    await insertGroup(db, 'Noviembre 2026', 10, 2026);
    await insertGroup(db, 'Diciembre 2026', 11, 2026);
    await insertGroup(db, 'Enero 2027', 0, 2027);

    const result = await collectAiData(
      db as never,
      { blocks: ['groups'] },
      { appVersion: '4.0.7', locale: 'es', now: 1 }
    );

    expect(
      result.envelope.context.groups.map(
        (group) => `${group.year}-${group.month}`
      )
    ).toEqual(['2027-1', '2026-12', '2026-11']);
  });

  it('filters selected entities and exposes their relationships in context', async () => {
    const { db } = createDatabase();
    await insertGroup(db, 'Noviembre 2026', 10);
    await insertGroup(db, 'Diciembre 2026', 11);
    await insertGroup(db, 'Enero 2027', 0);

    const savings = new ORM(db as never, 'Savings');
    const savingOne = await savings.insert({
      saving_name: 'Viaje',
      amount: 0,
    } as never);
    const savingTwo = await savings.insert({
      saving_name: 'Casa',
      amount: 0,
    } as never);
    await new ORM(db as never, 'SavingsHistory').insert({
      savings_id: savingOne,
      kind: 'deposit',
      amount_cents: 1000,
      previous_amount: 0,
      new_amount: 1000,
      change_date: Date.UTC(2026, 11, 5),
    } as never);
    await new ORM(db as never, 'SavingsHistory').insert({
      savings_id: savingTwo,
      kind: 'deposit',
      amount_cents: 2000,
      previous_amount: 0,
      new_amount: 2000,
      change_date: Date.UTC(2026, 11, 5),
    } as never);

    const people = new ORM(db as never, 'People');
    const ana = await people.insert({ name: 'Ana' } as never);
    await people.insert({ name: 'Luis' } as never);

    const lists = new ORM(db as never, 'ShoppingLists');
    const listOne = await lists.insert({ list_name: 'Supermercado' } as never);
    await lists.insert({ list_name: 'Farmacia' } as never);
    await new ORM(db as never, 'ShoppingListItems').insert({
      shopping_list_id: listOne,
      item_name: 'Leche',
    } as never);

    const bags = new ORM(db as never, 'Bags');
    const bagOne = await bags.insert({ bag_name: 'Diciembre' } as never);
    await bags.insert({ bag_name: 'Viaje' } as never);
    await new ORM(db as never, 'BagItems').insert({
      bag_id: bagOne,
      item_name: 'Cena',
      amount_cents: 1000,
      direction: 'add',
    } as never);

    const result = await collectAiData(
      db as never,
      {
        savings: [refFor('Savings', savingOne)],
        people: [refFor('People', ana)],
        shoppingLists: [refFor('ShoppingLists', listOne)],
        bags: [refFor('Bags', bagOne)],
      },
      { appVersion: '4.0.7', locale: 'es', now: 1 }
    );

    expect(result.envelope.context.groups.map((group) => group.month)).toEqual([
      12, 11, 1,
    ]);
    expect(result.envelope.data.savings).toHaveLength(1);
    expect(result.envelope.data.savingsHistory).toHaveLength(1);
    expect(result.envelope.data.people).toHaveLength(1);
    expect(result.envelope.data.shoppingLists).toHaveLength(1);
    expect(result.envelope.data.shoppingListItems).toHaveLength(1);
    expect(result.envelope.data.bags).toHaveLength(1);
    expect(result.envelope.data.bagItems).toHaveLength(1);
    expect(result.envelope.context.savings?.[0]?.name).toBe('Viaje');
    expect(result.envelope.context.people?.[0]?.name).toBe('Ana');
    expect(result.envelope.context.shoppingLists?.[0]?.name).toBe(
      'Supermercado'
    );
    expect(result.envelope.context.bags?.[0]?.name).toBe('Diciembre');
  });
});

describe('ai external assistant scenarios', () => {
  const enabled = () => createDefaultEnabled('complete');

  const insertCategory = async (db: Shim, name: string) =>
    new ORM(db as never, 'Categories').insert({ category_name: name } as never);
  const insertRecordType = async (db: Shim, name: string, effect: string) =>
    new ORM(db as never, 'RecordTypes').insert({
      type_name: name,
      effect,
      record_color: '#000000',
    } as never);

  it('imports a budget inferred from actual records', async () => {
    const { db, raw } = createDatabase();
    const groupId = await insertGroup(db, 'Noviembre 2026', 10);
    const categoryId = await insertCategory(db, 'Comida');
    const typeId = await insertRecordType(db, 'Gasto', '-');
    const records = new ORM(db as never, 'Records');
    for (const [name, amount] of [
      ['Supermercado', 120_000],
      ['Restaurante', 45_000],
      ['Café', 12_500],
    ] as const) {
      await records.insert({
        amount,
        record_name: name,
        date: new Date(2026, 10, 5).getTime(),
        record_type_id: typeId,
        group_id: groupId,
        category_id: categoryId,
        paid_scope: 'full',
      } as never);
    }

    const aiBudget = envelope(
      {
        budgetPlans: [
          {
            ref: 'BudgetPlans:ai',
            groupRef: refFor('Groups', groupId),
            planName: 'Presupuesto IA',
            alertThresholdPercent: 80,
          },
        ],
        budgetLines: [
          {
            ref: 'BudgetLines:ai',
            budgetPlanRef: 'BudgetPlans:ai',
            categoryName: 'Comida',
            recordTypeName: 'Gasto',
            scope: 'category',
            plannedAmount: '1300.00',
            priority: 2,
            notes: 'Basado en $1,775.00 de registros reales.',
          },
        ],
      },
      ['budgets']
    );

    const preview = await previewAiImport(db as never, aiBudget, {
      enabled: enabled(),
    });
    expect(preview.canApply).toBe(true);
    await applyAiImport(db as never, aiBudget, { enabled: enabled() });

    const lines = q(raw, 'SELECT planned_amount FROM budget_lines');
    expect(lines).toHaveLength(1);
    expect(lines[0].planned_amount).toBe(130_000);
  });

  it('converts a flat budgets list produced by an external AI', async () => {
    const { db, raw } = createDatabase();
    const groupId = await insertGroup(db, 'November 2026', 10);
    await insertCategory(db, '🏠 Rent');
    await insertCategory(db, '⛽ Gas');
    await insertRecordType(db, 'Debit expense', '-');

    const flatBudget = createAiEnvelope({
      blocks: ['budgets'],
      data: {
        budgets: [
          {
            ref: 'Budgets:1',
            groupRef: refFor('Groups', groupId),
            category: '🏠 Rent',
            limitAmount: '150.00',
          },
          {
            ref: 'Budgets:2',
            groupRef: refFor('Groups', groupId),
            category: '⛽ Gas',
            limitAmount: '135.00',
          },
        ],
      } as never,
      appVersion: '4.0.7',
      promptToken: 'ai1-test',
      now: Date.UTC(2026, 11, 5, 12, 0, 0, 0),
      context: {
        groups: [
          {
            ref: refFor('Groups', groupId),
            name: 'November 2026',
            year: 2026,
            month: 11,
            periodStart: '2026-11-01',
            periodEnd: '2026-11-30',
          },
        ],
        catalogs: {
          recordTypes: [{ name: 'Debit expense', effect: '-' }],
          categories: ['🏠 Rent', '⛽ Gas'],
          paymentMethods: [],
          paymentTypes: [],
        },
        people: [],
        fixeds: [],
      },
    });

    const preview = await previewAiImport(db as never, flatBudget, {
      enabled: enabled(),
    });
    expect(preview.canApply).toBe(true);
    expect(
      preview.issues.some(
        (issue) =>
          issue.code === 'AI_FORMAT_NORMALIZED' &&
          issue.severity === 'warning'
      )
    ).toBe(true);

    await applyAiImport(db as never, flatBudget, { enabled: enabled() });

    expect(q(raw, 'SELECT group_id FROM budget_plans')).toEqual([
      { group_id: groupId },
    ]);
    expect(
      q(raw, 'SELECT planned_amount FROM budget_lines ORDER BY id')
    ).toEqual([
      { planned_amount: 15_000 },
      { planned_amount: 13_500 },
    ]);
  });

  it('imports the exact flat budget reported from an external chat', async () => {
    const { db, raw } = createDatabase();
    const groupId = await insertGroup(db, 'November 🌧', 10);
    const groupRef = refFor('Groups', groupId);
    const categories = [
      '🏠 Rent',
      '⛽ Gas',
      '🛒 Super ',
      '🍕 Food',
      '🎁 Present',
      '🚗 Car',
      '🎭 Bills',
      '🛜 Internet ',
      '💻 Software tools',
      '🙂‍↔️ Dates',
      '🐷 Savings',
      'Market 🌽',
    ];
    for (const category of categories) {
      await insertCategory(db, category);
    }
    for (const [name, effect] of [
      ['Card payment', '='],
      ['Credit expense', '-'],
      ['Debit expense', '-'],
      ['Income', '+'],
      ['Return', '+'],
      ['Transfer', '='],
    ] as const) {
      await insertRecordType(db, name, effect);
    }

    const budgetRows = [
      ['Budgets:1', '🏠 Rent', '150.00'],
      ['Budgets:2', '⛽ Gas', '135.00'],
      ['Budgets:3', '🛒 Super ', '100.00'],
      ['Budgets:4', '🍕 Food', '75.00'],
      ['Budgets:5', '🎁 Present', '120.00'],
      ['Budgets:6', '🚗 Car', '45.00'],
      ['Budgets:7', '🎭 Bills', '15.00'],
      ['Budgets:8', '🛜 Internet ', '14.00'],
      ['Budgets:9', '💻 Software tools', '10.00'],
      ['Budgets:10', '🙂‍↔️ Dates', '30.00'],
      ['Budgets:11', '🐷 Savings', '20.00'],
      ['Budgets:12', 'Market 🌽', '10.00'],
    ] as const;

    const exact = createAiEnvelope({
      blocks: ['budgets'],
      data: {
        budgets: budgetRows.map(([ref, category, limitAmount]) => ({
          ref,
          groupRef,
          category,
          limitAmount,
        })),
      } as never,
      appVersion: '4.0.7',
      promptToken: 'ai1-580e2faf',
      now: Date.UTC(2026, 11, 5, 16, 45, 0, 0),
      scope: { groups: [groupRef] },
      context: {
        groups: [
          {
            ref: groupRef,
            name: 'November 🌧',
            year: 2026,
            month: 11,
            periodStart: '2026-11-01',
            periodEnd: '2026-11-30',
          },
        ],
        catalogs: {
          recordTypes: [
            { name: 'Card payment', effect: '=' },
            { name: 'Credit expense', effect: '-' },
            { name: 'Debit expense', effect: '-' },
            { name: 'Income', effect: '+' },
            { name: 'Return', effect: '+' },
            { name: 'Transfer', effect: '=' },
          ],
          categories,
          paymentMethods: [],
          paymentTypes: ['Credit', 'Debit'],
        },
        people: [],
        fixeds: [
          {
            ref: 'Fixed:2',
            name: '🏠Rent',
            amount: '150.00',
            recordType: 'Debit expense',
            category: '🏠 Rent',
            paymentMethod: '💸 Cash',
            day: 1,
          },
          {
            ref: 'Fixed:1',
            name: '🤑Salary',
            amount: '729.00',
            recordType: 'Income',
            category: '🤑 Salary',
            paymentMethod: 'Base',
            day: 18,
          },
          {
            ref: 'Fixed:3',
            name: '🛜Internet ',
            amount: '13.98',
            recordType: 'Credit expense',
            category: '🛜 Internet ',
            paymentMethod: '☝️ One',
            day: 22,
          },
        ],
      },
    });

    const preview = await previewAiImport(db as never, exact, {
      enabled: enabled(),
    });
    expect(preview.canApply).toBe(true);
    expect(
      preview.issues.some(
        (issue) =>
          issue.code === 'AI_FORMAT_NORMALIZED' &&
          issue.severity === 'warning'
      )
    ).toBe(true);

    await applyAiImport(db as never, exact, { enabled: enabled() });

    expect(q(raw, 'SELECT group_id FROM budget_plans')).toEqual([
      { group_id: groupId },
    ]);
    expect(
      q(raw, 'SELECT COUNT(*) AS c FROM budget_lines')[0].c
    ).toBe(12);
    expect(
      q(raw, 'SELECT SUM(planned_amount) AS total FROM budget_lines')[0].total
    ).toBe(72_400);
  });

  it('imports a shopping list created from an invoice', async () => {
    const { db, raw } = createDatabase();
    const aiShopping = envelope(
      {
        shoppingLists: [
          {
            ref: 'ShoppingLists:ai',
            listName: 'Factura Supermercado',
            status: 'open',
          },
        ],
        shoppingListItems: [
          {
            ref: 'ShoppingListItems:ai1',
            shoppingListRef: 'ShoppingLists:ai',
            itemName: 'Leche',
            priceCents: '2.50',
            quantity: 1,
            unit: 'unit',
            isChecked: false,
            sortOrder: 0,
          },
          {
            ref: 'ShoppingListItems:ai2',
            shoppingListRef: 'ShoppingLists:ai',
            itemName: 'Pan',
            priceCents: '1.80',
            quantity: 2,
            unit: 'unit',
            isChecked: false,
            sortOrder: 1,
          },
        ],
      },
      ['shopping']
    );

    const preview = await previewAiImport(db as never, aiShopping, {
      enabled: enabled(),
    });
    expect(preview.canApply).toBe(true);
    await applyAiImport(db as never, aiShopping, { enabled: enabled() });

    expect(q(raw, 'SELECT list_name, status FROM shopping_lists')).toEqual([
      { list_name: 'Factura Supermercado', status: 'open' },
    ]);
    expect(q(raw, 'SELECT item_name FROM shopping_list_items ORDER BY sort_order')).toEqual([
      { item_name: 'Leche' },
      { item_name: 'Pan' },
    ]);
  });

  it('imports a savings plan from the assistant', async () => {
    const { db, raw } = createDatabase();
    const aiSavings = envelope(
      {
        savings: [
          {
            ref: 'Savings:ai',
            savingName: 'Viaje',
            amount: '0.00',
            status: 'active',
          },
        ],
      },
      ['savings']
    );

    const preview = await previewAiImport(db as never, aiSavings, {
      enabled: enabled(),
    });
    expect(preview.canApply).toBe(true);
    await applyAiImport(db as never, aiSavings, { enabled: enabled() });

    expect(q(raw, 'SELECT saving_name, amount FROM savings')).toEqual([
      { saving_name: 'Viaje', amount: 0 },
    ]);
  });
});

describe('ai import planning', () => {
  it('creates catalogs, groups, people, fixeds and bags', async () => {
    const { db, raw } = createDatabase();
    const env = envelope(
      {
        paymentTypes: [
          { ref: 'pt1', paymentTypeName: 'Efectivo' },
        ],
        paymentMethods: [
          {
            ref: 'pm1',
            methodName: 'Efectivo',
            paymentTypeRef: 'pt1',
          },
        ],
        categories: [{ ref: 'cat1', categoryName: 'Comida' }],
        recordTypes: [
          { ref: 'rt1', typeName: 'Gasto', effect: '-' },
        ],
        groups: [
          {
            ref: 'g1',
            groupName: 'Diciembre 2026',
            goal: '1000.00',
            year: 2026,
            month: 12,
          },
        ],
        people: [{ ref: 'p1', name: 'Ana' }],
        fixed: [
          {
            ref: 'f1',
            fixedName: 'Alquiler',
            fixedAmount: '500.00',
            fixedDay: 5,
            recordTypeRef: 'rt1',
            categoryRef: 'cat1',
            paymentMethodRef: 'pm1',
          },
        ],
        bags: [{ ref: 'b1', bagName: 'Efectivo' }],
        bagItems: [
          { bagRef: 'b1', itemName: 'Sueldo', amountCents: '100.00' },
        ],
      },
      ['catalogs', 'groups', 'people', 'fixeds', 'bags']
    );

    const preview = await previewAiImport(db as never, env);
    expect(preview.canApply).toBe(true);
    expect(preview.counts.byCollection.categories).toBe(1);
    expect(preview.counts.byCollection.bagItems).toBe(1);

    await applyAiImport(db as never, env);

    expect(q(raw, 'SELECT COUNT(*) AS c FROM payment_types')[0].c).toBe(1);
    expect(q(raw, 'SELECT COUNT(*) AS c FROM payment_methods')[0].c).toBe(1);
    expect(q(raw, 'SELECT COUNT(*) AS c FROM categories')[0].c).toBe(1);
    expect(q(raw, 'SELECT COUNT(*) AS c FROM groups')[0].c).toBe(1);
    expect(
      q(raw, 'SELECT month FROM groups')[0].month
    ).toBe(11);
    const fixed = q(raw, 'SELECT * FROM fixed_records')[0];
    expect(fixed.fixed_amount).toBe(50_000);
    expect(fixed.category_id).toBe(
      q(raw, 'SELECT id FROM categories')[0].id
    );
    expect(q(raw, 'SELECT COUNT(*) AS c FROM bags')[0].c).toBe(1);
    expect(q(raw, 'SELECT COUNT(*) AS c FROM bag_items')[0].c).toBe(1);
  });

  it('reuses existing entities by normalized name', async () => {
    const { db } = createDatabase();
    await new ORM(db as never, 'Categories').insert({
      category_name: 'Comida',
    } as never);

    const preview = await previewAiImport(
      db as never,
      envelope(
        { categories: [{ ref: 'c1', categoryName: '  comida ' }] },
        ['catalogs']
      )
    );

    expect(preview.canApply).toBe(true);
    expect(preview.counts.reuse.categories).toBe(1);
    expect(preview.entities.reuse[0]).toMatchObject({
      collection: 'categories',
      label: 'comida',
    });
  });

  it('reports duplicate refs, missing refs and disabled features', async () => {
    const { db } = createDatabase();
    const duplicate = await previewAiImport(
      db as never,
      envelope(
        {
          categories: [
            { ref: 'x', categoryName: 'Comida' },
            { ref: 'x', categoryName: 'Transporte' },
          ],
        },
        ['catalogs']
      )
    );
    expect(duplicate.canApply).toBe(false);
    expect(duplicate.issues.map((issue) => issue.code)).toContain(
      'AI_REF_DUPLICATE'
    );

    const missing = await previewAiImport(
      db as never,
      envelope(
        {
          fixed: [
            {
              ref: 'f1',
              fixedName: 'Alquiler',
              fixedAmount: '100.00',
              fixedDay: 5,
              categoryRef: 'missing',
            },
          ],
        },
        ['fixeds']
      )
    );
    expect(missing.canApply).toBe(false);
    expect(missing.issues.map((issue) => issue.code)).toContain(
      'AI_REF_MISSING'
    );

    const disabled = await previewAiImport(
      db as never,
      envelope({}, ['budgets']),
      {
        enabled: { ...createDefaultEnabled('complete'), budget: false },
      }
    );
    expect(disabled.canApply).toBe(false);
    expect(
      disabled.issues.some((issue) =>
        issue.message.includes('Activa la sección')
      )
    ).toBe(true);

    const noCreate = await previewAiImport(
      db as never,
      envelope(
        { categories: [{ categoryName: 'Nueva' }] },
        ['catalogs']
      ),
      { createCatalogs: false }
    );
    expect(noCreate.canApply).toBe(false);
    expect(noCreate.issues.map((issue) => issue.code)).toContain(
      'AI_REF_MISSING'
    );
  });

  it('merges budget lines without deleting missing ones', async () => {
    const { db, raw } = createDatabase();
    await applyAiImport(
      db as never,
      envelope(
        {
          categories: [
            { categoryName: 'Comida' },
            { categoryName: 'Transporte' },
          ],
          recordTypes: [{ typeName: 'Gasto', effect: '-' }],
          groups: [
            {
              groupName: 'Diciembre 2026',
              goal: '1000.00',
              year: 2026,
              month: 12,
            },
          ],
        },
        ['catalogs', 'groups']
      )
    );

    const first = envelope(
      {
        budgetPlans: [
          { ref: 'bp1', groupName: 'Diciembre 2026', planName: 'Diciembre' },
        ],
        budgetLines: [
          {
            ref: 'bl1',
            budgetPlanRef: 'bp1',
            categoryName: 'Comida',
            recordTypeName: 'Gasto',
            plannedAmount: '300.00',
            priority: 2,
          },
        ],
      },
      ['budgets']
    );
    await applyAiImport(db as never, first);

    const second = envelope(
      {
        budgetPlans: [
          { ref: 'bp1', groupName: 'Diciembre 2026', planName: 'Diciembre' },
        ],
        budgetLines: [
          {
            ref: 'bl2',
            budgetPlanRef: 'bp1',
            categoryName: 'Transporte',
            recordTypeName: 'Gasto',
            plannedAmount: '200.00',
            priority: 2,
          },
        ],
      },
      ['budgets']
    );
    await applyAiImport(db as never, second);

    const third = envelope(
      {
        budgetPlans: [
          { ref: 'bp1', groupName: 'Diciembre 2026', planName: 'Diciembre' },
        ],
        budgetLines: [
          {
            ref: 'bl3',
            budgetPlanRef: 'bp1',
            categoryName: 'Comida',
            recordTypeName: 'Gasto',
            plannedAmount: '450.00',
            priority: 3,
          },
        ],
      },
      ['budgets']
    );
    const thirdPreview = await previewAiImport(db as never, third);
    expect(thirdPreview.counts.reuse.budgetLines).toBe(1);
    await applyAiImport(db as never, third);

    expect(q(raw, 'SELECT COUNT(*) AS c FROM budget_plans')[0].c).toBe(1);
    const lines = q(
      raw,
      `SELECT * FROM budget_lines ORDER BY planned_amount`
    );
    expect(lines).toHaveLength(2);
    expect(lines[0].planned_amount).toBe(20_000);
    expect(lines[1].planned_amount).toBe(45_000);
    expect(lines[1].priority).toBe(3);
  });

  it('creates a new open shopping list and its nested items', async () => {
    const { db, raw } = createDatabase();
    const env = envelope(
      {
        shoppingLists: [
          {
            ref: 'sl1',
            listName: 'Súper',
            status: 'closed',
            recordRef: 'Records:99',
            items: [
              { itemName: 'Leche', priceCents: '2.50', quantity: 2 },
            ],
          },
        ],
      },
      ['shopping']
    );

    await applyAiImport(db as never, env);

    const list = q(raw, 'SELECT * FROM shopping_lists')[0];
    expect(list.status).toBe('open');
    expect(list.record_id).toBeNull();
    const items = q(raw, 'SELECT * FROM shopping_list_items');
    expect(items).toHaveLength(1);
    expect(items[0].item_name).toBe('Leche');
    expect(items[0].price_cents).toBe(250);
  });

  it('imports financings, savings, vehicle reminders and a draft closing', async () => {
    const { db, raw } = createDatabase();
    const env = envelope(
      {
        groups: [
          {
            ref: 'g1',
            groupName: 'Diciembre 2026',
            goal: '1000.00',
            year: 2026,
            month: 12,
          },
        ],
        financings: [
          {
            ref: 'fin1',
            name: 'Préstamo',
            kind: 'bank_loan',
            principalCents: '1000.00',
            financedCents: '1000.00',
            annualRateBps: 0,
            termMonths: 12,
            startDate: '2026-12-01',
          },
        ],
        savings: [
          {
            ref: 'sav1',
            savingName: 'Fondo',
            amount: '100.00',
            targetAmountCents: '1000.00',
          },
        ],
        vehicles: [
          { ref: 'v1', name: 'Carro', plate: 'ABC123' },
        ],
        vehicleReminders: [
          {
            vehicleRef: 'v1',
            serviceType: 'oil_change',
            title: 'Aceite',
            intervalMonths: 6,
          },
        ],
        groupClosings: [
          {
            ref: 'c1',
            groupRef: 'g1',
            closeName: 'Cierre diciembre',
            closeDate: '2026-12-31',
            periodStart: '2026-12-01',
            periodEnd: '2026-12-31',
          },
        ],
        groupClosingLines: [
          {
            closingRef: 'c1',
            section: 'available',
            kind: 'manual',
            label: 'Ajuste',
            operation: 'add',
            amountCents: '100.00',
          },
        ],
      },
      ['groups', 'financings', 'savings', 'vehicle', 'closings']
    );

    const preview = await previewAiImport(db as never, env);
    expect(preview.canApply).toBe(true);
    await applyAiImport(db as never, env);

    expect(q(raw, 'SELECT COUNT(*) AS c FROM financings')[0].c).toBe(1);
    expect(q(raw, 'SELECT COUNT(*) AS c FROM savings')[0].c).toBe(1);
    expect(q(raw, 'SELECT COUNT(*) AS c FROM vehicles')[0].c).toBe(1);
    expect(q(raw, 'SELECT COUNT(*) AS c FROM vehicle_reminders')[0].c).toBe(1);
    const closing = q(raw, 'SELECT * FROM group_closings')[0];
    expect(closing.status).toBe('draft');
    expect(closing.total_available_cents).toBe(10_000);
    expect(q(raw, 'SELECT COUNT(*) AS c FROM group_closing_lines')[0].c).toBe(1);
  });

  it('rejects final closings and closings for a group with a final one', async () => {
    const { db, raw } = createDatabase();
    const groupId = await insertGroup(db, 'Diciembre 2026');
    await new ORM(db as never, 'GroupClosings').insert({
      group_id: groupId,
      close_name: 'Cierre final',
      close_date: Date.now(),
      period_start: Date.now(),
      period_end: Date.now(),
      editable_until: Date.now() + 1000,
      status: 'final',
    } as never);

    const finalInput = await previewAiImport(
      db as never,
      envelope(
        {
          groupClosings: [
            {
              groupRef: refFor('Groups', groupId),
              closeName: 'Nuevo cierre',
              closeDate: '2026-12-31',
              periodStart: '2026-12-01',
              periodEnd: '2026-12-31',
              status: 'final',
            },
          ],
        },
        ['closings']
      )
    );
    expect(finalInput.canApply).toBe(false);

    const draftForFinalGroup = await previewAiImport(
      db as never,
      envelope(
        {
          groupClosings: [
            {
              groupRef: refFor('Groups', groupId),
              closeName: 'Nuevo cierre',
              closeDate: '2026-12-31',
              periodStart: '2026-12-01',
              periodEnd: '2026-12-31',
            },
          ],
        },
        ['closings']
      )
    );
    expect(draftForFinalGroup.canApply).toBe(false);
    expect(
      draftForFinalGroup.issues.some((issue) =>
        issue.message.includes('cierre final')
      )
    ).toBe(true);

    const lineForFinal = await previewAiImport(
      db as never,
      envelope(
        {
          groupClosingLines: [
            {
              closeName: 'Cierre final',
              section: 'available',
              kind: 'manual',
              label: 'Ajuste',
              amountCents: '1.00',
            },
          ],
        },
        ['closings']
      )
    );
    expect(lineForFinal.canApply).toBe(false);
    expect(
      lineForFinal.issues.some((issue) =>
        issue.message.includes('cierres finales')
      )
    ).toBe(true);
    expect(q(raw, 'SELECT COUNT(*) AS c FROM group_closings')[0].c).toBe(1);
  });

  it('imports records with paid credits and all refs', async () => {
    const { db, raw } = createDatabase();
    const env = envelope(
      {
        paymentTypes: [{ ref: 'pt1', paymentTypeName: 'Efectivo' }],
        paymentMethods: [
          { ref: 'pm1', methodName: 'Efectivo', paymentTypeRef: 'pt1' },
        ],
        categories: [{ ref: 'cat1', categoryName: 'Comida' }],
        recordTypes: [{ ref: 'rt1', typeName: 'Gasto', effect: '-' }],
        groups: [
          {
            ref: 'g1',
            groupName: 'Diciembre 2026',
            goal: '1000.00',
            year: 2026,
            month: 12,
          },
        ],
        people: [{ ref: 'p1', name: 'Ana' }],
        paidCredits: [
          {
            ref: 'pc1',
            amount: '100.00',
            date: '2026-12-01',
            groupRef: 'g1',
            paymentMethodRef: 'pm1',
          },
        ],
        records: [
          {
            ref: 'r1',
            amount: '125.00',
            ownAmountCents: '100.00',
            sharedAmountCents: '25.00',
            recordName: 'Compra',
            date: '2026-12-05',
            recordTypeRef: 'rt1',
            groupRef: 'g1',
            categoryRef: 'cat1',
            paymentMethodRef: 'pm1',
            paidCreditRef: 'pc1',
            paidByPersonRef: 'p1',
            paidScope: 'full',
          },
        ],
      },
      ['catalogs', 'groups', 'people', 'records']
    );

    expect((await previewAiImport(db as never, env)).canApply).toBe(true);
    await applyAiImport(db as never, env);

    const record = q(raw, 'SELECT * FROM records')[0];
    expect(record.amount).toBe(12_500);
    expect(record.own_amount_cents).toBe(10_000);
    expect(record.shared_amount_cents).toBe(2_500);
    expect(record.record_name).toBe('Compra');
    expect(record.paid_credit_id).toBe(
      q(raw, 'SELECT id FROM paid_credits')[0].id
    );
    expect(record.paid_by_person_id).toBe(
      q(raw, 'SELECT id FROM people')[0].id
    );
    expect(record.paid_scope).toBe('full');
  });

  it('imports savings history and recalculates totals', async () => {
    const { db, raw } = createDatabase();
    const env = envelope(
      {
        savings: [{ ref: 's1', savingName: 'Fondo', amount: '0.00' }],
        records: [
          {
            ref: 'r1',
            amount: '50.00',
            recordName: 'Aporte',
            date: '2026-12-05',
          },
        ],
        savingsHistory: [
          {
            ref: 'sh1',
            savingRef: 's1',
            kind: 'deposit',
            amountCents: '50.00',
            changeDate: '2026-12-05',
            recordRef: 'r1',
          },
          {
            ref: 'sh2',
            savingRef: 's1',
            kind: 'deposit',
            amountCents: '25.00',
            changeDate: '2026-12-06',
          },
        ],
      },
      ['savings', 'records']
    );

    const preview = await previewAiImport(db as never, env);
    expect(preview.canApply).toBe(true);
    expect(
      preview.issues.some(
        (issue) =>
          issue.code === 'AI_LINK_SKIPPED' && issue.severity === 'warning'
      )
    ).toBe(true);
    expect(
      preview.issues.some((issue) => issue.message.includes('Sin registro'))
    ).toBe(true);
    await applyAiImport(db as never, env);

    expect(q(raw, 'SELECT amount FROM savings')[0].amount).toBe(7_500);
    const history = q(
      raw,
      'SELECT * FROM savings_history ORDER BY id'
    );
    expect(history).toHaveLength(2);
    expect(history[0].record_id).toBe(
      q(raw, 'SELECT id FROM records')[0].id
    );
    expect(history[1].record_id).toBeNull();
  });

  it('imports financing payments with and without a record', async () => {
    const { db, raw } = createDatabase();
    const env = envelope(
      {
        financings: [
          {
            ref: 'fin1',
            name: 'Préstamo',
            kind: 'bank_loan',
            principalCents: '1000.00',
            financedCents: '1000.00',
            annualRateBps: 0,
            termMonths: 12,
            startDate: '2026-12-01',
          },
        ],
        records: [
          {
            ref: 'r1',
            amount: '100.00',
            recordName: 'Pago',
            date: '2026-12-05',
          },
        ],
        financingPayments: [
          {
            ref: 'fp1',
            financingRef: 'fin1',
            date: '2026-12-05',
            amountCents: '100.00',
            recordRef: 'r1',
          },
          {
            ref: 'fp2',
            financingRef: 'fin1',
            date: '2026-12-06',
            amountCents: '100.00',
          },
        ],
      },
      ['financings', 'records']
    );

    const preview = await previewAiImport(db as never, env);
    expect(preview.canApply).toBe(true);
    expect(
      preview.issues.some((issue) => issue.message.includes('Sin registro'))
    ).toBe(true);
    await applyAiImport(db as never, env);

    const payments = q(
      raw,
      'SELECT * FROM financing_payments ORDER BY id'
    );
    expect(payments).toHaveLength(2);
    expect(payments[0].record_id).toBe(
      q(raw, 'SELECT id FROM records')[0].id
    );
    expect(payments[1].record_id).toBeNull();
  });

  it('imports vehicle fuel, maintenance and links with and without a record', async () => {
    const { db, raw } = createDatabase();
    const env = envelope(
      {
        vehicles: [
          { ref: 'v1', name: 'Carro', plate: 'ABC123' },
        ],
        records: [
          {
            ref: 'r1',
            amount: '35.00',
            recordName: 'Combustible',
            date: '2026-12-05',
          },
        ],
        vehicleFuelEntries: [
          {
            ref: 'fuel1',
            vehicleRef: 'v1',
            date: '2026-12-05',
            odometer: 1000,
            volume: 10,
            pricePerUnit: '3.50',
            totalCost: '35.00',
            isFullTank: true,
          },
          {
            ref: 'fuel2',
            vehicleRef: 'v1',
            date: '2026-12-06',
            odometer: 1100,
            volume: 8,
            pricePerUnit: '3.50',
            totalCost: '28.00',
            isFullTank: true,
          },
        ],
        vehicleMaintenance: [
          {
            ref: 'm1',
            vehicleRef: 'v1',
            date: '2026-12-05',
            serviceType: 'oil_change',
            title: 'Aceite',
            cost: '45.00',
          },
        ],
        vehicleMaintenanceItems: [
          {
            ref: 'mi1',
            maintenanceRef: 'm1',
            name: 'Filtro',
            cost: '10.00',
          },
        ],
        vehicleExpenseLinks: [
          {
            ref: 'link1',
            recordRef: 'r1',
            fuelEntryRef: 'fuel1',
          },
        ],
      },
      ['vehicle', 'records']
    );

    const preview = await previewAiImport(db as never, env);
    expect(preview.canApply).toBe(true);
    expect(
      preview.issues.some((issue) =>
        issue.message.includes('Sin registro vinculado')
      )
    ).toBe(true);
    await applyAiImport(db as never, env);

    expect(q(raw, 'SELECT COUNT(*) AS c FROM vehicle_fuel_entries')[0].c).toBe(
      2
    );
    expect(q(raw, 'SELECT COUNT(*) AS c FROM vehicle_maintenance')[0].c).toBe(
      1
    );
    expect(
      q(raw, 'SELECT COUNT(*) AS c FROM vehicle_maintenance_items')[0].c
    ).toBe(1);
    const link = q(raw, 'SELECT * FROM vehicle_expense_links')[0];
    expect(link.record_id).toBe(q(raw, 'SELECT id FROM records')[0].id);
    expect(link.fuel_entry_id).toBe(
      q(raw, 'SELECT id FROM vehicle_fuel_entries ORDER BY id')[0].id
    );
  });

  it('imports a closed shopping list with a record and opens it without one', async () => {
    const { db, raw } = createDatabase();
    const env = envelope(
      {
        records: [
          {
            ref: 'r1',
            amount: '100.00',
            recordName: 'Compra',
            date: '2026-12-05',
          },
        ],
        shoppingLists: [
          {
            ref: 'sl1',
            listName: 'Cerrada',
            status: 'closed',
            closedAt: '2026-12-05',
            purchaseDate: '2026-12-05',
            recordRef: 'r1',
            items: [{ itemName: 'Leche', priceCents: '2.50' }],
          },
          {
            ref: 'sl2',
            listName: 'Sin registro',
            status: 'closed',
          },
        ],
      },
      ['records', 'shopping']
    );

    const preview = await previewAiImport(db as never, env);
    expect(preview.canApply).toBe(true);
    expect(
      preview.issues.some((issue) =>
        issue.message.includes('se importa como abierta')
      )
    ).toBe(true);
    await applyAiImport(db as never, env);

    const lists = q(raw, 'SELECT * FROM shopping_lists ORDER BY id');
    expect(lists).toHaveLength(2);
    expect(lists[0].status).toBe('closed');
    expect(lists[0].record_id).toBe(
      q(raw, 'SELECT id FROM records')[0].id
    );
    expect(lists[0].record_total_cents).toBe(10_000);
    expect(lists[1].status).toBe('open');
    expect(lists[1].record_id).toBeNull();
    expect(q(raw, 'SELECT COUNT(*) AS c FROM shopping_list_items')[0].c).toBe(
      1
    );
  });

  it('imports participants, allocations and settlements with warnings', async () => {
    const { db, raw } = createDatabase();
    const env = envelope(
      {
        groups: [
          {
            ref: 'g1',
            groupName: 'Diciembre 2026',
            goal: '1000.00',
            year: 2026,
            month: 12,
          },
        ],
        people: [
          { ref: 'p1', name: 'Ana' },
          { ref: 'p2', name: 'Luis' },
        ],
        fixed: [
          {
            ref: 'f1',
            fixedName: 'Alquiler',
            fixedAmount: '500.00',
            fixedDay: 5,
          },
        ],
        financings: [
          {
            ref: 'fin1',
            name: 'Préstamo',
            kind: 'bank_loan',
            principalCents: '1000.00',
            financedCents: '1000.00',
            annualRateBps: 0,
            termMonths: 12,
            startDate: '2026-12-01',
          },
        ],
        records: [
          {
            ref: 'r1',
            amount: '100.00',
            recordName: 'Compra',
            date: '2026-12-05',
          },
        ],
        financingPayments: [
          {
            ref: 'fp1',
            financingRef: 'fin1',
            date: '2026-12-05',
            amountCents: '100.00',
          },
        ],
        sharedExpenseParticipants: [
          {
            ownerType: 'fixed',
            ownerRef: 'f1',
            personRef: 'p1',
            sharePercent: 60,
          },
          {
            ownerType: 'fixed',
            ownerRef: 'f1',
            personRef: 'p2',
            sharePercent: 50,
          },
          {
            ownerType: 'record',
            ownerRef: 'r1',
            personRef: 'p1',
            sharePercent: 40,
          },
        ],
        sharedPaymentAllocations: [
          {
            personRef: 'p1',
            ownerType: 'fixed',
            ownerRef: 'f1',
            recordRef: 'r1',
            financingPaymentRef: 'fp1',
            label: 'Cuota',
            date: '2026-12-05',
            amountCents: '10.00',
            sharePercent: 50,
          },
        ],
        personSettlements: [
          {
            personRef: 'p1',
            groupRef: 'g1',
            date: '2026-12-05',
            amountCents: '20.00',
            direction: 'i_paid_them',
          },
        ],
      },
      ['groups', 'people', 'fixeds', 'financings', 'records', 'shared']
    );

    const preview = await previewAiImport(db as never, env);
    expect(preview.canApply).toBe(true);
    expect(
      preview.issues.some((issue) =>
        issue.message.includes('supera 100%')
      )
    ).toBe(true);
    await applyAiImport(db as never, env);

    expect(
      q(raw, 'SELECT COUNT(*) AS c FROM shared_expense_participants')[0].c
    ).toBe(3);
    const allocation = q(raw, 'SELECT * FROM shared_payment_allocations')[0];
    expect(allocation.record_id).toBe(
      q(raw, 'SELECT id FROM records')[0].id
    );
    expect(allocation.financing_payment_id).toBe(
      q(raw, 'SELECT id FROM financing_payments')[0].id
    );
    expect(q(raw, 'SELECT COUNT(*) AS c FROM person_settlements')[0].c).toBe(
      1
    );
  });

  it('rolls back inserted movements when a later link fails', async () => {
    const { db, raw } = createDatabase((sql) =>
      sql.includes('INSERT INTO financing_payments')
    );
    const env = envelope(
      {
        groups: [
          {
            groupName: 'Diciembre 2026',
            goal: '1000.00',
            year: 2026,
            month: 12,
          },
        ],
        financings: [
          {
            ref: 'fin1',
            name: 'Préstamo',
            kind: 'bank_loan',
            principalCents: '1000.00',
            financedCents: '1000.00',
            annualRateBps: 0,
            termMonths: 12,
            startDate: '2026-12-01',
          },
        ],
        records: [
          {
            ref: 'r1',
            amount: '100.00',
            recordName: 'Pago',
            date: '2026-12-05',
          },
        ],
        financingPayments: [
          {
            financingRef: 'fin1',
            date: '2026-12-05',
            amountCents: '100.00',
            recordRef: 'r1',
          },
        ],
      },
      ['groups', 'financings', 'records']
    );

    await expect(applyAiImport(db as never, env)).rejects.toMatchObject({
      code: 'AI_IMPORT_FAILED',
    });
    expect(q(raw, 'SELECT COUNT(*) AS c FROM records')[0].c).toBe(0);
    expect(
      q(raw, 'SELECT COUNT(*) AS c FROM financing_payments')[0].c
    ).toBe(0);
  });

  it('rolls back the whole file when a write fails', async () => {
    let categoryInserts = 0;
    const { db, raw } = createDatabase((sql) => {
      if (sql.includes('INSERT INTO categories')) {
        categoryInserts += 1;
        return categoryInserts === 2;
      }
      return false;
    });
    const env = envelope(
      {
        categories: [
          { categoryName: 'Comida' },
          { categoryName: 'Transporte' },
        ],
      },
      ['catalogs']
    );

    await expect(applyAiImport(db as never, env)).rejects.toMatchObject({
      code: 'AI_IMPORT_FAILED',
    });
    expect(q(raw, 'SELECT COUNT(*) AS c FROM categories')[0].c).toBe(0);
  });

  it('warns about a record that already exists without blocking the import', async () => {
    const { db } = createDatabase();
    const groupId = await insertGroup(db, 'Diciembre 2026', 11);
    const env = envelope(
      {
        records: [
          {
            ref: 'r1',
            amount: '20.00',
            recordName: 'Super',
            date: '2026-12-24',
            groupRef: `Groups:${groupId}`,
          },
        ],
      },
      ['records']
    );

    const first = await previewAiImport(db as never, env);
    expect(first.canApply).toBe(true);
    expect(
      first.issues.some((issue) => issue.code === 'AI_DUPLICATE_WARNING')
    ).toBe(false);
    await applyAiImport(db as never, env);

    const second = await previewAiImport(db as never, env);
    expect(second.canApply).toBe(true);
    expect(second.issues).toContainEqual(
      expect.objectContaining({
        code: 'AI_DUPLICATE_WARNING',
        severity: 'warning',
        block: 'records',
      })
    );
  });

  it('warns when the same file repeats a record but keeps it applicable', async () => {
    const { db } = createDatabase();
    const groupId = await insertGroup(db, 'Diciembre 2026', 11);
    const row = {
      amount: '20.00',
      recordName: 'Super',
      date: '2026-12-24',
      groupRef: `Groups:${groupId}`,
    };
    const env = envelope(
      {
        records: [
          { ref: 'r1', ...row },
          { ref: 'r2', ...row },
        ],
      },
      ['records']
    );

    const preview = await previewAiImport(db as never, env);
    expect(preview.canApply).toBe(true);
    expect(
      preview.issues.filter((issue) => issue.code === 'AI_DUPLICATE_WARNING')
    ).toHaveLength(1);
  });

  it('does not warn when amount, date, name or group differ', async () => {
    const { db } = createDatabase();
    const groupId = await insertGroup(db, 'Diciembre 2026', 11);
    const otherGroupId = await insertGroup(db, 'Enero 2027', 0, 2027);
    const base = {
      amount: '20.00',
      recordName: 'Super',
      date: '2026-12-24',
      groupRef: `Groups:${groupId}`,
    };
    await applyAiImport(
      db as never,
      envelope({ records: [{ ref: 'r0', ...base }] }, ['records'])
    );

    const variants = envelope(
      {
        records: [
          { ref: 'r1', ...base, amount: '25.00' },
          { ref: 'r2', ...base, date: '2026-12-23' },
          { ref: 'r3', ...base, recordName: 'Mercado' },
          { ref: 'r4', ...base, groupRef: `Groups:${otherGroupId}` },
        ],
      },
      ['records']
    );
    const preview = await previewAiImport(db as never, variants);
    expect(
      preview.issues.some((issue) => issue.code === 'AI_DUPLICATE_WARNING')
    ).toBe(false);
  });
});
