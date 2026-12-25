import { buildQuickRecordPayload } from '../buildRecord';
import { parseQuickRecord } from '../parseQuickRecord';
import type { QuickRecordCatalogs } from '../types';
import { validateQuickRecord } from '../validate';

const NOW = new Date(2026, 11, 24, 19, 16, 0).getTime();

const catalogs: QuickRecordCatalogs = {
  recordTypes: [
    { id: 1, name: 'Income', effect: '+' },
    { id: 2, name: 'Expense', effect: '-' },
    { id: 3, name: 'Transfer', effect: '=' },
    { id: 4, name: 'Credit expenses', effect: '=' },
    { id: 5, name: 'Payments', effect: '-' },
  ],
  categories: [
    { id: 10, name: 'Groceries' },
    { id: 11, name: 'Gas' },
    { id: 12, name: 'Entertainment' },
    { id: 13, name: 'Utilities' },
    { id: 14, name: 'Rent' },
    { id: 15, name: 'Salary' },
  ],
  paymentMethods: [
    { id: 20, name: 'Visa', paymentTypeName: 'Credit' },
    { id: 21, name: 'MasterCard', paymentTypeName: 'Credit' },
    { id: 22, name: 'Cash', paymentTypeName: 'Debit' },
    { id: 23, name: 'Bank Transfer', paymentTypeName: 'Debit' },
  ],
};

const parse = (
  text: string,
  overrides: Partial<QuickRecordCatalogs> = {},
  paymentCreditTypeId: number | null = 5
) =>
  parseQuickRecord({
    text,
    now: NOW,
    catalogs: { ...catalogs, ...overrides },
    paymentCreditTypeId,
  });

