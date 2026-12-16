import {
  fromIsoDate,
  isValidIsoDate,
  isValidIsoDateTime,
  toIsoDate,
  toIsoDateTime,
} from '../dates';

describe('ai dates', () => {
  it('formats local dates without shifting the day', () => {
    const late = new Date(2026, 11, 5, 23, 30, 0, 0).getTime();
    const early = new Date(2026, 11, 5, 0, 1, 0, 0).getTime();
    expect(toIsoDate(late)).toBe('2026-12-05');
    expect(toIsoDate(early)).toBe('2026-12-05');
  });

  it('parses ISO dates as local midnight', () => {
    const expected = new Date(2026, 11, 5, 0, 0, 0, 0).getTime();
    expect(fromIsoDate('2026-12-05')).toBe(expected);
    expect(toIsoDate(expected)).toBe('2026-12-05');
  });

  it('accepts leap days and rejects impossible dates', () => {
    expect(isValidIsoDate('2024-02-29')).toBe(true);
    expect(isValidIsoDate('2026-02-29')).toBe(false);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('2026-13-01')).toBe(false);
    expect(isValidIsoDate('05/12/2026')).toBe(false);
    expect(() => fromIsoDate('2026-04-31')).toThrow();
  });

  it('formats and validates envelope datetimes', () => {
    const value = toIsoDateTime(Date.UTC(2026, 11, 5, 18, 0, 0, 0));
    expect(value).toBe('2026-12-05T18:00:00.000Z');
    expect(isValidIsoDateTime(value)).toBe(true);
    expect(isValidIsoDateTime('not a date')).toBe(false);
  });
});
