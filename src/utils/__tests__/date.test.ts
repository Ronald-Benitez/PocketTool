import { formatDate, formatDateTime } from '../date';

describe('date formatting', () => {
  const value = new Date(2026, 10, 29, 15, 4).getTime();

  it('follows the app language, not the device locale', () => {
    expect(formatDate(value, 'en')).toBe('11/29/2026');
    expect(formatDate(value, 'es')).toBe('29/11/2026');
  });

  it('formats month and year with the app language', () => {
    expect(formatDate(value, 'en', { month: 'short', year: 'numeric' })).toBe(
      'Nov 2026'
    );
    expect(formatDate(value, 'es', { month: 'short', year: 'numeric' })).toBe(
      'nov 2026'
    );
  });

  it('returns an empty string for invalid values', () => {
    expect(formatDate(null, 'es')).toBe('');
    expect(formatDate(Number.NaN, 'es')).toBe('');
    expect(formatDateTime(undefined, 'es')).toBe('');
  });
});
