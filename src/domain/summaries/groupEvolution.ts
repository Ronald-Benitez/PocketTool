import type { ChartSpec } from '@/src/domain/charts/types';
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

    for (const record of groupRecords) {
      if (record.record_type_id == null) continue;
      if (!allowedTypeIds.has(record.record_type_id)) continue;
      if (!isMonthlyCashRecord(record)) continue;
      const effect = effectMap.get(record.record_type_id);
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
    tone: 'primary' | 'success' | 'danger',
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

export const buildGroupTopCategories = ({
  records,
  groupIds,
  names,
  allowedTypeIds,
  recordTypes,
  summaryMode,
  cashMode,
  othersLabel,
  seriesLabel,
}: {
  records: readonly EvolutionRecord[];
  groupIds: ReadonlySet<number>;
  names: Map<number, string>;
  allowedTypeIds: ReadonlySet<number>;
  recordTypes: readonly EvolutionRecordType[];
  summaryMode: EvolutionSummaryMode;
  cashMode: boolean;
  othersLabel: string;
  seriesLabel: string;
}): ChartSpec | null => {
  const effectMap = new Map(
    recordTypes.flatMap((type) =>
      type.id === undefined ? [] : [[type.id, type.effect ?? ''] as const]
    )
  );
  const totals = new Map<number, number>();
  for (const record of records) {
    if (record.group_id == null || !groupIds.has(record.group_id)) continue;
    if (record.record_type_id == null) continue;
    if (!allowedTypeIds.has(record.record_type_id)) continue;
    if (!isMonthlyCashRecord(record)) continue;
    if (effectMap.get(record.record_type_id) !== '-') continue;
    if (record.category_id == null) continue;
    const amount = expenseAmountForRecord(record, summaryMode, cashMode);
    if (amount <= 0) continue;
    totals.set(record.category_id, (totals.get(record.category_id) ?? 0) + amount);
  }
  if (totals.size === 0) return null;
  const ranked = [...totals.entries()].sort((left, right) => right[1] - left[1]);
  const top = ranked.slice(0, 5);
  const rest = ranked.slice(5).reduce((total, [, cents]) => total + cents, 0);
  const points = top.map(([id, cents]) => ({
    x: names.get(id) ?? String(id),
    y: cents,
  }));
  if (rest > 0) points.push({ x: othersLabel, y: rest });
  return {
    kind: 'bar',
    xAxis: { type: 'category', format: 'text' },
    yAxis: { format: 'money' },
    series: [
      {
        key: 'expense',
        label: seriesLabel,
        tone: 'danger',
        points,
      },
    ],
  };
};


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

    const own = record.own_amount_cents ?? record.amount ?? 0;
    const sharedSnapshot = record.shared_amount_cents ?? 0;
    const paid = getRecordPaidByMeCents(record);
    const receivable = getRecordReceivableCents(record);
    const amount =
      effect === '+'
        ? own
        : cashMode
          ? paid
          : summaryMode === 'total'
            ? own + sharedSnapshot
            : summaryMode === 'shared'
              ? receivable
              : summaryMode === 'paid'
                ? paid
                : own;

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
    row.values[index] += amount;
    row.total += amount;
    row.records[index].push(record);
    rows.set(key, row);
  }

  const sorted = [...rows.values()]
    .filter((row) => row.total > 0)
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
