import type { ChartSpec } from '@/src/domain/charts/types';
import { getEffectMap } from './aggregate';
import {
  getRecordPaidByMeCents,
  getRecordReceivableCents,
  getSettlementsNetCents,
} from './cash';
import { isMonthlyCashRecord } from './monthly';

export type EvolutionGroup = {
  id: number;
  name: string;
  period_start?: number | null;
  period_end?: number | null;
  year?: number | null;
  month?: number | null;
};

export type EvolutionRecord = {
  id?: number;
  group_id?: number | null;
  date: number;
  amount: number;
  own_amount_cents?: number | null;
  shared_amount_cents?: number | null;
  paid_by_person_id?: number | null;
  paid_scope?: string | null;
  record_type_id?: number | null;
  category_id?: number | null;
  payment_method_id?: number | null;
  saving_id?: number | null;
};

export type EvolutionSettlement = {
  group_id?: number | null;
  date: number;
  amount_cents: number;
  direction: string;
};

export type EvolutionRecordType = {
  id?: number;
  type_name?: string;
  effect?: string | null;
  record_color?: string | null;
};

export type EvolutionBuckets = {
  own: number;
  shared: number;
  total: number;
  paid: number;
  cash: number;
  cashIncome: number;
  grossPaid: number;
  settlementsPaid: number;
  settlementsReceived: number;
};

export type GroupEvolutionPoint = {
  group: EvolutionGroup;
  label: string;
  start: number;
  end: number;
  recordCount: number;
  transferCount: number;
  transferCents: number;
  buckets: EvolutionBuckets;
  balanceCents: number;
  incomeCents: number;
  expenseCents: number;
  cumulativeNetCents: number;
};

export type EvolutionBalanceMode = 'consumption' | 'cash';
export type EvolutionSummaryMode = 'own' | 'shared' | 'total' | 'paid';

const emptyBuckets = (): EvolutionBuckets => ({
  own: 0,
  shared: 0,
  total: 0,
  paid: 0,
  cash: 0,
  cashIncome: 0,
  grossPaid: 0,
  settlementsPaid: 0,
  settlementsReceived: 0,
});

export const evolutionBalanceForMode = (
  buckets: EvolutionBuckets,
  balanceMode: EvolutionBalanceMode,
  summaryMode: EvolutionSummaryMode
) => {
  if (balanceMode === 'cash') return buckets.cash;
  if (summaryMode === 'total') return buckets.total;
  if (summaryMode === 'shared') return buckets.shared;
  if (summaryMode === 'paid') {
    return buckets.cashIncome - buckets.grossPaid;
  }
  return buckets.own;
};

