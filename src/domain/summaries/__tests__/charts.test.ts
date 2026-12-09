import { buildSummaryCharts } from '../charts';

const labels = {
  income: 'Ingresos',
  expense: 'Gastos',
  net: 'Neto',
  top: 'Top',
  others: 'Otros',
};

const effectByTypeId = new Map<number, string>([
  [1, '+'],
  [2, '-'],
  [3, '='],
]);

const categories = [
  { id: 10, category_name: 'Comida' },
  { id: 11, category_name: 'Transporte' },
];

describe('summary charts', () => {
  it('buckets income and expenses by calendar month', () => {
    const charts = buildSummaryCharts({
      records: [
        {
          date: new Date(2026, 11, 5).getTime(),
          amount: 100000,
          record_type_id: 1,
        },
        {
          date: new Date(2026, 11, 6).getTime(),
          amount: 30000,
          record_type_id: 2,
          category_id: 10,
        },
        {
          date: new Date(2026, 10, 20).getTime(),
          amount: 20000,
          record_type_id: 2,
          category_id: 11,
        },
      ],
      settlements: [
        {
          date: new Date(2026, 11, 7).getTime(),
          amount_cents: 5000,
          direction: 'they_paid_me',
        },
      ],
      effectByTypeId,
      categories,
      months: 12,
      now: new Date(2026, 11, 15).getTime(),
      labels,
    });

    expect(charts.cashflow.series[0].points).toHaveLength(12);
    expect(charts.cashflow.series[0].points[11]).toMatchObject({
      y: 105000,
    });
    expect(charts.cashflow.series[1].points[11]).toMatchObject({
      y: 30000,
    });
    expect(charts.cumulative.series[0].points[11].y).toBe(55000);
    expect(charts.cumulative.series[0].points[10].y).toBe(-20000);
  });

  it('ignores saving-linked and records paid by another person', () => {
    const charts = buildSummaryCharts({
      records: [
        {
          date: new Date(2026, 11, 6).getTime(),
          amount: 50000,
          record_type_id: 2,
          saving_id: 1,
        },
        {
          date: new Date(2026, 11, 7).getTime(),
          amount: 40000,
          record_type_id: 2,
          paid_by_person_id: 2,
        },
      ],
      effectByTypeId,
      categories,
      months: 12,
      now: new Date(2026, 11, 15).getTime(),
      labels,
    });

    expect(charts.cashflow.series[1].points[11].y).toBe(0);
    expect(charts.topCategories).toBeNull();
  });

  it('ranks the top five categories and groups the rest as others', () => {
    const spending = Array.from({ length: 6 }, (_, index) => ({
      date: new Date(2026, 11, 10 + index).getTime(),
      amount: (6 - index) * 1000,
      record_type_id: 2,
      category_id: index + 1,
    }));
    const charts = buildSummaryCharts({
      records: spending,
      effectByTypeId,
      categories: [
        ...categories,
        { id: 1, category_name: 'Uno' },
        { id: 2, category_name: 'Dos' },
        { id: 3, category_name: 'Tres' },
        { id: 4, category_name: 'Cuatro' },
        { id: 5, category_name: 'Cinco' },
        { id: 6, category_name: 'Seis' },
      ],
      months: 12,
      now: new Date(2026, 11, 20).getTime(),
      labels,
    });

    const points = charts.topCategories?.series[0].points ?? [];
    expect(points).toHaveLength(6);
    expect(points[0]).toMatchObject({ x: 'Uno', y: 6000 });
    expect(points[5]).toMatchObject({ x: 'Otros', y: 1000 });
  });

  it('reports no data when the range has no cash movements', () => {
    const charts = buildSummaryCharts({
      records: [],
      effectByTypeId,
      categories,
      months: 12,
      now: new Date(2026, 11, 15).getTime(),
      labels,
    });
    expect(charts.hasData).toBe(false);
    expect(charts.topCategories).toBeNull();
  });

  it('limits the window to six months', () => {    const charts = buildSummaryCharts({
      records: [
        {
          date: new Date(2026, 0, 5).getTime(),
          amount: 1000,
          record_type_id: 1,
        },
        {
          date: new Date(2026, 11, 5).getTime(),
          amount: 2000,
          record_type_id: 1,
        },
      ],
      effectByTypeId,
      categories,
      months: 6,
      now: new Date(2026, 11, 15).getTime(),
      labels,
    });

    expect(charts.cashflow.series[0].points).toHaveLength(6);
    expect(
      charts.cashflow.series[0].points.reduce((total, point) => total + (point.y ?? 0), 0)
    ).toBe(2000);
  });
});
