import {
  currentMonthIndex,
  daysBefore,
  monthlyOccurrences,
} from './occurrences';
import type {
  CardReminderEvent,
  CardReminderInput,
  FinancingReminderInput,
  FixedReminderInput,
  ManualReminderInput,
  ReminderBuildOptions,
  ReminderItem,
  VehicleReminderInput,
} from './types';

export type ReminderLabels = {
  money: (cents: number) => string;
  dueToday: string;
  dueInDays: (days: number) => string;
  overdue: string;
  manualToday: (time: string) => string;
  manualTomorrow: (time: string) => string;
  cardCut: string;
  cardPayment: string;
};

const windowEnd = (now: number, days: number) =>
  now + days * 24 * 60 * 60 * 1000;

const variantKey = (
  source: string,
  id: number,
  kind: 'primary' | 'early',
  date: number
) => `${source}:${id}:${kind}:${date}`;

const earlyItem = (
  item: ReminderItem,
  options: ReminderBuildOptions,
  labels: ReminderLabels
): ReminderItem | null => {
  if (options.daysBefore <= 0) return null;
  const date = daysBefore(item.date, options.daysBefore);
  return {
    ...item,
    key: item.key.replace(':primary:', ':early:'),
    date,
    body:
      item.source === 'manual'
        ? item.body
        : labels.dueInDays(options.daysBefore),
  };
};

export const buildFixedItems = (
  rows: readonly FixedReminderInput[],
  options: ReminderBuildOptions,
  labels: ReminderLabels
): ReminderItem[] => {
  const items: ReminderItem[] = [];
  const end = windowEnd(options.now, options.windowDays);
  const paid = new Set<number>();

  for (const row of rows) {
    for (const month of row.paidMonths ?? []) paid.add(month);
    const occurrences = monthlyOccurrences({
      now: options.now,
      day: row.day,
      hour: options.hour,
      minute: options.minute,
      count: 3,
      from: options.now,
    });

    for (const occurrence of occurrences) {
      if (occurrence.date > end) break;
      if (paid.has(occurrence.month)) continue;
      const body =
        options.showAmounts && row.amountCents > 0
          ? labels.dueToday + ' · ' + labels.money(row.amountCents)
          : labels.dueToday;
      const item: ReminderItem = {
        key: variantKey('fixed', row.id, 'primary', occurrence.date),
        source: 'fixed',
        title: row.name,
        body,
        date: occurrence.date,
        url: '/(fixeds)',
        channelId: 'commitments',
      };
      items.push(item);
      const early = earlyItem(item, options, labels);
      if (early) items.push(early);
    }
  }

  return items;
};

export const buildFinancingItems = (
  rows: readonly FinancingReminderInput[],
  options: ReminderBuildOptions,
  labels: ReminderLabels
): ReminderItem[] => {
  const items: ReminderItem[] = [];
  const end = windowEnd(options.now, options.windowDays);

  for (const row of rows) {
    if (!row.active) continue;
    const reference = row.firstPaymentDate ?? options.now;
    const referenceDate = new Date(reference);
    const day = row.paymentDay ?? referenceDate.getDate();
    const skip = Math.max(0, row.paidInstallments ?? 0);
    const from = reference;

    const occurrences = monthlyOccurrences({
      now: options.now,
      day,
      hour: options.hour,
      minute: options.minute,
      count: skip + 36,
      from,
    }).slice(skip);

    for (const occurrence of occurrences) {
      if (occurrence.date > end) break;
      if (occurrence.date < options.now) continue;
      const body =
        options.showAmounts && row.paymentCents != null && row.paymentCents > 0
          ? labels.dueToday + ' · ' + labels.money(row.paymentCents)
          : labels.dueToday;
      const item: ReminderItem = {
        key: variantKey('financing', row.id, 'primary', occurrence.date),
        source: 'financing',
        title: row.name,
        body,
        date: occurrence.date,
        url: '/(fixeds)/FinancingsScreen',
        channelId: 'commitments',
      };
      items.push(item);
      const early = earlyItem(item, options, labels);
      if (early) items.push(early);
    }
  }

  return items;
};