export const buildGroupEvolution = ({
  groups,
  records,
  settlements = [],
  recordTypes,
  allowedTypeIds,
  balanceMode,
  summaryMode,
}: {
  groups: readonly EvolutionGroup[];
  records: readonly EvolutionRecord[];
  settlements?: readonly EvolutionSettlement[];
  recordTypes: readonly EvolutionRecordType[];
  allowedTypeIds: ReadonlySet<number>;
  balanceMode: EvolutionBalanceMode;
  summaryMode: EvolutionSummaryMode;
}): GroupEvolutionPoint[] => {
  const effectMap = new Map(
    recordTypes.flatMap((type) =>
      type.id === undefined ? [] : [[type.id, type.effect ?? ''] as const]
    )
  );
  const byGroup = new Map<number, EvolutionRecord[]>();
  for (const record of records) {
    if (record.group_id == null) continue;
    const list = byGroup.get(record.group_id) ?? [];
    list.push(record);
    byGroup.set(record.group_id, list);
  }
  const settlementsByGroup = new Map<number, EvolutionSettlement[]>();
  for (const settlement of settlements) {
    if (settlement.group_id == null) continue;
    const list = settlementsByGroup.get(settlement.group_id) ?? [];
    list.push(settlement);
    settlementsByGroup.set(settlement.group_id, list);
  }

  const sorted = [...groups].sort((left, right) => {
    const leftKey = left.period_start ?? (left.year ?? 0) * 12 + (left.month ?? 0);
    const rightKey = right.period_start ?? (right.year ?? 0) * 12 + (right.month ?? 0);
    return leftKey - rightKey;
  });

  let cumulative = 0;
  return sorted.map((group) => {
    const buckets = emptyBuckets();
    const groupRecords = byGroup.get(group.id) ?? [];
    const dates = groupRecords.map((record) => record.date).filter(Number.isFinite);
    const start = group.period_start ?? (dates.length ? Math.min(...dates) : 0);
    const end = group.period_end ?? (dates.length ? Math.max(...dates) : 0);
    let recordCount = 0;
    let transferCount = 0;
    let transferCents = 0;

    for (const record of groupRecords) {
      if (record.record_type_id == null) continue;
      if (!allowedTypeIds.has(record.record_type_id)) continue;
      if (!isMonthlyCashRecord(record)) continue;
      const effect = effectMap.get(record.record_type_id);
      if (effect === '=') {
        // Transfers are visible but never touch balance, income, expense or
        // the accumulated net.
        transferCount += 1;
        transferCents += record.own_amount_cents ?? record.amount ?? 0;
        continue;
      }
      if (effect !== '+' && effect !== '-') continue;
      recordCount += 1;
      const own = record.own_amount_cents ?? record.amount ?? 0;
      const sharedSnapshot = record.shared_amount_cents ?? 0;
      const totalPurchase = own + sharedSnapshot;
      const receivable =
        effect === '-' ? getRecordReceivableCents(record) : 0;
      const paid =
        effect === '-' ? getRecordPaidByMeCents(record) : own;
      const sign = effect === '+' ? 1 : -1;

      buckets.total += sign * totalPurchase;
      buckets.own += sign * own;
      buckets.shared += sign * receivable;
      buckets.paid += paid;
      buckets.cash += effect === '+' ? own : -paid;
      if (effect === '+') buckets.cashIncome += own;
      else buckets.grossPaid += paid;
    }

    const groupSettlements = settlementsByGroup.get(group.id) ?? [];
    for (const settlement of groupSettlements) {
      if (settlement.direction === 'they_paid_me') {
        buckets.settlementsReceived += settlement.amount_cents;
      } else if (settlement.direction === 'i_paid_them') {
        buckets.settlementsPaid += settlement.amount_cents;
      }
    }
    buckets.cash += getSettlementsNetCents(groupSettlements);

    const incomeCents =
      buckets.cashIncome + buckets.settlementsReceived;
    const expenseCents = buckets.grossPaid + buckets.settlementsPaid;
    cumulative += incomeCents - expenseCents;

    return {
      group,
      label: group.name,
      start,
      end,
      recordCount,
      transferCount,
      transferCents,
      buckets,
      balanceCents: evolutionBalanceForMode(buckets, balanceMode, summaryMode),
      incomeCents,
      expenseCents,
      cumulativeNetCents: cumulative,
    };
  });
};

export type EvolutionChartLabels = {
  balance: string;
  income: string;
  expense: string;
  net: string;
  transfers: string;
  cumulative: string;
};

export const buildGroupEvolutionCharts = (
  points: readonly GroupEvolutionPoint[],
  labels: EvolutionChartLabels
): {
  balance: ChartSpec;
  cashflow: ChartSpec;
  accumulated: ChartSpec;
} => {
  const series = (
    key: string,
    label: string,
    tone: 'primary' | 'success' | 'danger' | 'muted',
    value: (point: GroupEvolutionPoint) => number
  ) => ({
    key,
    label,
    tone,
    points: points.map((point) => ({ x: point.label, y: value(point) })),
  });

  return {
    balance: {
      kind: 'line',
      xAxis: { type: 'category', format: 'text', label: '' },
      yAxis: { format: 'money' },
      series: [series('balance', labels.balance, 'primary', (point) => point.balanceCents)],
    },
    cashflow: {
      kind: 'grouped_bar',
      xAxis: { type: 'category', format: 'text' },
      yAxis: { format: 'money' },
      series: [
        series('income', labels.income, 'success', (point) => point.incomeCents),
        series('expense', labels.expense, 'danger', (point) => point.expenseCents),
        series(
          'net',
          labels.net,
          'primary',
          (point) => point.incomeCents - point.expenseCents
        ),
        series(
          'transfers',
          labels.transfers,
          'muted',
          (point) => point.transferCents
        ),
      ],
    },
    accumulated: {
      kind: 'line',
      xAxis: { type: 'category', format: 'text' },
      yAxis: { format: 'money' },
      series: [
        series(
          'cumulative',
          labels.cumulative,
          'primary',
          (point) => point.cumulativeNetCents
        ),
      ],
    },
  };
};

export type EvolutionHeatmapDimension =
  | 'type'
  | 'paymentType'
  | 'category'
  | 'method';

export type EvolutionHeatmap = {
  columns: string[];
  rows: {
    key: string;
    label: string;
    values: number[];
    total: number;
    records: EvolutionRecord[][];
  }[];
  max: number;
};

/**
 * Sign of a record inside an expense aggregate: a purchase (`-`) adds and a
 * return (`+`) subtracts. A purchase and its return are never added as two
 * positives, and transfers (`=`) never contribute.
 */
export const signedExpenseCents = (
  effect: string | null | undefined,
  amount: number
) => (effect === '-' ? amount : effect === '+' ? -amount : 0);

