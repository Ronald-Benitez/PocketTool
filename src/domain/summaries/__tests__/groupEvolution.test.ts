import {
  buildCategoryExpenseRows,
  buildEvolutionHeatmap,
  buildGroupEvolution,
  buildGroupEvolutionCharts,
  buildGroupTopCategories,
  buildTransferCategories,
  buildTransferCategoriesChart,
  limitCategoryExpenseRows,
  signedExpenseCents,
} from '../groupEvolution';

const groups = [
  {
    id: 1,
    name: 'Noviembre 2026',
    period_start: new Date(2026, 10, 1).getTime(),
    period_end: new Date(2026, 10, 30).getTime(),
  },
  {
    id: 2,
    name: 'Diciembre 2026',
    period_start: new Date(2026, 11, 1).getTime(),
    period_end: new Date(2026, 11, 31).getTime(),
  },
];

const recordTypes = [
  { id: 1, type_name: 'Ingreso', effect: '+', record_color: '#00AA00' },
  { id: 2, type_name: 'Gasto', effect: '-', record_color: '#AA0000' },
  { id: 3, type_name: 'Excluido', effect: '-', record_color: '#0000AA' },
];

const allowed = new Set([1, 2]);
const labels = {
  balance: 'Balance',
  income: 'Ingresos',
  expense: 'Gastos',
  net: 'Neto',
  transfers: 'Transferencias',
  cumulative: 'Acumulado',
};

const records = [
  {
    id: 1,
    group_id: 1,
    date: new Date(2026, 10, 5).getTime(),
    amount: 100000,
    own_amount_cents: 100000,
    record_type_id: 1,
  },
  {
    id: 2,
    group_id: 1,
    date: new Date(2026, 10, 8).getTime(),
    amount: 50000,
    own_amount_cents: 50000,
    shared_amount_cents: 0,
    record_type_id: 2,
    category_id: 10,
    payment_method_id: 20,
  },
  {
    id: 3,
    group_id: 2,
    date: new Date(2026, 11, 3).getTime(),
    amount: 30000,
    own_amount_cents: 30000,
    shared_amount_cents: 0,
    record_type_id: 2,
    category_id: 11,
    payment_method_id: 20,
  },
  {
    id: 4,
    group_id: 2,
    date: new Date(2026, 11, 4).getTime(),
    amount: 99900,
    own_amount_cents: 99900,
    record_type_id: 3,
    category_id: 11,
  },
];

