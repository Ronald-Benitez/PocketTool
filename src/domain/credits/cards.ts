import { isMonthlyCashRecord } from '../summaries/monthly';
import {
  summarizeFinancing,
  type FinancingAdjustmentInput,
  type FinancingPaymentInput,
  type FinancingSummaryInput,
} from './summary';

export type PaymentMethodLike = {
  is_credit_card?: boolean | number | null;
  closing_date?: number | null;
  visual_kind?: string | null;
};

export const isCreditCardPaymentMethod = (
  method?: PaymentMethodLike | null
) =>
  Boolean(
    method &&
      (method.is_credit_card === true ||
        method.is_credit_card === 1 ||
        (method.closing_date ?? 0) > 0 ||
        method.visual_kind === 'credit_card')
  );

export const hasCreditCardSavingConflict = ({
  savingId,
  paymentMethod,
}: {
  savingId?: number | null;
  paymentMethod?: PaymentMethodLike | null;
}) => savingId != null && isCreditCardPaymentMethod(paymentMethod);

export type CardInstallmentInput = FinancingSummaryInput & {
  kind: string;
  status?: string | null;
  payment_method_id?: number | null;
  FinancingPayments?: FinancingPaymentInput[] | null;
  FinancingAdjustments?: FinancingAdjustmentInput[] | null;
};

/**
 * Returns the pending balance of active 0% installment purchases grouped by
 * credit card. These purchases reserve part of the card limit even when they
 * are not regular card statements.
 */
export const cardInstallmentUsage = (
  financings: CardInstallmentInput[]
): Map<number, number> => {
  const usage = new Map<number, number>();

  for (const financing of financings) {
    if (
      financing.kind !== 'installment_purchase' ||
      financing.status !== 'active' ||
      !financing.payment_method_id
    ) {
      continue;
    }

    const summary = summarizeFinancing(
      financing,
      financing.FinancingPayments ?? [],
      financing.FinancingAdjustments ?? []
    );
    if (summary.effectiveRateBps !== 0) continue;
    const cardId = financing.payment_method_id;
    usage.set(cardId, (usage.get(cardId) ?? 0) + summary.balanceCents);
  }

  return usage;
};

export type CardChargeRecord = {
  saving_id?: number | null;
  paid_by_person_id?: number | null;
  payment_method_id?: number | null;
  amount?: number | null;
  own_amount_cents?: number | null;
  shared_amount_cents?: number | null;
  paid_scope?: string | null;
};

export type CardChargeBuckets = {
  own: number;
  shared: number;
  combined: number;
};

/**
 * Amount charged to each payment method by one group, using the same rules as
 * the billing period totals: monthly cash records without a third-party payer.
 */
export const groupCardChargesByMethod = (
  records: readonly CardChargeRecord[]
): Map<number, CardChargeBuckets> => {
  const map = new Map<number, CardChargeBuckets>();

  for (const record of records) {
    if (!isMonthlyCashRecord(record)) continue;
    if (record.paid_by_person_id != null) continue;
    const methodId = record.payment_method_id;
    if (methodId == null) continue;

    const own = record.own_amount_cents ?? record.amount ?? 0;
    const shared =
      record.paid_scope === 'own' ? 0 : (record.shared_amount_cents ?? 0);
    const entry = map.get(methodId) ?? { own: 0, shared: 0, combined: 0 };
    entry.own += own;
    entry.shared += shared;
    entry.combined += own + shared;
    map.set(methodId, entry);
  }

  return map;
};
