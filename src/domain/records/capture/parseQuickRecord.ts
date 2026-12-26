import { parseMoneyToCents } from '@/src/utils';
import { findMoneyMatches } from '@/src/utils/moneyText';

import { extractDate } from './dates';
import {
  analyzeConceptHistory,
  buildMethodTypeProfiles,
  buildTypeUsageCounts,
  type ConceptHistoryStats,
  type MethodTypeProfile,
} from './history';
import {
  CATEGORY_ALIAS_GROUPS,
  PAYMENT_ALIAS_GROUPS,
  findCatalogMatch,
  type MatchOption,
} from './matching';
import {
  capitalizeWords,
  collapseSpaces,
  normalizeText,
  tokenize,
} from './normalize';
import { replaceSpokenNumbers } from './numberWords';
import type {
  ParseQuickRecordInput,
  QuickRecordCatalogs,
  QuickRecordHistoryEntry,
  QuickRecordCatalogType,
  QuickRecordDraft,
  QuickRecordEffect,
  QuickRecordSuggestedField,
  QuickRecordWarning,
} from './types';

const CURRENCY_WORDS = new Set([
  'dolar',
  'dolares',
  'dollar',
  'dollars',
  'peso',
  'pesos',
  'usd',
  'eur',
  'euro',
  'euros',
  'centavo',
  'centavos',
  'cent',
  'cents',
  'moneda',
  'currency',
]);

const VERB_WORDS = new Set([
  'pague',
  'pago',
  'compre',
  'compra',
  'gaste',
  'gasto',
  'ingrese',
  'ingreso',
  'ingresos',
  'recibi',
  'recibo',
  'cobre',
  'cobro',
  'transferi',
  'transferencia',
  'mande',
  'envie',
  'salario',
  'sueldo',
  'venta',
  'gane',
  'income',
  'expense',
  'paid',
  'bought',
  'spent',
  'received',
  'sold',
  'sale',
  'transfer',
  'deposit',
  'refund',
  'reembolso',
  'bonus',
]);

const STOP_WORDS = new Set([
  'de',
  'del',
  'en',
  'con',
  'por',
  'para',
  'a',
  'al',
  'el',
  'la',
  'los',
  'las',
  'un',
  'una',
  'unos',
  'unas',
  'y',
  'e',
  'o',
  'que',
  'mi',
  'mis',
  'the',
  'for',
  'on',
  'at',
  'with',
  'from',
  'to',
  'of',
  'in',
  'and',
  'or',
  'my',
  'me',
  'se',
  'lo',
  'le',
  'les',
  'nos',
  'su',
  'sus',
]);

const INCOME_PATTERN =
  /\b(ingreso|ingresos|salario|sueldo|me pagaron|me pago|cobre|recibi|recibo|venta|gane|income|salary|paycheck|deposit|refund|reembolso|bonus)\b/;
const TRANSFER_PATTERN =
  /\b(transferi|transferencia|transfiero|pase a|movi a|transfer|moved to|sent to)\b/;
const CREDIT_PAYMENT_VERB =
  /\b(pague|pago|abono|cuota|amortizacion|payment)\b/;
const CARD_WORD = /\b(tarjeta|card)\b/;
const CREDIT_WORD = /\b(tarjeta|credito|credit)\b/;

const GENERIC_CARD_PAYMENT_NAME =
  /^(payments?|pagos?|card payment|pago de tarjeta|credit expenses)$/;

const emptyDraft = (now: number): QuickRecordDraft => ({
  amountCents: null,
  name: '',
  effect: '-',
  recordTypeId: null,
  categoryId: null,
  categoryCandidates: [],
  paymentMethodId: null,
  paymentMethodCandidates: [],
  date: now,
  confidence: 'low',
  warnings: [
    { code: 'missingAmount' },
    { code: 'missingType' },
    { code: 'missingCategory' },
    { code: 'missingPaymentMethod' },
    { code: 'missingName' },
  ],
  matchedTokens: [],
  suggestedFields: [],
});

const removeSubstring = (source: string, needle: string): string => {
  if (!needle) return source;
  return source.split(needle).join(' ');
};