describe('parseQuickRecord', () => {
  it('parses the canonical example "20 super visa"', () => {
    const draft = parse('20 super visa');
    expect(draft.amountCents).toBe(2000);
    expect(draft.name).toBe('Super');
    expect(draft.effect).toBe('-');
    expect(draft.recordTypeId).toBe(2);
    expect(draft.categoryId).toBe(10);
    expect(draft.paymentMethodId).toBe(20);
    expect(draft.confidence).toBe('high');
    expect(draft.warnings).toEqual([]);
    expect(draft.date).toBe(NOW);
    expect(validateQuickRecord(draft, { paymentCreditTypeId: 5 }).canSave).toBe(true);
  });

  it('accepts an explicit dollar sign and a reordered phrase', () => {
    expect(parse('$20 super visa').amountCents).toBe(2000);
    const reordered = parse('super visa 20');
    expect(reordered.amountCents).toBe(2000);
    expect(reordered.name).toBe('Super');
    expect(reordered.categoryId).toBe(10);
    expect(reordered.paymentMethodId).toBe(20);
  });

  it('understands spoken numbers in Spanish and English', () => {
    const spoken = parse('veinte dólares super visa');
    expect(spoken.amountCents).toBe(2000);
    expect(spoken.name).toBe('Super');
    const decimals = parse('veinte con cincuenta super visa');
    expect(decimals.amountCents).toBe(2050);
    const english = parse('twenty dollars groceries visa');
    expect(english.amountCents).toBe(2000);
    expect(english.categoryId).toBe(10);
  });

  it('extracts relative and explicit dates and keeps amounts apart from dates', () => {
    const yesterday = parse('ayer 15 gasolina efectivo');
    expect(yesterday.date).toBe(new Date(2026, 11, 23).getTime());
    expect(yesterday.amountCents).toBe(1500);
    expect(yesterday.categoryId).toBe(11);
    expect(yesterday.paymentMethodId).toBe(22);

    const explicit = parse('20 super visa 20/12/2026 30');
    expect(explicit.date).toBe(new Date(2026, 11, 20).getTime());
    expect(explicit.amountCents).toBe(2000);
    expect(explicit.warnings).toContainEqual({
      code: 'multipleAmounts',
      amountCents: 2000,
      count: 2,
    });
    expect(explicit.confidence).toBe('medium');
  });

  it('ignores card endings and percentages', () => {
    expect(parse('tarjeta termina 1234 20 super visa').amountCents).toBe(2000);
    expect(parse('visa *1234 20 super').amountCents).toBe(2000);
    expect(parse('20 super visa 15% descuento').amountCents).toBe(2000);
  });

  it('accepts decimal comma and thousands separators', () => {
    const draft = parse('1.234,56 mercado efectivo');
    expect(draft.amountCents).toBe(123456);
    expect(draft.categoryId).toBe(10);
    expect(draft.paymentMethodId).toBe(22);
  });

  it('detects income and selects the income record type', () => {
    const draft = parse('ingreso 100 salario');
    expect(draft.amountCents).toBe(10000);
    expect(draft.effect).toBe('+');
    expect(draft.recordTypeId).toBe(1);
    expect(draft.categoryId).toBe(15);
  });

  it('detects transfers and selects a non-credit transfer type', () => {
    const draft = parse('transferí 50 a ahorro');
    expect(draft.amountCents).toBe(5000);
    expect(draft.effect).toBe('=');
    expect(draft.recordTypeId).toBe(3);
  });

  it('flags card payments for the full form handoff', () => {
    const draft = parse('pagué la tarjeta visa 50');
    expect(draft.amountCents).toBe(5000);
    expect(draft.effect).toBe('-');
    expect(draft.recordTypeId).toBe(5);
    expect(draft.warnings).toContainEqual({ code: 'creditPayment' });
    const validation = validateQuickRecord(draft, { paymentCreditTypeId: 5 });
    expect(validation.handoffRequired).toBe(true);
    expect(validation.canSave).toBe(false);
  });

  it('normalizes accents and matches category aliases', () => {
    const draft = parse('20 Súper Mercado');
    expect(draft.name).toBe('Super Mercado');
    expect(draft.categoryId).toBe(10);
  });

  it('does not guess when two categories tie', () => {
    const draft = parse('20 super visa', {
      categories: [
        { id: 10, name: 'Groceries' },
        { id: 16, name: 'Supermercado' },
      ],
    });
    expect(draft.categoryId).toBeNull();
    expect(draft.categoryCandidates).toHaveLength(2);
    expect(draft.warnings).toContainEqual({
      code: 'ambiguousCategory',
      candidates: [
        { id: 10, name: 'Groceries' },
        { id: 16, name: 'Supermercado' },
      ],
    });
    expect(draft.confidence).toBe('medium');
    expect(
      validateQuickRecord(draft, { paymentCreditTypeId: 5 }).missing
    ).toContain('category');
  });

  it('does not guess when two payment methods tie by alias', () => {
    const draft = parse('20 super tarjeta');
    expect(draft.paymentMethodId).toBeNull();
    expect(draft.paymentMethodCandidates).toHaveLength(2);
    expect(draft.warnings).toContainEqual({
      code: 'ambiguousPaymentMethod',
      candidates: [
        { id: 20, name: 'Visa' },
        { id: 21, name: 'MasterCard' },
      ],
    });
  });

  it('matches English catalog names', () => {
    const draft = parse('20 groceries visa');
    expect(draft.amountCents).toBe(2000);
    expect(draft.categoryId).toBe(10);
    expect(draft.paymentMethodId).toBe(20);
  });

  it('keeps missing fields visible instead of inventing data', () => {
    const noAmount = parse('super visa');
    expect(noAmount.amountCents).toBeNull();
    expect(noAmount.warnings).toContainEqual({ code: 'missingAmount' });
    expect(noAmount.confidence).toBe('low');
    expect(
      validateQuickRecord(noAmount, { paymentCreditTypeId: 5 }).missing
    ).toEqual(
      expect.arrayContaining(['amount'])
    );

    const zero = parse('0 super visa');
    expect(zero.amountCents).toBeNull();
    expect(zero.warnings).toContainEqual({ code: 'missingAmount' });

    const unknown = parse('20 zzzzz');
    expect(unknown.categoryId).toBeNull();
    expect(unknown.paymentMethodId).toBeNull();
    expect(unknown.warnings).toEqual(
      expect.arrayContaining([
        { code: 'missingCategory' },
        { code: 'missingPaymentMethod' },
      ])
    );
  });

  it('returns a low confidence draft for empty text', () => {
    const draft = parse('   ');
    expect(draft.amountCents).toBeNull();
    expect(draft.name).toBe('');
    expect(draft.confidence).toBe('low');
    expect(draft.warnings.map((warning) => warning.code)).toEqual([
      'missingAmount',
      'missingType',
      'missingCategory',
      'missingPaymentMethod',
      'missingName',
    ]);
    expect(validateQuickRecord(draft).canSave).toBe(false);
  });

  it('handles huge amounts without losing precision to NaN', () => {
    const draft = parse('999999999 super visa');
    expect(draft.amountCents).toBe(99999999900);
    expect(Number.isFinite(draft.amountCents ?? NaN)).toBe(true);
  });
});

describe('buildQuickRecordPayload', () => {
  it('builds a plain record with full paid scope and no sharing', () => {
    expect(
      buildQuickRecordPayload({
        amountCents: 2000,
        name: '  Super  ',
        recordTypeId: 2,
        categoryId: 10,
        paymentMethodId: 20,
        date: NOW,
        groupId: 7,
      })
    ).toEqual({
      date: NOW,
      group_id: 7,
      record_name: 'Super',
      record_type_id: 2,
      amount: 2000,
      own_amount_cents: 2000,
      shared_amount_cents: 0,
      paid_by_person_id: null,
      paid_scope: 'full',
      category_id: 10,
      payment_method_id: 20,
    });
  });
});
