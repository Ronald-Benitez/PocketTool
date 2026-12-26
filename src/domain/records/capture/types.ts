export type QuickRecordEffect = '+' | '-' | '=';

export type QuickRecordCatalogType = {
  id: number;
  name: string;
  effect: QuickRecordEffect;
};

export type QuickRecordCatalogCategory = {
  id: number;
  name: string;
};

export type QuickRecordCatalogPaymentMethod = {
  id: number;
  name: string;
  paymentTypeName?: string | null;
  isCreditCard?: boolean;
};

export type QuickRecordHistoryEntry = {
  name: string;
  amountCents: number;
  recordTypeId: number | null;
  categoryId: number | null;
  paymentMethodId: number | null;
  date?: number;
};

export type QuickRecordSuggestedField =
  | 'amount'
  | 'category'
  | 'paymentMethod';

export type QuickRecordCatalogs = {
  recordTypes: QuickRecordCatalogType[];
  categories: QuickRecordCatalogCategory[];
  paymentMethods: QuickRecordCatalogPaymentMethod[];
};

export type QuickRecordCandidate = {
  id: number;
  name: string;
};

export type QuickRecordWarningCode =
  | 'missingAmount'
  | 'multipleAmounts'
  | 'missingType'
  | 'creditPayment'
  | 'missingCategory'
  | 'ambiguousCategory'
  | 'missingPaymentMethod'
  | 'ambiguousPaymentMethod'
  | 'missingName';

export type QuickRecordWarning = {
  code: QuickRecordWarningCode;
  amountCents?: number;
  count?: number;
  candidates?: QuickRecordCandidate[];
};

export type QuickRecordConfidence = 'high' | 'medium' | 'low';

export type QuickRecordDraft = {
  amountCents: number | null;
  name: string;
  effect: QuickRecordEffect;
  recordTypeId: number | null;
  categoryId: number | null;
  categoryCandidates: QuickRecordCandidate[];
  paymentMethodId: number | null;
  paymentMethodCandidates: QuickRecordCandidate[];
  date: number;
  confidence: QuickRecordConfidence;
  warnings: QuickRecordWarning[];
  matchedTokens: string[];
  /** Fields filled from past-record habits rather than explicit text. */
  suggestedFields: QuickRecordSuggestedField[];
};

export type QuickRecordMissingField =
  | 'type'
  | 'group'
  | 'category'
  | 'payment'
  | 'amount'
  | 'date'
  | 'name';

export type ParseQuickRecordInput = {
  text: string;
  now: number;
  catalogs: QuickRecordCatalogs;
  paymentCreditTypeId?: number | null;
  history?: QuickRecordHistoryEntry[];
};
