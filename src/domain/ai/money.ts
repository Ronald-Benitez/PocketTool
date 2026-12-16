import { AiImportError } from './errors';

const invalidAmount = (value: unknown) =>
  new AiImportError(
    'AI_AMOUNT_INVALID',
    `Invalid amount: ${String(value)}`
  );

const normalizeAmountText = (value: string): string => {
  const trimmed = value.trim().replace(/\s/g, '').replace(/^\$/, '');
  if (!trimmed) throw invalidAmount(value);

  // Accept "1,250.00" (thousands comma) and "1250,00" (decimal comma).
  const lastComma = trimmed.lastIndexOf(',');
  const lastDot = trimmed.lastIndexOf('.');
  if (lastComma >= 0 && lastDot >= 0) {
    return lastComma > lastDot
      ? trimmed.replace(/\./g, '').replace(/,/g, '.')
      : trimmed.replace(/,/g, '');
  }
  if (lastComma >= 0) return trimmed.replace(/,/g, '.');
  return trimmed;
};

/**
 * Converts contract money (decimal string or number) to integer cents.
 * Throws `AI_AMOUNT_INVALID` for empty, malformed, NaN or infinite values.
 */
export const toCents = (value: string | number): number => {
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) throw invalidAmount(value);
    return Math.round(value * 100);
  }

  if (typeof value !== 'string') throw invalidAmount(value);

  const normalized = normalizeAmountText(value);
  if (!/^[+-]?\d+(\.\d+)?$/.test(normalized)) throw invalidAmount(value);

  const parsed = Number(normalized);
  if (!Number.isFinite(parsed)) throw invalidAmount(value);
  return Math.round(parsed * 100);
};

/**
 * Converts integer cents to the contract money string with exactly two
 * decimals (`"1250.00"`).
 */
export const centsToMoney = (cents: number): string => {
  if (!Number.isFinite(cents)) throw invalidAmount(cents);
  return (Math.round(cents) / 100).toFixed(2);
};
