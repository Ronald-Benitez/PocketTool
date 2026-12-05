import { bagTotalCents, normalizeBagDirection, signedBagAmountCents } from '../totals';

const item = (amount_cents: number, direction = 'add') => ({
  amount_cents,
  direction,
});

describe('bags totals', () => {
  it('sums and subtracts items', () => {
    expect(
      bagTotalCents([
        item(125_000),
        item(32_050, 'subtract'),
        item(200_000),
      ])
    ).toBe(292_950);
  });

  it('returns zero for an empty bag', () => {
    expect(bagTotalCents([])).toBe(0);
  });

  it('treats unknown directions as add', () => {
    expect(normalizeBagDirection('anything')).toBe('add');
    expect(signedBagAmountCents({ amount_cents: 500, direction: 'unknown' })).toBe(
      500
    );
  });

  it('always uses the absolute amount for the sign', () => {
    expect(
      signedBagAmountCents({ amount_cents: -500, direction: 'subtract' })
    ).toBe(-500);
  });

  it('handles large amounts without losing cents', () => {
    expect(
      bagTotalCents([item(1_000_000_00), item(1, 'subtract'), item(2)])
    ).toBe(100_000_001);
  });
});
