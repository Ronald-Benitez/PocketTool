import {
  buildSchedule,
  calculatePaymentCents,
  cardOutstandingCents,
  cardUtilization,
  monthsToAmortize,
  paymentDifferenceToFees,
  sharedAmount,
} from '../amortization';

describe('credit amortization', () => {
  it('calculates a zero-interest installment', () => {
    expect(
      calculatePaymentCents({
        principalCents: 120000,
        annualRateBps: 0,
        termMonths: 12,
      })
    ).toBe(10000);

    const schedule = buildSchedule({
      principalCents: 120000,
      annualRateBps: 0,
      termMonths: 12,
      firstPaymentDate: new Date(2026, 0, 1).getTime(),
    });
    expect(schedule.rows).toHaveLength(12);
    expect(schedule.totalPaidCents).toBe(120000);
    expect(schedule.rows[11].balanceCents).toBe(0);
  });

  it('calculates interest and a decreasing balance', () => {
    const payment = calculatePaymentCents({
      principalCents: 1000000,
      annualRateBps: 1200,
      termMonths: 12,
    });
    expect(payment).toBeGreaterThan(80000);
    expect(payment).toBeLessThan(100000);

    const schedule = buildSchedule({
      principalCents: 1000000,
      annualRateBps: 1200,
      termMonths: 12,
      firstPaymentDate: new Date(2026, 0, 1).getTime(),
    });
    expect(schedule.rows).toHaveLength(12);
    expect(schedule.totalInterestCents).toBeGreaterThan(0);
    expect(schedule.rows[11].balanceCents).toBe(0);
  });

  it('accounts for installments and capital already paid', () => {
    const schedule = buildSchedule({
      principalCents: 120000,
      annualRateBps: 0,
      termMonths: 12,
      paidInstallments: 4,
      capitalPaidCents: 20000,
      firstPaymentDate: new Date(2026, 0, 1).getTime(),
    });
    expect(schedule.rows).toHaveLength(8);
    expect(schedule.rows[0].balanceCents).toBe(60000 - schedule.rows[0].principalCents);
    expect(schedule.totalPaidCents).toBe(60000);
  });

  it('calculates how many months a fixed payment needs', () => {
    expect(
      monthsToAmortize({
        balanceCents: 120000,
        annualRateBps: 0,
        paymentCents: 8000,
      })
    ).toBe(15);
    expect(
      monthsToAmortize({
        balanceCents: 120000,
        annualRateBps: 0,
        paymentCents: 0,
      })
    ).toBe(0);
  });

  it('handles card utilization and shared payments', () => {
    expect(cardUtilization({ limitCents: 100000, usedCents: 25000 })).toEqual({
      limitCents: 100000,
      usedCents: 25000,
      availableCents: 75000,
      utilizationPercent: 25,
    });
    expect(cardUtilization({ limitCents: 0, usedCents: 145000 })).toEqual({
      limitCents: 0,
      usedCents: 145000,
      availableCents: 0,
      utilizationPercent: 0,
    });
    expect(sharedAmount({ amountCents: 10000, sharedPercent: 50 })).toBe(5000);
    expect(paymentDifferenceToFees({ expectedCents: 10000, paidCents: 11500 })).toBe(1500);
  });

  it('counts the current billing period in the outstanding balance', () => {
    // Previous statement 100, current period 40, payments 30, installments 10.
    expect(
      cardOutstandingCents({
        previousCents: 100000,
        currentCents: 40000,
        paymentsCents: 30000,
        installmentsCents: 10000,
      })
    ).toBe(120000);
  });

  it('applies an overpayment to the current period', () => {
    expect(
      cardOutstandingCents({
        previousCents: 100000,
        currentCents: 40000,
        paymentsCents: 120000,
      })
    ).toBe(20000);
    expect(
      cardOutstandingCents({
        previousCents: 100000,
        currentCents: 40000,
        paymentsCents: 500000,
      })
    ).toBe(0);
  });

  it('never returns a negative balance and ignores negative inputs', () => {
    expect(
      cardOutstandingCents({
        previousCents: 5000,
        currentCents: -1000,
        paymentsCents: -5000,
        installmentsCents: -200,
      })
    ).toBe(5000);
  });
});
