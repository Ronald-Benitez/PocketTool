import { findMoneyMatches, hasMoneyMatches } from '../moneyText';

describe('moneyText', () => {
  it('finds a single formatted amount', () => {
    expect(findMoneyMatches('Total: $1,250.00')).toEqual([
      expect.objectContaining({ cents: 125_000, sign: 1 }),
    ]);
  });

  it('finds several amounts in the same text', () => {
    const matches = findMoneyMatches('$1,250.00 y $320.50');
    expect(matches.map((match) => match.cents)).toEqual([125_000, 32_050]);
  });

  it('detects a negative sign before or after the symbol', () => {
    expect(findMoneyMatches('−$240.00')[0]).toEqual(
      expect.objectContaining({ cents: 24_000, sign: -1 })
    );
    expect(findMoneyMatches('$-240.00')[0]).toEqual(
      expect.objectContaining({ cents: 24_000, sign: -1 })
    );
  });

  it('handles cents and thousands separators', () => {
    expect(findMoneyMatches('$0.50')[0].cents).toBe(50);
    expect(findMoneyMatches('$1.250,00')[0].cents).toBe(125_000);
  });

  it('ignores plain numbers and non-money text', () => {
    expect(findMoneyMatches('3 artículos · noviembre 2026')).toEqual([]);
    expect(findMoneyMatches('$')).toEqual([]);
    expect(hasMoneyMatches('sin importes')).toBe(false);
  });
});