const expenseAmountForRecord = (
  record: EvolutionRecord,
  summaryMode: EvolutionSummaryMode,
  cashMode: boolean
) => {
  const own = record.own_amount_cents ?? record.amount ?? 0;
  const sharedSnapshot = record.shared_amount_cents ?? 0;
  if (cashMode) return getRecordPaidByMeCents(record);
  if (summaryMode === 'total') return own + sharedSnapshot;
  if (summaryMode === 'shared') return getRecordReceivableCents(record);
  if (summaryMode === 'paid') return getRecordPaidByMeCents(record);
  return own;
};

export type CategoryExpenseRow = {
  categoryId: number | null;
  label: string;
  cents: number;
  records: EvolutionRecord[];
};

type CategoryExpenseArgs = {
  records: readonly EvolutionRecord[];
  groupIds: ReadonlySet<number>;
  names: Map<number, string>;
  allowedTypeIds: ReadonlySet<number>;
  recordTypes: readonly EvolutionRecordType[];
  summaryMode: EvolutionSummaryMode;
  cashMode: boolean;
};

/**
 * Net expense per category with the records behind each total, so a chart
 * point can open its detail. Returns leaves net to `+` returns and never adds
 * both signs as positives; only positive nets are kept.
 */
export const buildCategoryExpenseRows = ({
  records,
  groupIds,
  names,
  allowedTypeIds,
  recordTypes,
  summaryMode,
  cashMode,
}: CategoryExpenseArgs): CategoryExpenseRow[] => {
  const effectMap = new Map(
    recordTypes.flatMap((type) =>
      type.id === undefined ? [] : [[type.id, type.effect ?? ''] as const]
    )
  );
  const rows = new Map<number, CategoryExpenseRow>();
  for (const record of records) {
    if (record.group_id == null || !groupIds.has(record.group_id)) continue;
    if (record.record_type_id == null) continue;
    if (!allowedTypeIds.has(record.record_type_id)) continue;
    if (!isMonthlyCashRecord(record)) continue;
    const effect = effectMap.get(record.record_type_id);
    if (effect !== '-' && effect !== '+') continue;
    if (record.category_id == null) continue;
    const amount = expenseAmountForRecord(record, summaryMode, cashMode);
    if (amount <= 0) continue;
    const row = rows.get(record.category_id) ?? {
      categoryId: record.category_id,
      label: names.get(record.category_id) ?? String(record.category_id),
      cents: 0,
      records: [],
    };
    row.cents += signedExpenseCents(effect, amount);
    row.records.push(record);
    rows.set(record.category_id, row);
  }
  return [...rows.values()]
    .filter((row) => row.cents > 0)
    .sort((left, right) => right.cents - left.cents);
};

/** Slices the ranked rows and folds the rest into a single Others row. */
export const limitCategoryExpenseRows = (
  rows: readonly CategoryExpenseRow[],
  limit: number,
  othersLabel: string
): CategoryExpenseRow[] => {
  const count = Math.max(1, Math.round(limit));
  const top = rows.slice(0, count);
  const rest = rows.slice(count);
  if (rest.length === 0) return [...top];
  return [
    ...top,
    {
      categoryId: null,
      label: othersLabel,
      cents: rest.reduce((total, row) => total + row.cents, 0),
      records: rest.flatMap((row) => row.records),
    },
  ];
};

export const buildCategoryExpenseChart = (
  rows: readonly CategoryExpenseRow[],
  seriesLabel: string
): ChartSpec | null => {
  if (rows.length === 0) return null;
  return {
    kind: 'bar',
    xAxis: { type: 'category', format: 'text' },
    yAxis: { format: 'money' },
    series: [
      {
        key: 'expense',
        label: seriesLabel,
        tone: 'danger',
        points: rows.map((row) => ({ x: row.label, y: row.cents })),
      },
    ],
  };
};

export const buildGroupTopCategories = ({
  othersLabel,
  seriesLabel,
  limit = 5,
  ...args
}: CategoryExpenseArgs & {
  othersLabel: string;
  seriesLabel: string;
  limit?: number;
}): ChartSpec | null =>
  buildCategoryExpenseChart(
    limitCategoryExpenseRows(
      buildCategoryExpenseRows(args),
      limit,
      othersLabel
    ),
    seriesLabel
  );


