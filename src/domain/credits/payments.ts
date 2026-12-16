import type { FinancingScheduleRow } from './types';

export type ExtraChargeType = 'insurance' | 'fees';
export type FinancingExtraMode = 'reduce_term' | 'reduce_payment';

export type FinancingPaymentBreakdownInput = {
  amountCents: number;
  expectedCents: number;
  scheduledRow?: Pick<
    FinancingScheduleRow,
    'interestCents' | 'principalCents'
  > | null;
  extraCents?: number | null;
  extraMode?: FinancingExtraMode;
  extraChargeType?: ExtraChargeType;
};

export type FinancingPaymentBreakdownStatus =
  | 'ok'
  | 'amount_below_interest'
  | 'extra_exceeds_available';

export type FinancingPaymentBreakdown = {
  amountCents: number;
  principalCents: number;
  interestCents: number;
  insuranceCents: number;
  feesCents: number;
  extraPrincipalCents: number;
  extraReducePaymentCents: number;
  extraChargeCents: number;
  /** Money left after covering interest and the scheduled principal. */
  availableForExtraCents: number;
  status: FinancingPaymentBreakdownStatus;
};

/**
 * Splits the amount paid into interest, scheduled principal, one extra payment
 * and the difference charged as insurance or fees.
 *
 * The interest and the scheduled principal are covered first. The extra is
 * additional money: it must fit in what remains after the scheduled payment,
 * so it can never replace the principal of the period. The remainder above
 * all components is recorded as insurance/fees.
 */
export const buildPaymentBreakdown = ({
  amountCents,
  expectedCents,
  scheduledRow,
  extraCents,
  extraMode = 'reduce_term',
  extraChargeType = 'insurance',
}: FinancingPaymentBreakdownInput): FinancingPaymentBreakdown => {
  const amount = Math.max(0, Math.round(amountCents));
  const expected = Math.max(0, Math.round(expectedCents));
  const requestedExtra = Math.max(0, Math.round(extraCents ?? 0));

  const scheduledInterest = Math.max(0, scheduledRow?.interestCents ?? 0);
  const scheduledPrincipal = Math.max(
    0,
    scheduledRow?.principalCents ?? Math.max(0, expected - scheduledInterest)
  );

  const interest = Math.min(scheduledInterest, amount);
  const availableAfterInterest = Math.max(0, amount - interest);

  if (amount < scheduledInterest) {
    return {
      amountCents: amount,
      principalCents: 0,
      interestCents: interest,
      insuranceCents: 0,
      feesCents: 0,
      extraPrincipalCents: 0,
      extraReducePaymentCents: 0,
      extraChargeCents: 0,
      availableForExtraCents: 0,
      status: 'amount_below_interest',
    };
  }

  const principal = Math.min(scheduledPrincipal, availableAfterInterest);
  const availableForExtra = Math.max(0, availableAfterInterest - principal);

  if (requestedExtra > availableForExtra) {
    return {
      amountCents: amount,
      principalCents: principal,
      interestCents: interest,
      insuranceCents: 0,
      feesCents: 0,
      extraPrincipalCents: 0,
      extraReducePaymentCents: 0,
      extraChargeCents: 0,
      availableForExtraCents: availableForExtra,
      status: 'extra_exceeds_available',
    };
  }

  const extraCharge = Math.max(
    0,
    availableAfterInterest - principal - requestedExtra
  );

  return {
    amountCents: amount,
    principalCents: principal,
    interestCents: interest,
    insuranceCents: extraChargeType === 'insurance' ? extraCharge : 0,
    feesCents: extraChargeType === 'fees' ? extraCharge : 0,
    extraPrincipalCents: extraMode === 'reduce_term' ? requestedExtra : 0,
    extraReducePaymentCents: extraMode === 'reduce_payment' ? requestedExtra : 0,
    extraChargeCents: extraCharge,
    availableForExtraCents: availableForExtra,
    status: 'ok',
  };
};