export const buildCardItems = (
  rows: readonly CardReminderInput[],
  event: CardReminderEvent,
  options: ReminderBuildOptions,
  labels: ReminderLabels
): ReminderItem[] => {
  const items: ReminderItem[] = [];
  const end = windowEnd(options.now, options.windowDays);
  const source = event === 'cut' ? 'cardCut' : 'cardPayment';
  const eventLabel = event === 'cut' ? labels.cardCut : labels.cardPayment;

  for (const row of rows) {
    const day = event === 'cut' ? row.closingDay : row.paymentDay;
    if (day == null || day <= 0) continue;

    const occurrences = monthlyOccurrences({
      now: options.now,
      day,
      hour: options.hour,
      minute: options.minute,
      count: 2,
      from: options.now,
    });

    for (const occurrence of occurrences) {
      if (occurrence.date > end) break;
      if (occurrence.date < options.now) continue;
      const item: ReminderItem = {
        key: variantKey(source, row.id, 'primary', occurrence.date),
        source,
        title: `${row.name} · ${eventLabel}`,
        body: labels.dueToday,
        date: occurrence.date,
        url: '/(credits)',
        channelId: 'commitments',
      };
      items.push(item);
      const early = earlyItem(item, options, labels);
      if (early) items.push(early);
    }
  }

  return items;
};

export const buildVehicleItems = (
  rows: readonly VehicleReminderInput[],
  options: ReminderBuildOptions,
  labels: ReminderLabels
): ReminderItem[] => {
  const items: ReminderItem[] = [];
  const end = windowEnd(options.now, options.windowDays);

  for (const row of rows) {
    if (!row.active || row.dueDate == null) continue;
    const date = new Date(row.dueDate);
    date.setHours(options.hour, options.minute, 0, 0);
    const primaryDate = date.getTime();
    if (primaryDate < options.now || primaryDate > end) continue;

    const item: ReminderItem = {
      key: variantKey('vehicle', row.id, 'primary', primaryDate),
      source: 'vehicle',
      title: row.title,
      body: row.vehicleName
        ? labels.dueToday + ' · ' + row.vehicleName
        : labels.dueToday,
      date: primaryDate,
      url: '/(vehicle)/reminders',
      channelId: 'vehicle',
    };
    items.push(item);
    const early = earlyItem(item, options, labels);
    if (early) items.push(early);
  }

  return items;
};

const timeLabel = (date: Date) =>
  `${String(date.getHours()).padStart(2, '0')}:${String(
    date.getMinutes()
  ).padStart(2, '0')}`;

export const buildManualItems = (
  rows: readonly ManualReminderInput[],
  options: ReminderBuildOptions,
  labels: ReminderLabels
): ReminderItem[] => {
  const items: ReminderItem[] = [];
  const start = options.now;
  for (const row of rows) {
    if (row.dueAt < start) continue;
    const date = new Date(row.dueAt);
    const today = new Date(options.now);
    const isToday =
      date.getFullYear() === today.getFullYear() &&
      date.getMonth() === today.getMonth() &&
      date.getDate() === today.getDate();
    const body = isToday
      ? labels.manualToday(timeLabel(date))
      : labels.manualTomorrow(timeLabel(date));
    items.push({
      key: variantKey('manual', row.id, 'primary', row.dueAt),
      source: 'manual',
      title: row.title,
      body: row.notes ? body + ' · ' + row.notes.slice(0, 40) : body,
      date: row.dueAt,
      url: '/(reminders)',
      channelId: 'manual',
    });
  }
  return items;
};

export const fixedPaidMonths = (
  records: readonly { fixed_id?: number | null; date: number }[],
  fixedId: number
): number[] =>
  records
    .filter((record) => record.fixed_id === fixedId)
    .map((record) => currentMonthIndex(record.date));
