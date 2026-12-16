import { AiImportError } from '../errors';
import { centsToMoney, toCents } from '../money';

describe('ai money', () => {
  it('parses decimal strings and numbers', () => {
    expect(toCents('1250.00')).toBe(125_000);
    expect(toCents('1,250.00')).toBe(125_000);
    expect(toCents('1250,00')).toBe(125_000);
    expect(toCents('$ 12.50')).toBe(1_250);
    expect(toCents(12.5)).toBe(1_250);
    expect(toCents(0)).toBe(0);
  });

  it('rounds to the nearest cent', () => {
    expect(toCents('0.005')).toBe(1);
    expect(toCents('10.994')).toBe(1_099);
    expect(toCents(-1.235)).toBe(-124);
  });

  it('rejects malformed amounts', () => {
    expect(() => toCents('abc')).toThrow(AiImportError);
    expect(() => toCents('')).toThrow(AiImportError);
    expect(() => toCents(Number.NaN)).toThrow(AiImportError);
    expect(() => toCents(Number.POSITIVE_INFINITY)).toThrow(AiImportError);
    expect(() => toCents('12.3.4')).toThrow(AiImportError);
  });

  it('formats cents with two decimals', () => {
    expect(centsToMoney(125_000)).toBe('1250.00');
    expect(centsToMoney(0)).toBe('0.00');
    expect(centsToMoney(-125)).toBe('-1.25');
    expect(centsToMoney(1)).toBe('0.01');
  });
});
