import {
  formatDecimal,
  formatMoneyWithSymbolPrecision,
  trimTrailingZeros,
} from '..';

describe('decimal formatting', () => {
  it('keeps the requested precision when trim is off', () => {
    expect(formatDecimal(2.12, 6)).toBe('2.120000');
    expect(formatDecimal(2.12, 2)).toBe('2.12');
    expect(formatMoneyWithSymbolPrecision(212, 6)).toBe('$2.120000');
  });

  it('trims trailing zeros when requested', () => {
    expect(trimTrailingZeros('2.120000')).toBe('2.12');
    expect(trimTrailingZeros('2.000000')).toBe('2');
    expect(trimTrailingZeros('2.100000')).toBe('2.1');
    expect(trimTrailingZeros('120')).toBe('120');
    expect(formatDecimal(2.12, 6, true)).toBe('2.12');
    expect(formatDecimal(2, 6, true)).toBe('2');
    expect(formatMoneyWithSymbolPrecision(212, 6, true)).toBe('$2.12');
    expect(formatMoneyWithSymbolPrecision(200, 6, true)).toBe('$2');
  });

  it('handles missing and non-finite values', () => {
    expect(formatDecimal(null, 2)).toBe('—');
    expect(formatDecimal(Number.NaN, 2)).toBe('—');
    expect(formatMoneyWithSymbolPrecision(null, 2)).toBe('—');
  });
});
