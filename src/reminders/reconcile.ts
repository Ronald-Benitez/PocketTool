import type { ReminderItem } from '@/src/domain/reminders/types';

export type ScheduledReminder = {
  /** Identifier returned by the platform scheduler. */
  id: string;
  /** Content + date fingerprint; a change forces rescheduling. */
  signature: string;
};

export type ReminderScheduleMap = Record<string, ScheduledReminder>;

export const reminderSignature = (item: ReminderItem): string =>
  [
    item.date,
    item.title,
    item.body,
    item.url,
    item.channelId,
    item.source,
  ].join('|');

export type ReconcileInput = {
  desired: readonly ReminderItem[];
  previous: ReminderScheduleMap;
};

export type ReconcilePlan = {
  cancel: ScheduledReminder[];
  schedule: ReminderItem[];
  next: ReminderScheduleMap;
};

/**
 * Pure reconciliation between the desired notifications and what is already
 * scheduled. Only identifiers stored in our own map are cancelled.
 */
export const planReminderReconcile = ({
  desired,
  previous,
}: ReconcileInput): ReconcilePlan => {
  const desiredByKey = new Map(desired.map((item) => [item.key, item]));
  const cancel: ScheduledReminder[] = [];
  const schedule: ReminderItem[] = [];
  const next: ReminderScheduleMap = {};

  for (const [key, scheduled] of Object.entries(previous)) {
    const item = desiredByKey.get(key);
    if (!item) {
      cancel.push(scheduled);
      continue;
    }
    if (scheduled.signature !== reminderSignature(item)) {
      cancel.push(scheduled);
      schedule.push(item);
      continue;
    }
    next[key] = scheduled;
  }

  for (const item of desired) {
    if (next[item.key]) continue;
    if (schedule.some((candidate) => candidate.key === item.key)) continue;
    schedule.push(item);
  }

  return { cancel, schedule, next };
};

/** Drops entries that no longer exist so the map does not grow forever. */
export const pruneScheduleMap = (
  map: ReminderScheduleMap,
  desired: readonly ReminderItem[]
): ReminderScheduleMap => {
  const keys = new Set(desired.map((item) => item.key));
  return Object.fromEntries(
    Object.entries(map).filter(([key]) => keys.has(key))
  );
};
