export type QuickRecordPayloadInput = {
  amountCents: number;
  name: string;
  recordTypeId: number;
  categoryId: number;
  paymentMethodId: number;
  date: number;
  groupId: number;
};

export type QuickRecordPayload = {
  date: number;
  group_id: number;
  record_name: string;
  record_type_id: number;
  amount: number;
  own_amount_cents: number;
  shared_amount_cents: number;
  paid_by_person_id: null;
  paid_scope: 'full';
  category_id: number;
  payment_method_id: number;
};

/**
 * Plain record created from quick capture: full amount paid by the user, no
 * sharing, no savings, no attached images. Mirrors the fields `AddItem` sends
 * for a simple record.
 */
export const buildQuickRecordPayload = (
  input: QuickRecordPayloadInput
): QuickRecordPayload => ({
  date: input.date,
  group_id: input.groupId,
  record_name: input.name.trim(),
  record_type_id: input.recordTypeId,
  amount: input.amountCents,
  own_amount_cents: input.amountCents,
  shared_amount_cents: 0,
  paid_by_person_id: null,
  paid_scope: 'full',
  category_id: input.categoryId,
  payment_method_id: input.paymentMethodId,
});
