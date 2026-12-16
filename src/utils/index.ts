export const getToday = () => {
  const date = new Date();
  const offset = date.getTimezoneOffset() * 60 * 1000;
  return new Date(date.getTime() - offset);
};

export const parseMoneyToCents = (value: string | number): number => {
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return 0;
    return Math.round(value * 100);
  }

  const trimmed = value.trim().replace(/\s/g, '').replace(/^\$/, '');
  if (!trimmed) return 0;

  // Accept both "1234,56" (decimal comma) and "1,234.56" / "1.234,56".
  const lastComma = trimmed.lastIndexOf(',');
  const lastDot = trimmed.lastIndexOf('.');
  const normalized = lastComma > lastDot
    ? trimmed.replace(/\./g, '').replace(/,/g, '.')
    : trimmed.replace(/,/g, '');

  const parsed = Number(normalized);
  if (!Number.isFinite(parsed)) return 0;
  return Math.round(parsed * 100);
};

export const centsToInput = (cents: number | null | undefined): string => {
  const value = Number(cents ?? 0);
  if (!Number.isFinite(value)) return '0.00';
  return (value / 100).toFixed(2);
};

export const formatMoney = (cents: number | null | undefined): string => {
  const value = Number(cents ?? 0);
  if (!Number.isFinite(value)) return '0.00';
  return (value / 100).toFixed(2);
};

export const formatMoneyWithSymbol = (cents: number | null | undefined): string =>
  `$${formatMoney(cents)}`;

export const trimTrailingZeros = (value: string): string => {
  if (!value.includes('.')) return value;
  return value.replace(/0+$/, '').replace(/\.$/, '');
};

/**
 * Formats a number with a configurable precision. Display only: callers keep
 * full precision in the domain and pass the user's decimals here.
 */
export const formatDecimal = (
  value: number | null | undefined,
  decimals: number,
  trimZeros = false
): string => {
  if (value == null || !Number.isFinite(value)) return '—';
  const precision = Math.max(0, Math.min(10, Math.round(decimals)));
  const fixed = value.toFixed(precision);
  return trimZeros ? trimTrailingZeros(fixed) : fixed;
};

/** Money formatter in cents with the same configurable precision. */
export const formatMoneyWithSymbolPrecision = (
  cents: number | null | undefined,
  decimals: number,
  trimZeros = false
): string => {
  if (cents == null || !Number.isFinite(cents)) return '—';
  return `$${formatDecimal(cents / 100, decimals, trimZeros)}`;
};

export const sumCents = (values: (number | null | undefined)[]): number =>
  values.reduce<number>((total, value) => total + (Number(value) || 0), 0);

export * from './date';
export * from './groupPeriod';