export const buildEvolutionHeatmap = ({
  points,
  records,
  dimension,
  names,
  allowedTypeIds,
  recordTypes,
  summaryMode,
  cashMode,
  paymentTypeByMethod,
}: {
  points: readonly GroupEvolutionPoint[];
  records: readonly EvolutionRecord[];
  dimension: EvolutionHeatmapDimension;
  names: Map<number, string>;
  allowedTypeIds: ReadonlySet<number>;
  recordTypes: readonly EvolutionRecordType[];
  summaryMode: EvolutionSummaryMode;
  cashMode: boolean;
  paymentTypeByMethod?: Map<number, number>;
}): EvolutionHeatmap => {
  const effectMap = new Map(
    recordTypes.flatMap((type) =>
      type.id === undefined ? [] : [[type.id, type.effect ?? ''] as const]
    )
  );
  const groupIndex = new Map(points.map((point, index) => [point.group.id, index]));
  const rows = new Map<
    string,
    {
      key: string;
      label: string;
      values: number[];
      total: number;
      records: EvolutionRecord[][];
    }
  >();

  for (const record of records) {
    if (record.group_id == null) continue;
    const index = groupIndex.get(record.group_id);
    if (index == null) continue;
    if (record.record_type_id == null) continue;
    if (!allowedTypeIds.has(record.record_type_id)) continue;
    if (!isMonthlyCashRecord(record)) continue;
    const effect = effectMap.get(record.record_type_id);
    if (effect !== '+' && effect !== '-') continue;

    const amount = expenseAmountForRecord(record, summaryMode, cashMode);
    const signedAmount = signedExpenseCents(effect, amount);

    const rawId =
      dimension === 'type'
        ? record.record_type_id
        : dimension === 'paymentType'
          ? record.payment_method_id != null
            ? paymentTypeByMethod?.get(record.payment_method_id) ?? null
            : null
          : dimension === 'category'
            ? record.category_id
            : record.payment_method_id;
    if (rawId == null) continue;
    const key = String(rawId);
    const label = names.get(rawId) ?? key;
    const row = rows.get(key) ?? {
      key,
      label,
      values: points.map(() => 0),
      total: 0,
      records: points.map(() => [] as EvolutionRecord[]),
    };
    row.values[index] += signedAmount;
    row.total += signedAmount;
    row.records[index].push(record);
    rows.set(key, row);
  }

  const sorted = [...rows.values()]
    .filter((row) => row.total > 0)
    .map((row) => {
      const values = row.values.map((value) => Math.max(0, value));
      return {
        ...row,
        values,
        total: values.reduce((total, value) => total + value, 0),
      };
    })
    .sort((left, right) => right.total - left.total);
  const max = sorted.reduce(
    (value, row) => Math.max(value, ...row.values),
    0
  );

  return {
    columns: points.map((point) => point.label),
    rows: sorted,
    max,
  };
};

export type TransferCategoryRow = {
  categoryId: number | null;
  label: string;
  count: number;
  cents: number;
  records: EvolutionRecord[];
};

/**
 * Transfers (`=`) grouped by category. They never enter the balance, but the
 * user can inspect their gross amount and open the underlying records.
 */
export const buildTransferCategories = ({
  records,
  groupIds,
  names,
  allowedTypeIds,
  recordTypes,
  uncategorizedLabel,
}: {
  records: readonly EvolutionRecord[];
  groupIds: ReadonlySet<number>;
  names: Map<number, string>;
  allowedTypeIds: ReadonlySet<number>;
  recordTypes: readonly EvolutionRecordType[];
  uncategorizedLabel: string;
}): TransferCategoryRow[] => {
  const effectMap = getEffectMap([...recordTypes]);
  const rows = new Map<string, TransferCategoryRow>();
  for (const record of records) {
    if (record.group_id == null || !groupIds.has(record.group_id)) continue;
    if (record.record_type_id == null) continue;
    if (!allowedTypeIds.has(record.record_type_id)) continue;
    if (!isMonthlyCashRecord(record)) continue;
    if (effectMap.get(record.record_type_id) !== '=') continue;
    const key = record.category_id == null ? 'none' : String(record.category_id);
    const row = rows.get(key) ?? {
      categoryId: record.category_id ?? null,
      label:
        record.category_id == null
          ? uncategorizedLabel
          : names.get(record.category_id) ?? String(record.category_id),
      count: 0,
      cents: 0,
      records: [],
    };
    row.count += 1;
    row.cents += record.own_amount_cents ?? record.amount ?? 0;
    row.records.push(record);
    rows.set(key, row);
  }
  return [...rows.values()].sort((left, right) => right.cents - left.cents);
};

export const buildTransferCategoriesChart = (
  rows: readonly TransferCategoryRow[],
  label: string
): ChartSpec | null => {
  if (rows.length === 0) return null;
  return {
    kind: 'bar',
    xAxis: { type: 'category', format: 'text' },
    yAxis: { format: 'money' },
    series: [
      {
        key: 'transfers',
        label,
        tone: 'primary',
        points: rows.map((row) => ({ x: row.label, y: row.cents })),
      },
    ],
  };
};
