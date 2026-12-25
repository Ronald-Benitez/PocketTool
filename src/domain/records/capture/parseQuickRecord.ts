import { parseMoneyToCents } from '@/src/utils';
import { findMoneyMatches } from '@/src/utils/moneyText';

import { extractDate } from './dates';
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
  QuickRecordDraft,
  QuickRecordEffect,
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

const pickType = (
  effect: QuickRecordEffect,
  creditPayment: boolean,
  catalogs: ParseQuickRecordInput['catalogs'],
  paymentCreditTypeId: number | null
) => {
  if (creditPayment) {
    return (
      catalogs.recordTypes.find((type) => type.id === paymentCreditTypeId) ??
      catalogs.recordTypes.find((type) => type.effect === '-') ??
      null
    );
  }
  if (effect === '+') {
    return catalogs.recordTypes.find((type) => type.effect === '+') ?? null;
  }
  if (effect === '=') {
    return (
      catalogs.recordTypes.find(
        (type) => type.effect === '=' && type.id !== paymentCreditTypeId
      ) ??
      catalogs.recordTypes.find((type) => type.effect === '=') ??
      null
    );
  }
  return (
    catalogs.recordTypes.find(
      (type) => type.effect === '-' && type.id !== paymentCreditTypeId
    ) ??
    catalogs.recordTypes.find((type) => type.effect === '-') ??
    null
  );
};

export const parseQuickRecord = ({
  text,
  now,
  catalogs,
  paymentCreditTypeId = null,
}: ParseQuickRecordInput): QuickRecordDraft => {
  const trimmed = text.trim();
  if (!trimmed) return emptyDraft(now);

  const normalized = collapseSpaces(normalizeText(trimmed));
  const warnings: QuickRecordWarning[] = [];

  const dateResult = extractDate(normalized, now);
  let working = dateResult.matched
    ? removeSubstring(normalized, dateResult.matched)
    : normalized;

  // Spoken numbers become digits before amount detection.
  working = replaceSpokenNumbers(working);

  const amountResult = extractAmount(working);
  working = amountResult.working;
  warnings.push(...amountResult.warnings);

  const hasCard = CARD_WORD.test(normalized);
  const creditPayment =
    (hasCard && CREDIT_PAYMENT_VERB.test(normalized)) ||
    (/\b(cuota|abono)\b/.test(normalized) && CREDIT_WORD.test(normalized));
  if (creditPayment) warnings.push({ code: 'creditPayment' });

  let effect: QuickRecordEffect = '-';
  if (!creditPayment) {
    if (INCOME_PATTERN.test(normalized)) effect = '+';
    else if (TRANSFER_PATTERN.test(normalized)) effect = '=';
  }

  const recordType = pickType(
    effect,
    creditPayment,
    catalogs,
    paymentCreditTypeId
  );
  if (!recordType) warnings.push({ code: 'missingType' });

  const categoryOptions: MatchOption[] = catalogs.categories.map((category) => ({
    id: category.id,
    name: category.name,
  }));
  const categoryMatch = findCatalogMatch(
    normalized,
    categoryOptions,
    CATEGORY_ALIAS_GROUPS
  );
  if (categoryMatch.match) {
    // resolved
  } else if (categoryMatch.candidates.length > 1) {
    warnings.push({
      code: 'ambiguousCategory',
      candidates: categoryMatch.candidates,
    });
  } else {
    warnings.push({ code: 'missingCategory' });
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
  if (paymentMatch.match) {
    // resolved
  } else if (paymentMatch.candidates.length > 1) {
    warnings.push({
      code: 'ambiguousPaymentMethod',
      candidates: paymentMatch.candidates,
    });
  } else {
    warnings.push({ code: 'missingPaymentMethod' });
  }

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

  const nameTokens = tokenize(working).filter(
    (token) =>
      !/^\d+$/.test(token) &&
      !removalTokens.has(token) &&
      !CURRENCY_WORDS.has(token) &&
      !VERB_WORDS.has(token) &&
      !STOP_WORDS.has(token)
  );

  const fallbackName = categoryMatch.match?.name ?? '';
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
      warning.code === 'missingName'
  );

  let confidence: QuickRecordDraft['confidence'] = 'high';
  if (
    amountResult.amountCents === null ||
    warnings.some((warning) => warning.code === 'missingType')
  ) {
    confidence = 'low';
  } else if (hasAmbiguity || missingImportant) {
    confidence = 'medium';
  }

  return {
    amountCents: amountResult.amountCents,
    name,
    effect,
    recordTypeId: recordType?.id ?? null,
    categoryId: categoryMatch.match?.id ?? null,
    categoryCandidates: categoryMatch.candidates,
    paymentMethodId: paymentMatch.match?.id ?? null,
    paymentMethodCandidates: paymentMatch.candidates,
    date: dateResult.date,
    confidence,
    warnings,
    matchedTokens: Array.from(removalTokens).sort(),
  };
};