describe('group evolution', () => {
  it('uses groups, respects allowed types and matches the own balance', () => {
    const points = buildGroupEvolution({
      groups,
      records,
      recordTypes,
      allowedTypeIds: allowed,
      balanceMode: 'consumption',
      summaryMode: 'own',
    });

    expect(points).toHaveLength(2);
    expect(points[0]).toMatchObject({
      label: 'Noviembre 2026',
      recordCount: 2,
      incomeCents: 100000,
      expenseCents: 50000,
    });
    expect(points[0].buckets.own).toBe(50000);
    expect(points[1]).toMatchObject({
      label: 'Diciembre 2026',
      recordCount: 1,
      incomeCents: 0,
      expenseCents: 30000,
    });
    expect(points[1].buckets.own).toBe(-30000);
    expect(points[1].cumulativeNetCents).toBe(20000);
  });

  it('uses the cash mode when requested', () => {
    const points = buildGroupEvolution({
      groups,
      records,
      recordTypes,
      allowedTypeIds: allowed,
      balanceMode: 'cash',
      summaryMode: 'own',
    });
    expect(points[0].balanceCents).toBe(50000);
    expect(points[1].balanceCents).toBe(-30000);
  });

  it('builds balance, cashflow and accumulated charts by group', () => {
    const points = buildGroupEvolution({
      groups,
      records,
      recordTypes,
      allowedTypeIds: allowed,
      balanceMode: 'consumption',
      summaryMode: 'own',
    });
    const charts = buildGroupEvolutionCharts(points, labels);
    expect(charts.balance.series[0].points.map((point) => point.x)).toEqual([
      'Noviembre 2026',
      'Diciembre 2026',
    ]);
    expect(charts.cashflow.series).toHaveLength(4);
    expect(charts.cashflow.series[2]).toMatchObject({
      key: 'net',
      label: 'Neto',
      points: [
        { x: 'Noviembre 2026', y: 50000 },
        { x: 'Diciembre 2026', y: -30000 },
      ],
    });
    expect(charts.cashflow.series[3]).toMatchObject({
      key: 'transfers',
      label: 'Transferencias',
    });
    expect(charts.accumulated.series[0].points[1].y).toBe(20000);
  });

  it('aggregates heatmaps by type, category and payment method', () => {
    const points = buildGroupEvolution({
      groups,
      records,
      recordTypes,
      allowedTypeIds: allowed,
      balanceMode: 'consumption',
      summaryMode: 'own',
    });
    const byCategory = buildEvolutionHeatmap({
      points,
      records,
      dimension: 'category',
      names: new Map([
        [10, 'Comida'],
        [11, 'Transporte'],
      ]),
      allowedTypeIds: allowed,
      recordTypes,
      summaryMode: 'own',
      cashMode: false,
    });
    expect(byCategory.columns).toEqual(['Noviembre 2026', 'Diciembre 2026']);
    expect(byCategory.rows[0]).toMatchObject({
      label: 'Comida',
      values: [50000, 0],
    });
    expect(byCategory.rows[1]).toMatchObject({
      label: 'Transporte',
      values: [0, 30000],
    });
    expect(byCategory.rows[0].records[0]).toHaveLength(1);
    expect(byCategory.rows[1].records[1]).toHaveLength(1);

    const byMethod = buildEvolutionHeatmap({
      points,
      records,
      dimension: 'method',
      names: new Map([[20, 'Visa']]),
      allowedTypeIds: allowed,
      recordTypes,
      summaryMode: 'own',
      cashMode: false,
    });
    expect(byMethod.rows[0].values).toEqual([50000, 30000]);

    const byPaymentType = buildEvolutionHeatmap({
      points,
      records,
      dimension: 'paymentType',
      names: new Map([[30, 'Tarjeta']]),
      allowedTypeIds: allowed,
      recordTypes,
      summaryMode: 'own',
      cashMode: false,
      paymentTypeByMethod: new Map([[20, 30]]),
    });
    expect(byPaymentType.rows[0]).toMatchObject({
      label: 'Tarjeta',
      values: [50000, 30000],
    });
  });

  it('ranks top categories across groups and excludes disallowed types', () => {
    const chart = buildGroupTopCategories({
      records,
      groupIds: new Set([1, 2]),
      names: new Map([
        [10, 'Comida'],
        [11, 'Transporte'],
      ]),
      allowedTypeIds: allowed,
      recordTypes,
      summaryMode: 'own',
      cashMode: false,
      othersLabel: 'Otros',
      seriesLabel: 'Gastos',
    });
    expect(chart?.series[0].points).toEqual([
      { x: 'Comida', y: 50000 },
      { x: 'Transporte', y: 30000 },
    ]);
  });

  it('keeps transfers visible without touching balance, income, expense or accumulated', () => {
    const types = [
      ...recordTypes,
      { id: 4, type_name: 'Transferencia', effect: '=' },
    ];
    const withTransfers = [
      ...records,
      {
        id: 10,
        group_id: 1,
        date: new Date(2026, 10, 9).getTime(),
        amount: 7000,
        own_amount_cents: 7000,
        record_type_id: 4,
      },
      {
        id: 11,
        group_id: 1,
        date: new Date(2026, 10, 10).getTime(),
        amount: 3000,
        own_amount_cents: 3000,
        record_type_id: 4,
        saving_id: 1,
      },
    ];
    const points = buildGroupEvolution({
      groups,
      records: withTransfers,
      recordTypes: types,
      allowedTypeIds: new Set([1, 2, 4]),
      balanceMode: 'consumption',
      summaryMode: 'own',
    });
    expect(points[0].transferCount).toBe(1);
    expect(points[0].transferCents).toBe(7000);
    expect(points[0].buckets.own).toBe(50000);
    expect(points[0].incomeCents).toBe(100000);
    expect(points[0].expenseCents).toBe(50000);
    expect(points[0].cumulativeNetCents).toBe(50000);
    expect(points[1].cumulativeNetCents).toBe(20000);
  });

  it('nets returns in expense aggregates instead of adding both signs as positive', () => {
    expect(signedExpenseCents('-', 100000)).toBe(100000);
    expect(signedExpenseCents('+', 40000)).toBe(-40000);
    expect(signedExpenseCents('=', 100000)).toBe(0);

    const withReturn = [
      {
        id: 20,
        group_id: 1,
        date: new Date(2026, 10, 5).getTime(),
        amount: 100000,
        own_amount_cents: 100000,
        record_type_id: 2,
        category_id: 10,
      },
      {
        id: 21,
        group_id: 1,
        date: new Date(2026, 10, 6).getTime(),
        amount: 40000,
        own_amount_cents: 40000,
        record_type_id: 1,
        category_id: 10,
      },
    ];
    const points = buildGroupEvolution({
      groups,
      records: withReturn,
      recordTypes,
      allowedTypeIds: allowed,
      balanceMode: 'consumption',
      summaryMode: 'own',
    });
    expect(points[0].incomeCents).toBe(40000);
    expect(points[0].expenseCents).toBe(100000);

    const heatmap = buildEvolutionHeatmap({
      points,
      records: withReturn,
      dimension: 'category',
      names: new Map([[10, 'Comida']]),
      allowedTypeIds: allowed,
      recordTypes,
      summaryMode: 'own',
      cashMode: false,
    });
    expect(heatmap.rows[0]).toMatchObject({
      label: 'Comida',
      values: [60000, 0],
    });

    const top = buildGroupTopCategories({
      records: withReturn,
      groupIds: new Set([1]),
      names: new Map([[10, 'Comida']]),
      allowedTypeIds: allowed,
      recordTypes,
      summaryMode: 'own',
      cashMode: false,
      othersLabel: 'Otros',
      seriesLabel: 'Gastos',
    });
    expect(top?.series[0].points).toEqual([{ x: 'Comida', y: 60000 }]);
  });

  it('drops expense rows whose net is not positive', () => {
    const balanced = [
      {
        id: 30,
        group_id: 1,
        date: new Date(2026, 10, 5).getTime(),
        amount: 50000,
        own_amount_cents: 50000,
        record_type_id: 2,
        category_id: 10,
      },
      {
        id: 31,
        group_id: 1,
        date: new Date(2026, 10, 6).getTime(),
        amount: 50000,
        own_amount_cents: 50000,
        record_type_id: 1,
        category_id: 10,
      },
    ];
    const points = buildGroupEvolution({
      groups,
      records: balanced,
      recordTypes,
      allowedTypeIds: allowed,
      balanceMode: 'consumption',
      summaryMode: 'own',
    });
    const heatmap = buildEvolutionHeatmap({
      points,
      records: balanced,
      dimension: 'category',
      names: new Map([[10, 'Comida']]),
      allowedTypeIds: allowed,
      recordTypes,
      summaryMode: 'own',
      cashMode: false,
    });
    expect(heatmap.rows).toHaveLength(0);

    const top = buildGroupTopCategories({
      records: balanced,
      groupIds: new Set([1]),
      names: new Map([[10, 'Comida']]),
      allowedTypeIds: allowed,
      recordTypes,
      summaryMode: 'own',
      cashMode: false,
      othersLabel: 'Otros',
      seriesLabel: 'Gastos',
    });
    expect(top).toBeNull();
  });

  it('clamps negative heatmap cells to zero', () => {
    const mixed = [
      {
        id: 40,
        group_id: 1,
        date: new Date(2026, 10, 5).getTime(),
        amount: 100,
        own_amount_cents: 100,
        record_type_id: 2,
        category_id: 10,
      },
      {
        id: 41,
        group_id: 1,
        date: new Date(2026, 10, 6).getTime(),
        amount: 150,
        own_amount_cents: 150,
        record_type_id: 1,
        category_id: 10,
      },
      {
        id: 42,
        group_id: 2,
        date: new Date(2026, 11, 5).getTime(),
        amount: 200,
        own_amount_cents: 200,
        record_type_id: 2,
        category_id: 10,
      },
    ];
    const points = buildGroupEvolution({
      groups,
      records: mixed,
      recordTypes,
      allowedTypeIds: allowed,
      balanceMode: 'consumption',
      summaryMode: 'own',
    });
    const heatmap = buildEvolutionHeatmap({
      points,
      records: mixed,
      dimension: 'category',
      names: new Map([[10, 'Comida']]),
      allowedTypeIds: allowed,
      recordTypes,
      summaryMode: 'own',
      cashMode: false,
    });
    expect(heatmap.rows[0].values).toEqual([0, 200]);
    // The net is zero, but both records stay reachable from the cell detail.
    expect(heatmap.rows[0].records[0]).toHaveLength(2);
    expect(heatmap.rows[0].records[1]).toHaveLength(1);
  });

  it('keeps the top 5 by default and honors a larger limit', () => {
    const many = Array.from({ length: 7 }, (_, index) => ({
      id: index + 1,
      group_id: 1,
      date: new Date(2026, 10, index + 1).getTime(),
      amount: (index + 1) * 100,
      own_amount_cents: (index + 1) * 100,
      record_type_id: 2,
      category_id: 10 + index,
    }));
    const names = new Map(many.map((record, index) => [10 + index, `Cat ${index + 1}`]));
    const args = {
      records: many,
      groupIds: new Set([1]),
      names,
      allowedTypeIds: allowed,
      recordTypes,
      summaryMode: 'own' as const,
      cashMode: false,
      othersLabel: 'Otros',
      seriesLabel: 'Gastos',
    };
    const five = buildGroupTopCategories(args);
    expect(five?.series[0].points).toHaveLength(6);
    expect(five?.series[0].points.at(-1)).toEqual({ x: 'Otros', y: 300 });
    const ten = buildGroupTopCategories({ ...args, limit: 10 });
    expect(ten?.series[0].points).toHaveLength(7);
    expect(ten?.series[0].points.some((point) => point.x === 'Otros')).toBe(false);
  });

  it('keeps the records behind each category total and folds the rest into Others', () => {
    const rows = buildCategoryExpenseRows({
      records,
      groupIds: new Set([1, 2]),
      names: new Map([
        [10, 'Comida'],
        [11, 'Transporte'],
      ]),
      allowedTypeIds: allowed,
      recordTypes,
      summaryMode: 'own',
      cashMode: false,
    });
    expect(rows.map((row) => ({ label: row.label, cents: row.cents }))).toEqual([
      { label: 'Comida', cents: 50000 },
      { label: 'Transporte', cents: 30000 },
    ]);
    expect(rows[0].records.map((record) => record.id)).toEqual([2]);
    const limited = limitCategoryExpenseRows(rows, 1, 'Otros');
    expect(limited).toHaveLength(2);
    expect(limited[1]).toMatchObject({ label: 'Otros', cents: 30000 });
    expect(limited[1].records.map((record) => record.id)).toEqual([3]);
  });

  it('keeps transfers out of the balance and groups them by category', () => {
    const withTransfer = [
      ...recordTypes,
      { id: 4, type_name: 'Transferencia', effect: '=' },
    ];
    const allowedWithTransfer = new Set([1, 2, 4]);
    const transfers = [
      { id: 50, group_id: 1, date: new Date(2026, 10, 2).getTime(), amount: 200, own_amount_cents: 200, record_type_id: 4, category_id: 10 },
      { id: 51, group_id: 1, date: new Date(2026, 10, 3).getTime(), amount: 300, own_amount_cents: 300, record_type_id: 4, category_id: 10 },
      { id: 52, group_id: 1, date: new Date(2026, 10, 4).getTime(), amount: 100, own_amount_cents: 100, record_type_id: 4, category_id: 11 },
      { id: 53, group_id: 1, date: new Date(2026, 10, 5).getTime(), amount: 50, own_amount_cents: 50, record_type_id: 4 },
      { id: 54, group_id: 2, date: new Date(2026, 11, 5).getTime(), amount: 999, own_amount_cents: 999, record_type_id: 4, category_id: 10 },
    ];
    const points = buildGroupEvolution({
      groups,
      records: transfers,
      recordTypes: withTransfer,
      allowedTypeIds: allowedWithTransfer,
      balanceMode: 'consumption',
      summaryMode: 'own',
    });
    expect(points[0]).toMatchObject({
      transferCount: 4,
      transferCents: 650,
      balanceCents: 0,
      incomeCents: 0,
      expenseCents: 0,
    });
    const rows = buildTransferCategories({
      records: transfers,
      groupIds: new Set([1]),
      names: new Map([
        [10, 'Comida'],
        [11, 'Transporte'],
      ]),
      allowedTypeIds: allowedWithTransfer,
      recordTypes: withTransfer,
      uncategorizedLabel: 'Sin categoría',
    });
    expect(rows.map((row) => ({ label: row.label, count: row.count, cents: row.cents }))).toEqual([
      { label: 'Comida', count: 2, cents: 500 },
      { label: 'Transporte', count: 1, cents: 100 },
      { label: 'Sin categoría', count: 1, cents: 50 },
    ]);
    expect(buildTransferCategoriesChart(rows, 'Transferencias')?.series[0].points).toEqual([
      { x: 'Comida', y: 500 },
      { x: 'Transporte', y: 100 },
      { x: 'Sin categoría', y: 50 },
    ]);
  });
});
