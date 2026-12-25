import { getMissingRecordFields, validateQuickRecord } from '../validate';

describe('getMissingRecordFields', () => {
  it('reports the shared required fields in form order', () => {
    expect(
      getMissingRecordFields({
        hasType: false,
        hasGroup: false,
        hasCategory: false,
        requiresPayment: true,
        hasPaymentMethod: false,
        isCreditPaymentType: true,
        hasToPayMethod: false,
        totalCents: 0,
        hasDate: false,
      })
    ).toEqual(['type', 'group', 'category', 'payment', 'toPay', 'amount', 'date']);
  });

  it('does not require payment fields when nothing is paid', () => {
    expect(
      getMissingRecordFields({
        hasType: true,
        hasGroup: true,
        hasCategory: true,
        requiresPayment: false,
        hasPaymentMethod: false,
        isCreditPaymentType: true,
        hasToPayMethod: false,
        totalCents: 0,
        hasDate: true,
      })
    ).toEqual(['amount']);
  });

  it('requires the card to pay only for card payments with an amount', () => {
    expect(
      getMissingRecordFields({
        hasType: true,
        hasGroup: true,
        hasCategory: true,
        requiresPayment: true,
        hasPaymentMethod: true,
        isCreditPaymentType: true,
        hasToPayMethod: false,
        totalCents: 5000,
        hasDate: true,
      })
    ).toEqual(['toPay']);
  });

  it('accepts a complete record', () => {
    expect(
      getMissingRecordFields({
        hasType: true,
        hasGroup: true,
        hasCategory: true,
        requiresPayment: true,
        hasPaymentMethod: true,
        isCreditPaymentType: false,
        hasToPayMethod: false,
        totalCents: 2000,
        hasDate: true,
      })
    ).toEqual([]);
  });
});

describe('validateQuickRecord', () => {
  const base = {
    recordTypeId: 2,
    categoryId: 10,
    paymentMethodId: 20,
    amountCents: 2000,
    date: 1,
    name: 'Super',
    warnings: [],
  };

  it('accepts a complete draft', () => {
    expect(validateQuickRecord(base, { paymentCreditTypeId: 5 })).toEqual({
      missing: [],
      handoffRequired: false,
      canSave: true,
    });
  });

  it('requires an active group and a name', () => {
    const result = validateQuickRecord(
      { ...base, name: '   ' },
      { hasGroup: false, paymentCreditTypeId: 5 }
    );
    expect(result.missing).toEqual(expect.arrayContaining(['group', 'name']));
    expect(result.canSave).toBe(false);
  });

  it('requires a category and payment method for a positive amount', () => {
    const result = validateQuickRecord(
      {
        ...base,
        categoryId: null,
        paymentMethodId: null,
      },
      { paymentCreditTypeId: 5 }
    );
    expect(result.missing).toEqual(
      expect.arrayContaining(['category', 'payment'])
    );
  });

  it('requires a positive amount', () => {
    const result = validateQuickRecord(
      { ...base, amountCents: null },
      { paymentCreditTypeId: 5 }
    );
    expect(result.missing).toEqual(expect.arrayContaining(['amount']));
  });
});
