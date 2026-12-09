import {
  buildEvolutionHeatmap,
  buildGroupEvolution,
  buildGroupEvolutionCharts,
  buildGroupTopCategories,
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
    expect(charts.cashflow.series).toHaveLength(2);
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
});
