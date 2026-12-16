import {
  clampDay,
  lastDayOfMonth,
  monthIndex,
  monthlyOccurrences,
} from '../occurrences';

const at = (y: number, m: number, d: number, h = 9, min = 0) =>
  new Date(y, m, d, h, min, 0, 0).getTime();

describe('reminder occurrences', () => {
  it('returns the next occurrence of the day this month', () => {
    const result = monthlyOccurrences({
      now: at(2026, 11, 1, 8),
      day: 5,
      hour: 9,
      minute: 0,
    });
    expect(result).toHaveLength(1);
    expect(result[0].date).toBe(at(2026, 11, 5));
  });

  it('skips to next month when the day is in the past', () => {
    const result = monthlyOccurrences({
      now: at(2026, 11, 10, 8),
      day: 5,
      hour: 9,
      minute: 0,
    });
    expect(result[0].date).toBe(at(2027, 0, 5));
  });

  it('clamps day 31 to the last day of short months', () => {
    expect(lastDayOfMonth(2027, 3)).toBe(30);
    expect(clampDay(2027, 3, 31)).toBe(30);
    const result = monthlyOccurrences({
      now: at(2027, 3, 1, 0),
      day: 31,
      hour: 9,
      minute: 0,
      count: 2,
    });
    expect(result[0].date).toBe(at(2027, 3, 30));
    expect(result[1].date).toBe(at(2027, 4, 31));
  });

  it('crosses the year boundary', () => {
    const result = monthlyOccurrences({
      now: at(2026, 11, 20, 0),
      day: 2,
      hour: 9,
      minute: 0,
      count: 2,
    });
    expect(result[0].date).toBe(at(2027, 0, 2));
  });

  it('respects the from bound and the requested count', () => {
    const from = at(2027, 0, 1);
    const result = monthlyOccurrences({
      now: at(2026, 11, 1),
      day: 1,
      hour: 9,
      minute: 0,
      count: 3,
      from,
    });
    expect(result.map((item) => item.date)).toEqual([
      at(2027, 0, 1),
      at(2027, 1, 1),
      at(2027, 2, 1),
    ]);
  });

  it('computes a stable month index', () => {
    expect(monthIndex(at(2026, 0, 15))).toBe(2026 * 12);
    expect(monthIndex(at(2026, 11, 31))).toBe(2026 * 12 + 11);
  });
});
