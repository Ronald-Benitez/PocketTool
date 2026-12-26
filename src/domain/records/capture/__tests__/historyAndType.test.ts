import {
  parseQuickRecord,
  suggestTypeForPaymentMethod,
} from '../parseQuickRecord';
import type {
  QuickRecordCatalogs,
  QuickRecordHistoryEntry,
} from '../types';
import { validateQuickRecord } from '../validate';

const NOW = new Date(2026, 11, 25, 10, 24, 0).getTime();

/**
 * Mirrors a catalog with two expense types sharing effect '-'
 * (Debit expense / Credit expense) plus extra unused types, similar to a
 * customized user catalog. Names are generic, no personal data.
 */
const catalogs: QuickRecordCatalogs = {
  recordTypes: [
    { id: 1, name: 'Income', effect: '+' },
    { id: 2, name: 'Debit expense', effect: '-' },
    { id: 3, name: 'Transfer', effect: '=' },
    { id: 4, name: 'Credit expense', effect: '-' },
    { id: 5, name: 'Card payment', effect: '=' },
    { id: 6, name: 'Return', effect: '+' },
    { id: 8, name: 'Expense', effect: '-' },
    { id: 10, name: 'Credit expenses', effect: '=' },
    { id: 11, name: 'Payments', effect: '-' },
  ],
  categories: [
    { id: 10, name: 'Food' },
    { id: 11, name: 'Super' },
    { id: 12, name: 'Car' },
    { id: 13, name: 'Bus' },
  ],
  paymentMethods: [
    { id: 20, name: 'Bank Credit', paymentTypeName: 'Credit', isCreditCard: true },
    { id: 21, name: 'Cash', paymentTypeName: 'Debit', isCreditCard: false },
    { id: 22, name: 'Store Card', paymentTypeName: 'Credit', isCreditCard: true },
  ],
};

const historyFromPatterns = (
  count: number,
  row: Omit<QuickRecordHistoryEntry, 'name' | 'date'> & { name: string }
): QuickRecordHistoryEntry[] =>
  Array.from({ length: count }, () => ({ ...row, date: NOW }));

