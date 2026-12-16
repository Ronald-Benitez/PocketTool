import { buildPaymentBreakdown } from '../payments';

const row = { interestCents: 2000, principalCents: 8000 };

describe('financing payment breakdown', () => {
  it('splits a matching payment into interest and principal', () => {
    const result = buildPaymentBreakdown({
      amountCents: 10000,
      expectedCents: 10000,
      scheduledRow: row,
    });
    expect(result).toMatchObject({
      principalCents: 8000,
      interestCents: 2000,
      extraChargeCents: 0,
      insuranceCents: 0,
      feesCents: 0,
      status: 'ok',
    });
    expect(
      result.interestCents +
        result.principalCents +
        result.extraPrincipalCents +
        result.extraReducePaymentCents +
        result.extraChargeCents
    ).toBe(result.amountCents);
  });

  it('records the difference above the scheduled payment as a charge', () => {
    const result = buildPaymentBreakdown({
      amountCents: 12000,
      expectedCents: 10000,
      scheduledRow: row,
    });
    expect(result).toMatchObject({
      interestCents: 2000,
      principalCents: 8000,
      extraChargeCents: 2000,
      insuranceCents: 2000,
    });
  });

  it('covers interest first and applies the extra to the selected strategy', () => {
    const result = buildPaymentBreakdown({
      amountCents: 15000,
      expectedCents: 10000,
      scheduledRow: row,
      extraCents: 5000,
      extraMode: 'reduce_term',
    });
    expect(result).toMatchObject({
      interestCents: 2000,
      principalCents: 8000,
      extraPrincipalCents: 5000,
      extraReducePaymentCents: 0,
      extraChargeCents: 0,
    });
    expect(
      result.interestCents +
        result.principalCents +
        result.extraPrincipalCents +
        result.extraChargeCents
    ).toBe(result.amountCents);
  });

  it('maps the extra to reduce payment when that strategy is chosen', () => {
    const result = buildPaymentBreakdown({
      amountCents: 15000,
      expectedCents: 10000,
      scheduledRow: row,
      extraCents: 5000,
      extraMode: 'reduce_payment',
    });
    expect(result.extraPrincipalCents).toBe(0);
    expect(result.extraReducePaymentCents).toBe(5000);
    expect(result.principalCents).toBe(8000);
  });

  it('rejects an extra above the money left after interest', () => {
    const result = buildPaymentBreakdown({
      amountCents: 10000,
      expectedCents: 10000,
      scheduledRow: row,
      extraCents: 5000,
    });
    expect(result.status).toBe('extra_exceeds_available');
    expect(result.availableForExtraCents).toBe(0);
    expect(result.extraPrincipalCents).toBe(0);
  });

  it('rejects a payment below the scheduled interest', () => {
    const result = buildPaymentBreakdown({
      amountCents: 1500,
      expectedCents: 10000,
      scheduledRow: row,
    });
    expect(result.status).toBe('amount_below_interest');
    expect(result.interestCents).toBe(1500);
    expect(result.principalCents).toBe(0);
  });

  it('does not let an extra consume the interest of the period', () => {
    const result = buildPaymentBreakdown({
      amountCents: 2000,
      expectedCents: 10000,
      scheduledRow: row,
      extraCents: 0,
    });
    expect(result).toMatchObject({
      interestCents: 2000,
      principalCents: 0,
      extraPrincipalCents: 0,
      status: 'ok',
    });
  });

  it('keeps the breakdown reconciled on a final short row', () => {
    const finalRow = { interestCents: 100, principalCents: 4900 };
    const result = buildPaymentBreakdown({
      amountCents: 5000,
      expectedCents: 5000,
      scheduledRow: finalRow,
    });
    expect(
      result.interestCents +
        result.principalCents +
        result.extraPrincipalCents +
        result.extraChargeCents
    ).toBe(5000);
  });
});