type AmountExtraction = {
  amountCents: number | null;
  warnings: QuickRecordWarning[];
  working: string;
};

const extractAmount = (working: string): AmountExtraction => {
  const moneyMatches = findMoneyMatches(working).filter(
    (match) => match.cents > 0
  );
  if (moneyMatches.length > 0) {
    let cleaned = working;
    for (const match of [...moneyMatches].sort((a, b) => b.index - a.index)) {
      cleaned =
        cleaned.slice(0, match.index) +
        ' ' +
        cleaned.slice(match.index + match.raw.length);
    }
    const first = moneyMatches[0];
    return {
      amountCents: first.cents,
      warnings:
        moneyMatches.length > 1
          ? [
              {
                code: 'multipleAmounts',
                amountCents: first.cents,
                count: moneyMatches.length,
              },
            ]
          : [],
      working: cleaned,
    };
  }

  const masked = working
    .replace(/\*+\s*\d{2,4}/g, ' ')
    .replace(/\b(?:x{2,}|xx+)\s*\d{2,4}\b/g, ' ');

  const numberPattern =
    /\b(\d{1,3}(?:[.,]\d{3})+(?:[.,]\d{1,2})?|\d+(?:[.,]\d{1,2})?)\b/g;
  const candidates: {
    raw: string;
    index: number;
    end: number;
    cents: number;
  }[] = [];

  let match: RegExpExecArray | null;
  while ((match = numberPattern.exec(masked))) {
    const raw = match[1];
    const before = masked.slice(Math.max(0, match.index - 24), match.index);
    const after = masked.slice(
      match.index + match[0].length,
      match.index + match[0].length + 12
    );

    if (/^\s*%/.test(after) || /^\s*por\s+ciento\b/.test(after)) continue;
    if (
      /\b(termina|terminan|final|finaliza|terminacion|ultimos|ending|ends|digito|digitos)\s*(en\s+|in\s+)?$/.test(
        before
      )
    ) {
      continue;
    }
    if (/[*#]\s*$/.test(before)) continue;

    const numeric = Number(raw.replace(/,/g, ''));
    if (
      raw.length === 4 &&
      Number.isInteger(numeric) &&
      numeric >= 1900 &&
      numeric <= 2100
    ) {
      continue;
    }

    const cents = parseMoneyToCents(raw);
    if (!Number.isFinite(cents) || cents <= 0) continue;
    candidates.push({
      raw,
      index: match.index,
      end: match.index + match[0].length,
      cents,
    });
  }

  if (candidates.length === 0) {
    return {
      amountCents: null,
      warnings: [{ code: 'missingAmount' }],
      working,
    };
  }

  const first = candidates[0];
  let cleaned = masked;
  for (const candidate of [...candidates].sort((a, b) => b.index - a.index)) {
    cleaned =
      cleaned.slice(0, candidate.index) +
      ' ' +
      cleaned.slice(candidate.end);
  }

  return {
    amountCents: first.cents,
    warnings:
      candidates.length > 1
        ? [
            {
              code: 'multipleAmounts',
              amountCents: first.cents,
              count: candidates.length,
            },
          ]
        : [],
    working: cleaned,
  };
};

const nameTokensOf = (name: string): string[] => tokenize(normalizeText(name));

const hasAnyToken = (tokens: string[], candidates: string[]): boolean =>
  tokens.some((token) => candidates.includes(token));

const hasSequence = (haystack: string[], needle: string[]): boolean => {
  if (needle.length === 0 || haystack.length < needle.length) return false;
  for (let index = 0; index <= haystack.length - needle.length; index += 1) {
    if (needle.every((token, offset) => haystack[index + offset] === token)) {
      return true;
    }
  }
  return false;
};

const findExplicitTypeMatch = (
  inputTokens: string[],
  effect: QuickRecordEffect,
  creditPayment: boolean,
  paymentCreditTypeId: number | null,
  catalogs: QuickRecordCatalogs
): { typeId: number | null; terms: string[] } => {
  if (creditPayment) return { typeId: null, terms: [] };
  const pool = catalogs.recordTypes.filter(
    (type) => type.id !== paymentCreditTypeId
  );

  // Full type phrase in text ("debit expense", "credit expense").
  for (const type of pool) {
    const phrase = nameTokensOf(type.name);
    if (phrase.length >= 2 && hasSequence(inputTokens, phrase)) {
      return { typeId: type.id, terms: phrase };
    }
  }

  // Specific standalone keywords (never substrings of names like "fedecredito").
  const hints: { tokens: string[]; typeKeywords: string[] }[] = [
    {
      tokens: ['credito', 'credit'],
      typeKeywords: ['credit', 'credito'],
    },
    {
      tokens: ['debito', 'debit'],
      typeKeywords: ['debit', 'debito'],
    },
    ...(effect === '=' ? [{ tokens: ['transfer'], typeKeywords: ['transfer'] }] : []),
  ];
  for (const hint of hints) {
    const trigger = hint.tokens.find((token) => inputTokens.includes(token));
    if (!trigger) continue;
    const matches = pool.filter((type) => {
      const tokens = nameTokensOf(type.name);
      return (
        hasAnyToken(tokens, hint.typeKeywords) &&
        (effect === '-' || type.effect === effect)
      );
    });
    if (matches.length === 1) {
      return { typeId: matches[0].id, terms: [trigger] };
    }
  }

  if (effect === '+' && inputTokens.some((t) => ['return', 'reembolso', 'devolucion'].includes(t))) {
    const returns = pool.filter((type) => /return|devoluc/i.test(type.name));
    if (returns.length === 1) {
      return {
        typeId: returns[0].id,
        terms: inputTokens.filter((t) => ['return', 'reembolso', 'devolucion'].includes(t)),
      };
    }
  }

  return { typeId: null, terms: [] };
};

const isCreditMethodName = (paymentTypeName?: string | null): boolean => {
  if (!paymentTypeName) return false;
  const first = normalizeText(paymentTypeName).trim().split(/\s+/)[0];
  return first === 'credit' || first === 'credito';
};

const isDebitMethodName = (paymentTypeName?: string | null): boolean => {
  if (!paymentTypeName) return false;
  const first = normalizeText(paymentTypeName).trim().split(/\s+/)[0];
  return first === 'debit' || first === 'debito';
};

type TypePickResult = {
  id: number | null;
  ambiguous: boolean;
};

const bestByUsage = (
  pool: QuickRecordCatalogType[],
  typeUsage: Map<number, number>
): { type: QuickRecordCatalogType | null; clear: boolean } => {
  if (pool.length === 0) return { type: null, clear: false };
  const sorted = [...pool].sort(
    (left, right) =>
      (typeUsage.get(right.id) ?? 0) - (typeUsage.get(left.id) ?? 0)
  );
  const top = sorted[0];
  const topCount = typeUsage.get(top.id) ?? 0;
  const secondCount = sorted[1] ? (typeUsage.get(sorted[1].id) ?? 0) : -1;
  return {
    type: top,
    clear: topCount > 0 && topCount > secondCount,
  };
};

const pickType = (input: {
  effect: QuickRecordEffect;
  creditPayment: boolean;
  catalogs: QuickRecordCatalogs;
  paymentCreditTypeId: number | null;
  explicitTypeId: number | null;
  paymentMethodId: number | null;
  paymentMethodIsCredit: boolean | undefined;
  paymentMethodTypeName: string | null;
  methodProfiles: Map<number, MethodTypeProfile>;
  typeUsage: Map<number, number>;
  conceptStats: ConceptHistoryStats | null;
}): TypePickResult => {
  const {
    effect,
    creditPayment,
    catalogs,
    paymentCreditTypeId,
    explicitTypeId,
    paymentMethodId,
    paymentMethodIsCredit,
    paymentMethodTypeName,
    methodProfiles,
    typeUsage,
    conceptStats,
  } = input;

  if (creditPayment) {
    const configured = catalogs.recordTypes.find(
      (type) => type.id === paymentCreditTypeId
    );
    if (configured) return { id: configured.id, ambiguous: false };
    const named = catalogs.recordTypes.filter((type) =>
      /card payment|pago.*tarjeta|^payments$|^pagos$/i.test(type.name)
    );
    const bestNamed = bestByUsage(named, typeUsage);
    if (bestNamed.type) return { id: bestNamed.type.id, ambiguous: false };
    const fallback = catalogs.recordTypes.find((type) => type.effect === '=') ?? catalogs.recordTypes[0];
    return { id: fallback?.id ?? null, ambiguous: false };
  }

  let pool = catalogs.recordTypes.filter(
    (type) =>
      type.effect === effect &&
      type.id !== paymentCreditTypeId &&
      !GENERIC_CARD_PAYMENT_NAME.test(normalizeText(type.name).trim())
  );
  if (pool.length === 0) {
    pool = catalogs.recordTypes.filter((type) => type.effect === effect);
  }

  if (effect === '=') {
    const transferNamed = pool.filter((type) => /transfer/i.test(type.name));
    if (transferNamed.length > 0) pool = transferNamed;
  }

  if (pool.length === 0) return { id: null, ambiguous: false };

  if (explicitTypeId !== null) {
    const explicit = pool.find((type) => type.id === explicitTypeId);
    if (explicit) return { id: explicit.id, ambiguous: false };
  }

  if (paymentMethodId !== null) {
    const profile = methodProfiles.get(paymentMethodId);
    if (
      profile &&
      profile.share >= 0.5 &&
      pool.some((type) => type.id === profile.typeId)
    ) {
      return { id: profile.typeId, ambiguous: false };
    }
  }

  let kind: 'credit' | 'debit' | null = null;
  if (paymentMethodIsCredit === true) kind = 'credit';
  else if (paymentMethodIsCredit === false) kind = 'debit';
  else if (isCreditMethodName(paymentMethodTypeName)) kind = 'credit';
  else if (isDebitMethodName(paymentMethodTypeName)) kind = 'debit';

  if (kind === 'credit') {
    const creditPool = pool.filter((type) =>
      hasAnyToken(nameTokensOf(type.name), ['credit', 'credito'])
    );
    if (creditPool.length > 0) {
      const best = bestByUsage(creditPool, typeUsage);
      return { id: best.type!.id, ambiguous: false };
    }
  } else if (kind === 'debit') {
    const debitPool = pool.filter((type) =>
      hasAnyToken(nameTokensOf(type.name), ['debit', 'debito'])
    );
    if (debitPool.length > 0) {
      const best = bestByUsage(debitPool, typeUsage);
      return { id: best.type!.id, ambiguous: false };
    }
  }

  if (
    conceptStats?.recordType?.strong &&
    pool.some((type) => type.id === conceptStats.recordType!.id)
  ) {
    return { id: conceptStats.recordType.id, ambiguous: false };
  }

  const best = bestByUsage(pool, typeUsage);
  return {
    id: best.type?.id ?? pool[0].id,
    ambiguous: !best.clear && pool.length > 1,
  };
};

export const parseQuickRecord = ({
  text,
  now,
  catalogs,
  paymentCreditTypeId = null,
  history = [],
}: ParseQuickRecordInput): QuickRecordDraft => {
  const trimmed = text.trim();
  if (!trimmed) return emptyDraft(now);

  const normalized = collapseSpaces(normalizeText(trimmed));
  const inputTokens = tokenize(normalized);

  const dateResult = extractDate(normalized, now);
  let working = dateResult.matched
    ? removeSubstring(normalized, dateResult.matched)
    : normalized;

  working = replaceSpokenNumbers(working);
  const amountResult = extractAmount(working);
  working = amountResult.working;

  const hasCard = CARD_WORD.test(normalized);
  const creditPayment =
    (hasCard && CREDIT_PAYMENT_VERB.test(normalized)) ||
    (/\b(cuota|abono)\b/.test(normalized) && CREDIT_WORD.test(normalized));

  let effect: QuickRecordEffect = '-';
  if (!creditPayment) {
    if (INCOME_PATTERN.test(normalized)) effect = '+';
    else if (TRANSFER_PATTERN.test(normalized)) effect = '=';
  }

  const paymentOptions: MatchOption[] = catalogs.paymentMethods.map(
    (method) => ({
      id: method.id,
      name: method.name,
      extraTerms: method.paymentTypeName ? [method.paymentTypeName] : [],
    })
  );
  const paymentMatch = findCatalogMatch(
    normalized,
    paymentOptions,
    PAYMENT_ALIAS_GROUPS
  );

  const categoryOptions: MatchOption[] = catalogs.categories.map((category) => ({
    id: category.id,
    name: category.name,
  }));
  const categoryMatch = findCatalogMatch(
    normalized,
    categoryOptions,
    CATEGORY_ALIAS_GROUPS
  );

  const explicitType = findExplicitTypeMatch(
    inputTokens,
    effect,
    creditPayment,
    paymentCreditTypeId,
    catalogs
  );

  const removalTokens = new Set<string>();
  if (dateResult.matched) {
    for (const token of tokenize(dateResult.matched)) removalTokens.add(token);
  }
  for (const term of categoryMatch.matchedExactTerms) {
    for (const token of tokenize(term)) removalTokens.add(token);
  }
  for (const term of [
    ...paymentMatch.matchedExactTerms,
    ...paymentMatch.matchedAliasTerms,
  ]) {
    for (const token of tokenize(term)) removalTokens.add(token);
  }
  for (const term of explicitType.terms) {
    for (const token of tokenize(term)) removalTokens.add(token);
  }

  const nameTokens = tokenize(working).filter(
    (token) =>
      !/^\d+$/.test(token) &&
      !removalTokens.has(token) &&
      !CURRENCY_WORDS.has(token) &&
      !VERB_WORDS.has(token) &&
      !STOP_WORDS.has(token)
  );

  // Keep category words in the history query: in real habits a word like "bus"
  // or "gas" is both a category and the recurring name of the expense.
  const historyRemovalTokens = new Set(removalTokens);
  for (const term of categoryMatch.matchedExactTerms) {
    for (const token of tokenize(term)) historyRemovalTokens.delete(token);
  }
  const historyTokens = tokenize(working).filter(
    (token) =>
      !/^\d+$/.test(token) &&
      !historyRemovalTokens.has(token) &&
      !CURRENCY_WORDS.has(token) &&
      !VERB_WORDS.has(token) &&
      !STOP_WORDS.has(token)
  );

  const historyPool = history.filter(
    (row) =>
      row.amountCents > 0 &&
      row.name.trim().length > 0
  );
  const methodProfiles = buildMethodTypeProfiles(historyPool);
  const typeUsage = buildTypeUsageCounts(historyPool);
  const conceptStats = analyzeConceptHistory(
    historyTokens,
    historyPool,
    catalogs
  );

  const suggestedFields: QuickRecordSuggestedField[] = [];

  let amountCents = amountResult.amountCents;
  if (amountCents === null && conceptStats?.amount?.strong) {
    amountCents = conceptStats.amount.amountCents;
    suggestedFields.push('amount');
  }

  let paymentMethodId = paymentMatch.match?.id ?? null;
  if (
    paymentMethodId === null &&
    conceptStats?.paymentMethod?.strong
  ) {
    const suggestedMethod = catalogs.paymentMethods.find(
      (method) => method.id === conceptStats.paymentMethod!.id
    );
    if (suggestedMethod) {
      paymentMethodId = suggestedMethod.id;
      suggestedFields.push('paymentMethod');
    }
  }

  let categoryId = categoryMatch.match?.id ?? null;
  let categoryCandidates = categoryMatch.candidates;
  const warnings: QuickRecordWarning[] = [];

  for (const warning of amountResult.warnings) {
    if (warning.code === 'missingAmount' && amountCents !== null) continue;
    warnings.push(warning);
  }

  if (creditPayment) warnings.push({ code: 'creditPayment' });

  const historyCategory = conceptStats?.category ?? null;
  if (categoryId === null && historyCategory) {
    if (historyCategory.suggestedId !== null) {
      categoryId = historyCategory.suggestedId;
      suggestedFields.push('category');
    } else if (historyCategory.candidates.length > 0) {
      categoryCandidates = historyCategory.candidates;
    }
  }

  if (categoryId !== null) {
    categoryCandidates = [];
  } else if (categoryCandidates.length > 1) {
    warnings.push({
      code: 'ambiguousCategory',
      candidates: categoryCandidates,
    });
  } else {
    warnings.push({ code: 'missingCategory' });
  }

  if (paymentMethodId !== null) {
    // resolved explicitly or from habits
  } else if (paymentMatch.candidates.length > 1) {
    warnings.push({
      code: 'ambiguousPaymentMethod',
      candidates: paymentMatch.candidates,
    });
  } else {
    warnings.push({ code: 'missingPaymentMethod' });
  }

  const resolvedMethod = catalogs.paymentMethods.find(
    (method) => method.id === paymentMethodId
  );

  const typePick = pickType({
    effect,
    creditPayment,
    catalogs,
    paymentCreditTypeId,
    explicitTypeId: explicitType.typeId,
    paymentMethodId,
    paymentMethodIsCredit: resolvedMethod?.isCreditCard,
    paymentMethodTypeName: resolvedMethod?.paymentTypeName ?? null,
    methodProfiles,
    typeUsage,
    conceptStats,
  });
  if (typePick.id === null) warnings.push({ code: 'missingType' });

  const selectedCategory = catalogs.categories.find(
    (category) => category.id === categoryId
  );
  const fallbackName = selectedCategory?.name ?? '';
  const name =
    capitalizeWords(nameTokens.join(' ')).slice(0, 60).trim() ||
    capitalizeWords(fallbackName).slice(0, 60).trim();

  if (!name) warnings.push({ code: 'missingName' });

  const hasAmbiguity = warnings.some(
    (warning) =>
      warning.code === 'multipleAmounts' ||
      warning.code === 'ambiguousCategory' ||
      warning.code === 'ambiguousPaymentMethod' ||
      warning.code === 'creditPayment'
  );
  const missingImportant = warnings.some(
    (warning) =>
      warning.code === 'missingCategory' ||
      warning.code === 'missingPaymentMethod' ||
      warning.code === 'missingName' ||
      warning.code === 'missingAmount'
  );

  let confidence: QuickRecordDraft['confidence'] = 'high';
  if (amountCents === null || typePick.id === null) {
    confidence = 'low';
  } else if (
    hasAmbiguity ||
    missingImportant ||
    suggestedFields.length > 0 ||
    typePick.ambiguous
  ) {
    confidence = 'medium';
  }

  return {
    amountCents,
    name,
    effect,
    recordTypeId: typePick.id,
    categoryId,
    categoryCandidates,
    paymentMethodId,
    paymentMethodCandidates:
      paymentMethodId !== null ? [] : paymentMatch.candidates,
    date: dateResult.date,
    confidence,
    warnings,
    matchedTokens: Array.from(removalTokens).sort(),
    suggestedFields,
  };
};

/**
 * Used when the user changes the payment-method chip before touching the type
 * chip: keeps the record type consistent with the newly chosen payment method.
 */
export const suggestTypeForPaymentMethod = (input: {
  paymentMethodId: number | null;
  effect: QuickRecordEffect;
  creditPayment: boolean;
  catalogs: QuickRecordCatalogs;
  paymentCreditTypeId: number | null;
  history: QuickRecordHistoryEntry[];
}): number | null => {
  const method = input.catalogs.paymentMethods.find(
    (item) => item.id === input.paymentMethodId
  );
  const pool = input.history.filter((row) => row.amountCents > 0);
  return pickType({
    effect: input.effect,
    creditPayment: input.creditPayment,
    catalogs: input.catalogs,
    paymentCreditTypeId: input.paymentCreditTypeId,
    explicitTypeId: null,
    paymentMethodId: input.paymentMethodId,
    paymentMethodIsCredit: method?.isCreditCard,
    paymentMethodTypeName: method?.paymentTypeName ?? null,
    methodProfiles: buildMethodTypeProfiles(pool),
    typeUsage: buildTypeUsageCounts(pool),
    conceptStats: null,
  }).id;
};
