import type { ReminderItem } from './types';

export type ReminderPlanLimits = {
  /** Inclusive lower bound for scheduled instants. */
  start: number;
  /** Inclusive upper bound. */
  end: number;
  /** Maximum number of scheduled notifications. */
  maxCount: number;
};

const isBefore = (a: ReminderItem, b: ReminderItem) =>
  a.date - b.date || a.key.localeCompare(b.key);

/**
 * Builds the notification plan: deduplicates keys, drops items outside the
 * window and keeps the closest ones when the cap is reached.
 *
 * Items flagged as `primary` (the same-day notice) win over advance notices at
 * the same distance, so the cap never discards the most useful reminder.
 */
export const buildReminderPlan = (
  items: readonly ReminderItem[],
  limits: ReminderPlanLimits,
  isPrimary: (item: ReminderItem) => boolean = () => true
): ReminderItem[] => {
  const byKey = new Map<string, ReminderItem>();
  for (const item of items) {
    if (!Number.isFinite(item.date)) continue;
    if (item.date < limits.start || item.date > limits.end) continue;
    const existing = byKey.get(item.key);
    if (!existing || item.date < existing.date) byKey.set(item.key, item);
  }

  return [...byKey.values()]
    .sort((a, b) => {
      const primaryDiff = Number(isPrimary(b)) - Number(isPrimary(a));
      return primaryDiff || isBefore(a, b);
    })
    .slice(0, Math.max(0, limits.maxCount))
    .sort(isBefore);
};