describe('record type resolution with multiple expense types', () => {
  it('picks Credit expense when a credit payment method is detected', () => {
    const draft = parseQuickRecord({
      text: '12 food bank credit', // not matching full name "Bank Credit"? it does!
      now: NOW,
      catalogs,
      paymentCreditTypeId: 5,
    });
    expect(draft.paymentMethodId).toBe(20);
    expect(draft.categoryId).toBe(10);
    expect(draft.recordTypeId).toBe(4);
    expect(draft.name).toBe('Food');
  });

  it('picks Credit expense for a partial credit card method name and keeps merchant name', () => {
    const draft = parseQuickRecord({
      text: 'Burger king 12 food bank credit',
      now: NOW,
      catalogs,
      paymentCreditTypeId: 5,
    });
    expect(draft.paymentMethodId).toBe(20);
    expect(draft.categoryId).toBe(10);
    expect(draft.amountCents).toBe(1200);
    expect(draft.recordTypeId).toBe(4);
    expect(draft.name).toBe('Burger King');
  });

  it('picks Debit expense for a debit/cash method even if credit type comes first in another catalog', () => {
    const draft = parseQuickRecord({
      text: '20 super cash',
      now: NOW,
      catalogs: {
        ...catalogs,
        // Put Credit expense BEFORE Debit expense to prove order no longer rules.
        recordTypes: [
          { id: 4, name: 'Credit expense', effect: '-' },
          { id: 2, name: 'Debit expense', effect: '-' },
          { id: 1, name: 'Income', effect: '+' },
        ],
      },
      paymentCreditTypeId: 5,
    });
    expect(draft.paymentMethodId).toBe(21);
    expect(draft.recordTypeId).toBe(2);
  });

  it('matches method historical profile even when payment type label is custom', () => {
    const customCatalogs: QuickRecordCatalogs = {
      ...catalogs,
      paymentMethods: [
        { id: 30, name: 'MiTarjeta Azul', paymentTypeName: 'Tarjeta', isCreditCard: false },
        { id: 31, name: 'Efectivo Bolsillo', paymentTypeName: 'Efectivo', isCreditCard: false },
      ],
    };
    const history = [
      ...historyFromPatterns(8, {
        name: 'cafe',
        amountCents: 300,
        recordTypeId: 4,
        categoryId: 10,
        paymentMethodId: 30,
      }),
      ...historyFromPatterns(8, {
        name: 'parking',
        amountCents: 50,
        recordTypeId: 2,
        categoryId: 12,
        paymentMethodId: 31,
      }),
    ];
    const creditDraft = parseQuickRecord({
      text: '15 cafe mi tarjeta azul',
      now: NOW,
      catalogs: customCatalogs,
      paymentCreditTypeId: 5,
      history,
    });
    expect(creditDraft.paymentMethodId).toBe(30);
    expect(creditDraft.recordTypeId).toBe(4);

    const cashDraft = parseQuickRecord({
      text: '1 parking efectivo bolsillo',
      now: NOW,
      catalogs: customCatalogs,
      paymentCreditTypeId: 5,
      history,
    });
    expect(cashDraft.paymentMethodId).toBe(31);
    expect(cashDraft.recordTypeId).toBe(2);
  });

  it('does not read "credito" inside a method name like "Fedecredito"', () => {
    const customCatalogs: QuickRecordCatalogs = {
      ...catalogs,
      paymentMethods: [
        { id: 8, name: 'Fedecredito', paymentTypeName: 'Credit', isCreditCard: true },
      ],
    };
    const draft = parseQuickRecord({
      text: '12 super fedecredito',
      now: NOW,
      catalogs: customCatalogs,
      paymentCreditTypeId: 5,
    });
    expect(draft.paymentMethodId).toBe(8);
    expect(draft.recordTypeId).toBe(4);
  });

  it('ignores unused generic types in favor of types used in history when no method is typed', () => {
    const history = [
      ...historyFromPatterns(20, {
        name: 'lunch',
        amountCents: 500,
        recordTypeId: 4,
        categoryId: 10,
        paymentMethodId: 22,
      }),
    ];
    const draft = parseQuickRecord({
      text: '15 random new merchant',
      now: NOW,
      catalogs,
      paymentCreditTypeId: 5,
      history,
    });
    // Credit expense has 20 historical uses; Debit expense and Expense have 0.
    expect(draft.recordTypeId).toBe(4);
  });

  it('picks Card payment type from config for card payment handoff without confusion with effect =', () => {
    const draft = parseQuickRecord({
      text: 'pague la tarjeta 50',
      now: NOW,
      catalogs,
      paymentCreditTypeId: 5,
    });
    expect(draft.recordTypeId).toBe(5);
    expect(draft.warnings).toContainEqual({ code: 'creditPayment' });
    expect(validateQuickRecord(draft, { paymentCreditTypeId: 5 }).handoffRequired).toBe(true);
  });

  it('updates suggested type when payment method chip changes', () => {
    expect(
      suggestTypeForPaymentMethod({
        paymentMethodId: 20,
        effect: '-',
        creditPayment: false,
        catalogs,
        paymentCreditTypeId: 5,
        history: [],
      })
    ).toBe(4);
    expect(
      suggestTypeForPaymentMethod({
        paymentMethodId: 21,
        effect: '-',
        creditPayment: false,
        catalogs,
        paymentCreditTypeId: 5,
        history: [],
      })
    ).toBe(2);
  });
});

