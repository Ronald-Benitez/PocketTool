const DAY_MS = 24 * 60 * 60 * 1000;

export const startOfLocalDay = (value: number): number => {
  const date = new Date(value);
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
};

export const addDays = (value: number, days: number): number =>
  new Date(
    new Date(value).getFullYear(),
    new Date(value).getMonth(),
    new Date(value).getDate() + days
  ).getTime();

export const lastDayOfMonth = (year: number, month: number): number =>
  new Date(year, month + 1, 0).getDate();

/** Day of month clamped to the last day (31 → 30 in a 30-day month). */
export const clampDay = (year: number, month: number, day: number): number =>
  Math.max(1, Math.min(Math.floor(day), lastDayOfMonth(year, month)));

/** Calendar month index (year * 12 + month) used to detect paid occurrences. */
export const monthIndex = (value: number): number => {
  const date = new Date(value);
  return date.getFullYear() * 12 + date.getMonth();
};

export const currentMonthIndex = (now: number): number => monthIndex(now);

export type MonthlyOccurrenceInput = {
  now: number;
  day: number;
  hour: number;
  minute: number;
  /** How many monthly occurrences to generate. Defaults to 1. */
  count?: number;
  /** Inclusive lower bound (defaults to now). */
  from?: number;
};

export type MonthlyOccurrence = {
  /** Calendar month of the occurrence. */
  month: number;
  /** Local instant at the configured time. */
  date: number;
};

/**
 * Next monthly occurrences of a day at a fixed local time.
 *
 * The current month is included when its instant is still in the future;
 * otherwise the series starts next month. Days 29–31 clamp to the month's
 * last day. Noon is not used here because the caller fixes hour/minute.
 */
export const monthlyOccurrences = ({
  now,
  day,
  hour,
  minute,
  count = 1,
  from,
}: MonthlyOccurrenceInput): MonthlyOccurrence[] => {
  const lower = from ?? now;
  const base = new Date(lower);
  const results: MonthlyOccurrence[] = [];
  let year = base.getFullYear();
  let month = base.getMonth();
  let guard = 0;

  while (results.length < count && guard < 600) {
    guard += 1;
    const clamped = clampDay(year, month, day);
    const date = new Date(year, month, clamped, hour, minute, 0, 0).getTime();
    if (date >= lower) {
      results.push({ month: year * 12 + month, date });
    }
    month += 1;
    if (month > 11) {
      month = 0;
      year += 1;
    }
  }

  return results;
};

/** The instant `days` before a target date, keeping its local time. */
export const daysBefore = (date: number, days: number): number =>
  days <= 0 ? date : date - days * DAY_MS;

export const occurrencesBetween = (
  occurrences: readonly MonthlyOccurrence[],
  start: number,
  end: number
): MonthlyOccurrence[] =>
  occurrences.filter((item) => item.date >= start && item.date <= end);

export { DAY_MS };
