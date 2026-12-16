import type { ReminderSourceId } from '@/src/domain/reminders/types';

export type ReminderSourceSettings = {
  enabled: boolean;
  daysBefore: number;
};

export type ReminderSettings = {
  version: 1;
  enabled: boolean;
  hour: number;
  minute: number;
  showAmounts: boolean;
  sources: Record<ReminderSourceId, ReminderSourceSettings>;
};

export const REMINDER_DAY_OPTIONS = [0, 1, 2, 3, 7] as const;
export const REMINDER_SOURCE_IDS: ReminderSourceId[] = [
  'fixed',
  'financing',
  'cardCut',
  'cardPayment',
  'vehicle',
  'manual',
];

export const DEFAULT_REMINDER_SETTINGS: ReminderSettings = {
  version: 1,
  enabled: false,
  hour: 9,
  minute: 0,
  showAmounts: true,
  sources: {
    fixed: { enabled: true, daysBefore: 0 },
    financing: { enabled: true, daysBefore: 0 },
    cardCut: { enabled: true, daysBefore: 0 },
    cardPayment: { enabled: true, daysBefore: 0 },
    vehicle: { enabled: true, daysBefore: 0 },
    manual: { enabled: true, daysBefore: 0 },
  },
};

const isHour = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 23;

const isMinute = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 59;

const normalizeSource = (
  value: Partial<ReminderSourceSettings> | undefined,
  fallback: ReminderSourceSettings
): ReminderSourceSettings => ({
  enabled:
    typeof value?.enabled === 'boolean' ? value.enabled : fallback.enabled,
  daysBefore:
    typeof value?.daysBefore === 'number' &&
    (REMINDER_DAY_OPTIONS as readonly number[]).includes(value.daysBefore)
      ? value.daysBefore
      : fallback.daysBefore,
});

export const normalizeReminderSettings = (value: unknown): ReminderSettings => {
  if (!value || typeof value !== 'object') return DEFAULT_REMINDER_SETTINGS;
  const parsed = value as Partial<ReminderSettings>;
  const sources = (parsed.sources ?? {}) as Partial<
    Record<ReminderSourceId, Partial<ReminderSourceSettings>>
  >;

  return {
    version: 1,
    enabled:
      typeof parsed.enabled === 'boolean'
        ? parsed.enabled
        : DEFAULT_REMINDER_SETTINGS.enabled,
    hour: isHour(parsed.hour) ? parsed.hour : DEFAULT_REMINDER_SETTINGS.hour,
    minute: isMinute(parsed.minute)
      ? parsed.minute
      : DEFAULT_REMINDER_SETTINGS.minute,
    showAmounts:
      typeof parsed.showAmounts === 'boolean'
        ? parsed.showAmounts
        : DEFAULT_REMINDER_SETTINGS.showAmounts,
    sources: Object.fromEntries(
      REMINDER_SOURCE_IDS.map((id) => [
        id,
        normalizeSource(sources[id], DEFAULT_REMINDER_SETTINGS.sources[id]),
      ])
    ) as ReminderSettings['sources'],
  };
};
