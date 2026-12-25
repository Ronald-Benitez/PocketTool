/**
 * Lowercase and strip diacritics so "Súper", "super" and "SUPER" match the
 * same catalog text. Keeps numbers, currency marks and punctuation.
 */
export const normalizeText = (value: string): string =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

export const collapseSpaces = (value: string): string =>
  value.replace(/\s+/g, ' ').trim();

export const tokenize = (value: string): string[] =>
  normalizeText(value)
    .split(/[^a-z0-9]+/)
    .filter(Boolean);

export type TextToken = {
  raw: string;
  norm: string;
  start: number;
  end: number;
};

export const tokenizeWithRaw = (value: string): TextToken[] => {
  const tokens: TextToken[] = [];
  const pattern = /[\p{L}\p{N}]+/gu;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(value))) {
    tokens.push({
      raw: match[0],
      norm: normalizeText(match[0]),
      start: match.index,
      end: match.index + match[0].length,
    });
  }
  return tokens;
};

export const hasTokenSequence = (
  haystack: string[],
  needle: string[]
): boolean => {
  if (needle.length === 0 || haystack.length < needle.length) return false;
  for (let index = 0; index <= haystack.length - needle.length; index += 1) {
    let matches = true;
    for (let offset = 0; offset < needle.length; offset += 1) {
      if (haystack[index + offset] !== needle[offset]) {
        matches = false;
        break;
      }
    }
    if (matches) return true;
  }
  return false;
};

export const capitalizeFirst = (value: string): string => {
  const trimmed = value.trim();
  if (!trimmed) return '';
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
};

export const capitalizeWords = (value: string): string =>
  value
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map(capitalizeFirst)
    .join(' ');
