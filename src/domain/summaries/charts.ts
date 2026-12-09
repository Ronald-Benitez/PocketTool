import type { ChartSpec } from '@/src/domain/charts/types';
import { getRecordPaidByMeCents } from './cash';

export type SummaryChartRecord = {
  date: number;
  amount: number;
  own_amount_cents?: number | null;
  shared_amount_cents?: number | null;
  paid_by_person_id?: number | null;
  paid_scope?: string | null;
  record_type_id?: number | null;
  category_id?: number | null;
  saving_id?: number | null;
};

export type SummaryChartSettlement = {
  date: number;
  amount_cents: number;
  direction: string;
};

export type SummaryChartCategory = {
  id?: number;
  category_name: string;
};

export type SummaryChartLabels = {
  income: string;
  expense: string;
  net: string;
  top: string;
  others: string;
};

export type SummaryChartSpecs = {
  cashflow: ChartSpec;
  cumulative: ChartSpec;
  topCategories: ChartSpec | null;
  hasData: boolean;
};

type SummaryBucket = {
  x: number;
  incomeCents: number;
  expenseCents: number;
  byCategory: Map<number, number>;
};

const monthStart = (year: number, month: number) =>
  new Date(year, month, 1).getTime();

const bucketIndex = (
  date: number,
  now: Date,
  months: number
): number | null => {
  const value = new Date(date);
  const diff =
    (value.getFullYear() - now.getFullYear()) * 12 +
    (value.getMonth() - now.getMonth());
  const index = months - 1 + diff;
  return index >= 0 && index < months ? index : null;
};

export const buildSummaryCharts = ({
  records,
  settlements = [],
  effectByTypeId,
  categories,
  months = 12,
  now = Date.now(),
  labels,
}: {
  records: readonly SummaryChartRecord[];
  settlements?: readonly SummaryChartSettlement[];
  effectByTypeId: Map<number, string>;
  categories: readonly SummaryChartCategory[];
  months?: number;
  now?: number;
  labels: SummaryChartLabels;
}): SummaryChartSpecs => {
  const count = Math.max(1, Math.min(24, Math.round(months)));
  const current = new Date(now);
  const buckets: SummaryBucket[] = Array.from({ length: count }, (_, index) => {
    const date = new Date(
      current.getFullYear(),
      current.getMonth() - (count - 1 - index),
      1
    );
    return {
      x: monthStart(date.getFullYear(), date.getMonth()),
      incomeCents: 0,
      expenseCents: 0,
      byCategory: new Map(),
    };
  });

  const categoryNames = new Map(
    categories.flatMap((category) =>
      category.id === undefined ? [] : [[category.id, category.category_name] as const]
    )
  );

  for (const record of records) {
    if (record.saving_id != null) continue;
    if (record.record_type_id == null) continue;
    const effect = effectByTypeId.get(record.record_type_id);
    if (effect !== '+' && effect !== '-') continue;
    const index = bucketIndex(record.date, current, count);
    if (index == null) continue;
    const bucket = buckets[index];

    if (effect === '+') {
      bucket.incomeCents += record.own_amount_cents ?? record.amount ?? 0;
      continue;
    }

    const paid = getRecordPaidByMeCents(record);
    if (paid <= 0) continue;
    bucket.expenseCents += paid;
    const categoryId = record.category_id;
    if (categoryId != null) {
      bucket.byCategory.set(
        categoryId,
        (bucket.byCategory.get(categoryId) ?? 0) + paid
      );
    }
  }

  for (const settlement of settlements) {
    if (settlement.direction === 'they_paid_me') {
      const index = bucketIndex(settlement.date, current, count);
      if (index != null) buckets[index].incomeCents += settlement.amount_cents;
    } else if (settlement.direction === 'i_paid_them') {
      const index = bucketIndex(settlement.date, current, count);
      if (index != null) buckets[index].expenseCents += settlement.amount_cents;
    }
  }

  const points = (key: 'incomeCents' | 'expenseCents') =>
    buckets.map((bucket) => ({ x: bucket.x, y: bucket[key] }));

  const cashflow: ChartSpec = {
    kind: 'grouped_bar',
    xAxis: { type: 'time', format: 'month' },
    yAxis: { format: 'money' },
    series: [
      {
        key: 'income',
        label: labels.income,
        tone: 'success',
        points: points('incomeCents'),
      },
      {
        key: 'expense',
        label: labels.expense,
        tone: 'danger',
        points: points('expenseCents'),
      },
    ],
  };

  let running = 0;
  const cumulativePoints = buckets.map((bucket) => {
    running += bucket.incomeCents - bucket.expenseCents;
    return { x: bucket.x, y: running };
  });
  const cumulative: ChartSpec = {
    kind: 'area',
    xAxis: { type: 'time', format: 'month' },
    yAxis: { format: 'money' },
    series: [
      {
        key: 'net',
        label: labels.net,
        tone: 'primary',
        points: cumulativePoints,
      },
    ],
  };

  const categoryTotals = new Map<number, number>();
  for (const bucket of buckets) {
    for (const [categoryId, cents] of bucket.byCategory) {
      categoryTotals.set(categoryId, (categoryTotals.get(categoryId) ?? 0) + cents);
    }
  }
  const ranked = [...categoryTotals.entries()].sort((left, right) => right[1] - left[1]);
  const top = ranked.slice(0, 5);
  const rest = ranked.slice(5).reduce((total, [, cents]) => total + cents, 0);
  const topPoints = top.map(([categoryId, cents]) => ({
    x: categoryNames.get(categoryId) ?? String(categoryId),
    y: cents,
  }));
  if (rest > 0) topPoints.push({ x: labels.others, y: rest });

  const topCategories =
    topPoints.length > 0
      ? {
          kind: 'bar' as const,
          xAxis: { type: 'category' as const, format: 'text' as const },
          yAxis: { format: 'money' as const },
          series: [
            {
              key: 'expense',
              label: labels.top,
              tone: 'danger' as const,
              points: topPoints,
            },
          ],
        }
      : null;

  const hasData = buckets.some(
    (bucket) => bucket.incomeCents !== 0 || bucket.expenseCents !== 0
  );

  return { cashflow, cumulative, topCategories, hasData };
};
