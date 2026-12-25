import type { QuickRecordDraft, QuickRecordMissingField } from './types';

export type RecordBaseField =
  | 'type'
  | 'group'
  | 'category'
  | 'payment'
  | 'toPay'
  | 'amount'
  | 'date';

export type RecordBaseValidationInput = {
  hasType: boolean;
  hasGroup: boolean;
  hasCategory: boolean;
  requiresPayment: boolean;
  hasPaymentMethod: boolean;
  isCreditPaymentType: boolean;
  hasToPayMethod: boolean;
  totalCents: number;
  hasDate: boolean;
};

/**
 * Single source for the base required fields shared by the full record form
 * (`AddItem`) and the quick capture sheet.
 */
export const getMissingRecordFields = (
  input: RecordBaseValidationInput
): RecordBaseField[] => {
  const missing: RecordBaseField[] = [];
  if (!input.hasType) missing.push('type');
  if (!input.hasGroup) missing.push('group');
  if (!input.hasCategory) missing.push('category');
  if (input.requiresPayment && !input.hasPaymentMethod) missing.push('payment');
  if (
    input.requiresPayment &&
    input.isCreditPaymentType &&
    !input.hasToPayMethod
  ) {
    missing.push('toPay');
  }
  if (input.totalCents <= 0) missing.push('amount');
  if (!input.hasDate) missing.push('date');
  return missing;
};

export type QuickRecordValidation = {
  missing: QuickRecordMissingField[];
  handoffRequired: boolean;
  canSave: boolean;
};

export const validateQuickRecord = (
  draft: Pick<
    QuickRecordDraft,
    | 'recordTypeId'
    | 'categoryId'
    | 'paymentMethodId'
    | 'amountCents'
    | 'date'
    | 'name'
    | 'warnings'
  >,
  options: { hasGroup?: boolean; paymentCreditTypeId?: number | null } = {}
): QuickRecordValidation => {
  const handoffRequired = draft.warnings.some(
    (warning) => warning.code === 'creditPayment'
  );
  const missingBase = getMissingRecordFields({
    hasType: draft.recordTypeId != null,
    hasGroup: options.hasGroup ?? true,
    hasCategory: draft.categoryId != null,
    requiresPayment: (draft.amountCents ?? 0) > 0,
    hasPaymentMethod: draft.paymentMethodId != null,
    isCreditPaymentType:
      options.paymentCreditTypeId != null &&
      draft.recordTypeId === options.paymentCreditTypeId,
    hasToPayMethod: false,
    totalCents: draft.amountCents ?? 0,
    hasDate: draft.date > 0,
  });

  const missing: QuickRecordMissingField[] = [];
  for (const field of missingBase) {
    // Card payments are handed off to the full form, which owns "toPay".
    if (field === 'toPay') continue;
    missing.push(field);
  }
  if (!draft.name.trim()) missing.push('name');

  return {
    missing,
    handoffRequired,
    canSave: !handoffRequired && missing.length === 0,
  };
};
