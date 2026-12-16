import { summarizeFinancing } from '../summary';

const base = {
  financed_cents: 120000,
  annual_rate_bps: 0,
  term_months: 12,
  first_payment_date: new Date(2026, 0, 1).getTime(),
};

describe('financing summary', () => {
  it('summarizes a zero-interest financing', () => {
    const summary = summarizeFinancing(base, []);
    expect(summary.balanceCents).toBe(120000);
    expect(summary.monthlyPaymentCents).toBe(10000);
    expect(summary.sharedPaymentCents).toBe(0);
    expect(summary.paidInstallments).toBe(0);
    expect(summary.monthsRemaining).toBe(12);
  });

  it('shortens the term for extra principal and lowers the payment for extra to reduce payment', () => {
    const reduceTerm = summarizeFinancing(base, [
      {
        principal_cents: 10000,
        interest_cents: 0,
        extra_principal_cents: 20000,
      },
    ]);
    const reducePayment = summarizeFinancing(base, [
      {
        principal_cents: 10000,
        interest_cents: 0,
        extra_reduce_payment_cents: 20000,
      },
    ]);

    expect(reduceTerm.balanceCents).toBe(90000);
    expect(reduceTerm.monthlyPaymentCents).toBe(10000);
    expect(reduceTerm.monthsRemaining).toBe(9);

    expect(reducePayment.balanceCents).toBe(90000);
    expect(reducePayment.monthlyPaymentCents).toBe(8182);
    expect(reducePayment.monthsRemaining).toBe(11);
  });

  it('accounts for prior installments, capital and shared percentage', () => {
    const summary = summarizeFinancing(
      {
        ...base,
        paid_installments_before_app: 4,
        capital_paid_before_app_cents: 20000,
        is_shared: 1,
        shared_percent: 50,
      },
      []
    );
    expect(summary.balanceCents).toBe(60000);
    expect(summary.monthlyPaymentCents).toBe(7500);
    expect(summary.sharedPaymentCents).toBe(3750);
    expect(summary.monthsRemaining).toBe(8);
    expect(summary.paidInstallments).toBe(4);
  });

  it('keeps the amortization payment when the agreed payment is higher', () => {
    const summary = summarizeFinancing(
      { ...base, payment_cents: 12000 },
      []
    );
    expect(summary.monthlyPaymentCents).toBe(12000);
    expect(summary.scheduledPaymentCents).toBe(10000);
    expect(summary.monthsRemaining).toBe(12);
  });

  it('extends the term when the agreed payment is lower', () => {
    const summary = summarizeFinancing(
      { ...base, payment_cents: 8000 },
      []
    );
    expect(summary.monthlyPaymentCents).toBe(8000);
    expect(summary.scheduledPaymentCents).toBe(10000);
    expect(summary.monthsRemaining).toBe(15);
  });

  it('totals principal, interest, insurance and fees paid', () => {
    const summary = summarizeFinancing(base, [
      {
        principal_cents: 9000,
        interest_cents: 1000,
        insurance_cents: 500,
        fees_cents: 0,
      },
      {
        principal_cents: 9500,
        interest_cents: 500,
        insurance_cents: 0,
        fees_cents: 200,
      },
    ]);

    expect(summary.paidPrincipalCents).toBe(18500);
    expect(summary.paidInterestCents).toBe(1500);
    expect(summary.paidInsuranceCents).toBe(500);
    expect(summary.paidFeesCents).toBe(200);
  });

  it('applies a refinancing rate and remaining term', () => {
    const summary = summarizeFinancing(
      {
        ...base,
        paid_installments_before_app: 4,
        capital_paid_before_app_cents: 20000,
      },
      [],
      [
        {
          date: new Date(2026, 4, 1).getTime(),
          kind: 'refinance',
          new_annual_rate_bps: 1200,
          new_term_months: 8,
        },
      ]
    );

    expect(summary.balanceCents).toBe(60000);
    expect(summary.effectiveRateBps).toBe(1200);
    expect(summary.remainingTermMonths).toBe(8);
    expect(summary.monthlyPaymentCents).toBeGreaterThan(7500);
    expect(summary.totalInterestCents).toBeGreaterThan(0);
    expect(summary.adjustment?.kind).toBe('refinance');
  });

  it('combines consecutive adjustments without losing earlier changes', () => {
    const summary = summarizeFinancing(
      base,
      [],
      [
        {
          date: new Date(2026, 4, 1).getTime(),
          kind: 'rate_change',
          new_annual_rate_bps: 1200,
        },
        {
          date: new Date(2026, 5, 1).getTime(),
          kind: 'payment_change',
          new_payment_cents: 20000,
        },
      ]
    );

    expect(summary.effectiveRateBps).toBe(1200);
    expect(summary.monthlyPaymentCents).toBe(20000);
    expect(summary.adjustment?.kind).toBe('payment_change');
  });

  it('respects a fixed payment from an adjustment', () => {
    const summary = summarizeFinancing(base, [], [
      {
        date: new Date(2026, 4, 1).getTime(),
        kind: 'payment_change',
        new_payment_cents: 20000,
      },
    ]);

    expect(summary.monthlyPaymentCents).toBe(20000);
    expect(summary.scheduledPaymentCents).toBe(10000);
    expect(summary.monthsRemaining).toBe(12);
  });
});
