import { parseMoneyToCents } from './index';

export type MoneyMatch = {
  /** Positive magnitude in cents. */
  cents: number;
  /** 1 for a positive amount, -1 for a negative one. */
  sign: 1 | -1;
  /** Matched fragment, useful for debugging. */
  raw: string;
  /** Index of the match inside the source text. */
  index: number;
};

const MONEY_PATTERN = /([+\-−]?\s*)\$\s*([+\-−]?\s*[0-9][0-9.,]*)/g;

const signOf = (value: string): 1 | -1 =>
  /[-\u2212]/.test(value) ? -1 : 1;

/**
 * Finds amounts explicitly marked with `$` inside a text. Plain numbers are
 * ignored on purpose so counts and dates are never captured as money.
 */
export const findMoneyMatches = (text: string): MoneyMatch[] => {
  const matches: MoneyMatch[] = [];
  for (const match of text.matchAll(MONEY_PATTERN)) {
    const raw = match[0];
    const cents = parseMoneyToCents(match[2]);
    if (!Number.isFinite(cents)) continue;
    matches.push({
      cents: Math.abs(cents),
      sign: signOf(match[1] + match[2]) as 1 | -1,
      raw,
      index: match.index ?? 0,
    });
  }
  return matches;
};

export const hasMoneyMatches = (text: string): boolean =>
  findMoneyMatches(text).length > 0;