describe('habit-based autocompletion from history', () => {
  const parkingHistory = [
    ...historyFromPatterns(8, {
      name: 'Parking',
      amountCents: 50,
      recordTypeId: 2,
      categoryId: 12,
      paymentMethodId: 21,
    }),
    ...historyFromPatterns(2, {
      name: 'Parking centro',
      amountCents: 200,
      recordTypeId: 4,
      categoryId: 12,
      paymentMethodId: 20,
    }),
  ];

  it('autocompletes "parking" with usual $0.50, Cash and Debit expense', () => {
    const draft = parseQuickRecord({
      text: 'parking',
      now: NOW,
      catalogs,
      paymentCreditTypeId: 5,
      history: parkingHistory,
    });
    expect(draft.name).toBe('Parking');
    expect(draft.amountCents).toBe(50);
    expect(draft.paymentMethodId).toBe(21);
    expect(draft.recordTypeId).toBe(2);
    expect(draft.categoryId).toBe(12);
    expect(draft.confidence).toBe('medium');
    expect(draft.suggestedFields).toEqual(
      expect.arrayContaining(['amount', 'paymentMethod', 'category'])
    );
    expect(draft.warnings).not.toContainEqual({ code: 'missingAmount' });
    expect(validateQuickRecord(draft, { paymentCreditTypeId: 5 }).canSave).toBe(true);
  });

  it('never overrides explicit amount or method in the phrase', () => {
    const draft = parseQuickRecord({
      text: 'parking 5 bank credit',
      now: NOW,
      catalogs,
      paymentCreditTypeId: 5,
      history: parkingHistory,
    });
    expect(draft.amountCents).toBe(500);
    expect(draft.paymentMethodId).toBe(20);
    expect(draft.recordTypeId).toBe(4);
    expect(draft.categoryId).toBe(12); // category still suggested from habit
    expect(draft.suggestedFields).toEqual(['category']);
  });

  it('breaks equal category counts by most recent, and offers candidates when split below 45%', () => {
    const tiedHistory = [
      {
        name: 'parking',
        amountCents: 50,
        recordTypeId: 2,
        categoryId: 12,
        paymentMethodId: 21,
        date: NOW - 1000,
      },
      ...historyFromPatterns(4, {
        name: 'parking',
        amountCents: 50,
        recordTypeId: 2,
        categoryId: 12,
        paymentMethodId: 21,
      }),
      ...historyFromPatterns(5, {
        name: 'parking',
        amountCents: 50,
        recordTypeId: 2,
        categoryId: 11,
        paymentMethodId: 21,
      }),
    ];
    const tieDraft = parseQuickRecord({
      text: 'parking',
      now: NOW,
      catalogs,
      paymentCreditTypeId: 5,
      history: tiedHistory,
    });
    // 5 vs 5 tie broken toward the most recent category (12).
    expect(tieDraft.categoryId).toBe(12);

    const splitHistory = [
      ...historyFromPatterns(3, {
        name: 'parking',
        amountCents: 50,
        recordTypeId: 2,
        categoryId: 12,
        paymentMethodId: 21,
      }),
      ...historyFromPatterns(4, {
        name: 'parking',
        amountCents: 50,
        recordTypeId: 2,
        categoryId: 11,
        paymentMethodId: 21,
      }),
      ...historyFromPatterns(3, {
        name: 'parking',
        amountCents: 50,
        recordTypeId: 2,
        categoryId: 13,
        paymentMethodId: 21,
      }),
    ];
    const draft = parseQuickRecord({
      text: 'parking',
      now: NOW,
      catalogs,
      paymentCreditTypeId: 5,
      history: splitHistory,
    });
    expect(draft.categoryId).toBeNull();
    expect(draft.categoryCandidates).toHaveLength(2);
    expect(draft.warnings.some((w) => w.code === 'ambiguousCategory')).toBe(true);
    expect(draft.warnings).not.toContainEqual({ code: 'missingPaymentMethod' });
  });

  it('does not match partial substrings like "pan" inside "empanada"', () => {
    const empanadaHistory = historyFromPatterns(10, {
      name: 'Empanada de pollo',
      amountCents: 350,
      recordTypeId: 2,
      categoryId: 10,
      paymentMethodId: 21,
    });
    const draft = parseQuickRecord({
      text: 'pan',
      now: NOW,
      catalogs,
      paymentCreditTypeId: 5,
      history: empanadaHistory,
    });
    expect(draft.suggestedFields).toEqual([]);
    expect(draft.amountCents).toBeNull();
  });

  it('requires at least 3 matching records before suggesting habits', () => {
    const sparse = parkingHistory.slice(0, 2);
    const draft = parseQuickRecord({
      text: 'parking',
      now: NOW,
      catalogs,
      paymentCreditTypeId: 5,
      history: sparse,
    });
    expect(draft.suggestedFields).toEqual([]);
    expect(draft.amountCents).toBeNull();
  });
});
