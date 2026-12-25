import { normalizeText, tokenize } from './normalize';

export type MatchOption = {
  id: number;
  name: string;
  extraTerms?: string[];
};

export type MatchCandidate = {
  id: number;
  name: string;
};

export type AliasGroup = {
  triggers: string[];
  targets: string[];
};

export type MatchResult = {
  match: MatchOption | null;
  candidates: MatchCandidate[];
  matchedExactTerms: string[];
  matchedAliasTerms: string[];
};

export const CATEGORY_ALIAS_GROUPS: AliasGroup[] = [
  {
    triggers: ['super', 'súper', 'compra', 'compras', 'mercado', 'market'],
    targets: [
      'supermercado',
      'supermarket',
      'groceries',
      'grocery',
      'mercado',
      'market',
    ],
  },
  {
    triggers: ['gasolina', 'gas', 'combustible', 'nafta'],
    targets: ['gasolina', 'gas', 'combustible', 'fuel', 'nafta'],
  },
  {
    triggers: ['comida', 'restaurante', 'cena', 'almuerzo', 'desayuno'],
    targets: [
      'comida',
      'food',
      'restaurante',
      'restaurant',
      'entretenimiento',
      'entertainment',
    ],
  },
  {
    triggers: ['luz', 'agua', 'internet', 'servicios', 'recibo', 'recibos'],
    targets: [
      'utilities',
      'servicios',
      'servicio',
      'facturas',
      'bills',
      'luz',
      'agua',
      'internet',
    ],
  },
  {
    triggers: ['alquiler', 'arriendo', 'renta'],
    targets: ['rent', 'alquiler', 'arriendo', 'renta'],
  },
  {
    triggers: ['salario', 'sueldo', 'nomina'],
    targets: ['salary', 'salario', 'sueldo', 'nomina'],
  },
  {
    triggers: ['entretenimiento', 'ocio', 'cine', 'juego'],
    targets: ['entertainment', 'entretenimiento', 'ocio'],
  },
  {
    triggers: ['salud', 'medicina', 'farmacia', 'doctor'],
    targets: ['health', 'salud', 'medicina', 'farmacia'],
  },
  {
    triggers: ['transporte', 'bus', 'taxi', 'uber'],
    targets: ['transport', 'transporte', 'taxi', 'uber'],
  },
];

export const PAYMENT_ALIAS_GROUPS: AliasGroup[] = [
  {
    triggers: ['tarjeta'],
    targets: ['credit', 'credito', 'visa', 'mastercard', 'amex'],
  },
  {
    triggers: ['efectivo'],
    targets: ['cash', 'efectivo'],
  },
  {
    triggers: ['transferencia', 'transfer'],
    targets: ['transfer', 'transferencia', 'bank', 'banco'],
  },
];

const levenshtein = (left: string, right: string, max: number): number => {
  if (Math.abs(left.length - right.length) > max) return max + 1;
  const previous = Array.from({ length: right.length + 1 }, (_, i) => i);
  for (let i = 1; i <= left.length; i += 1) {
    let best = i;
    let diagonal = i - 1;
    for (let j = 1; j <= right.length; j += 1) {
      const above = previous[j];
      const cost = left[i - 1] === right[j - 1] ? 0 : 1;
      const value = Math.min(best + 1, above + 1, diagonal + cost);
      previous[j - 1] = best;
      best = value;
      diagonal = above;
    }
    previous[right.length] = best;
  }
  const distance = previous[right.length];
  return distance <= max ? distance : max + 1;
};

const containsPhrase = (tokens: string[], phrase: string): boolean => {
  const needle = tokenize(phrase);
  if (needle.length === 0) return false;
  for (let i = 0; i <= tokens.length - needle.length; i += 1) {
    let ok = true;
    for (let j = 0; j < needle.length; j += 1) {
      if (tokens[i + j] !== needle[j]) {
        ok = false;
        break;
      }
    }
    if (ok) return true;
  }
  return false;
};

const scoreTerm = (
  inputTokens: string[],
  normalizedText: string,
  term: string
): { score: number; exact: boolean } => {
  const normalizedTerm = normalizeText(term).trim();
  if (!normalizedTerm) return { score: 0, exact: false };
  const termTokens = tokenize(normalizedTerm);
  if (termTokens.length === 0) return { score: 0, exact: false };

  if (containsPhrase(inputTokens, normalizedTerm)) {
    return { score: 100 + termTokens.length, exact: true };
  }

  if (termTokens.length > 1) return { score: 0, exact: false };

  let best = 0;
  for (const token of inputTokens) {
    if (token.length < 3) continue;
    if (normalizedTerm.length >= 4 && (token.startsWith(normalizedTerm) || normalizedTerm.startsWith(token))) {
      best = Math.max(best, 80 + Math.min(normalizedTerm.length, token.length));
    }
    if (normalizedTerm.length >= 5) {
      const distance = levenshtein(token, normalizedTerm, 2);
      if (distance <= 1) best = Math.max(best, 90);
      else if (distance === 2 && normalizedTerm.length >= 8) best = Math.max(best, 70);
    }
  }
  return { score: best, exact: false };
};

/**
 * Finds a single best catalog match for normalized free text.
 * Ties stay unresolved so the UI can offer the candidates instead of guessing.
 */
export const findCatalogMatch = (
  normalizedText: string,
  options: MatchOption[],
  aliasGroups: AliasGroup[] = []
): MatchResult => {
  const inputTokens = tokenize(normalizedText);

  const scored = options.map((option) => {
    const terms = [option.name, ...(option.extraTerms ?? [])];
    let bestScore = 0;
    const exactTerms: string[] = [];

    for (const term of terms) {
      const result = scoreTerm(inputTokens, normalizedText, term);
      if (result.score > bestScore) bestScore = result.score;
      if (result.exact) exactTerms.push(normalizeText(term).trim());
    }

    const aliasTerms: string[] = [];
    for (const group of aliasGroups) {
      const trigger = group.triggers.find((candidate) =>
        containsPhrase(inputTokens, candidate)
      );
      if (!trigger) continue;
      const targetsOption = group.targets.some((target) => {
        const normalizedTarget = normalizeText(target).trim();
        return terms.some((term) => {
          const normalizedTerm = normalizeText(term).trim();
          return (
            normalizedTerm === normalizedTarget ||
            normalizedTerm.split(/\s+/).includes(normalizedTarget) ||
            normalizedTarget.split(/\s+/).includes(normalizedTerm)
          );
        });
      });
      if (!targetsOption) continue;
      if (85 > bestScore) bestScore = 85;
      aliasTerms.push(normalizeText(trigger).trim());
    }

    return {
      option,
      score: bestScore,
      exactTerms,
      aliasTerms,
    };
  });

  const positive = scored.filter((entry) => entry.score > 0);
  if (positive.length === 0) {
    return {
      match: null,
      candidates: [],
      matchedExactTerms: [],
      matchedAliasTerms: [],
    };
  }

  positive.sort((left, right) => right.score - left.score);
  const topScore = positive[0].score;
  const tied = positive.filter((entry) => entry.score === topScore);

  if (tied.length > 1) {
    return {
      match: null,
      candidates: tied.slice(0, 5).map((entry) => ({
        id: entry.option.id,
        name: entry.option.name,
      })),
      matchedExactTerms: [],
      matchedAliasTerms: [],
    };
  }

  const winner = tied[0];
  return {
    match: winner.option,
    candidates: [],
    matchedExactTerms: winner.exactTerms,
    matchedAliasTerms: winner.aliasTerms,
  };
};
