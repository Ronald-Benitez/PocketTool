import { AiImportError } from './errors';

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

const invalidDate = (value: unknown) =>
  new AiImportError('AI_DATE_INVALID', `Invalid date: ${String(value)}`);

const pad = (value: number, length = 2): string =>
  String(value).padStart(length, '0');

const requireValidTime = (value: unknown): number => {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw invalidDate(value);
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) throw invalidDate(value);
  return value;
};

/** Formats a timestamp as a local `YYYY-MM-DD` date (no time zone shift). */
export const toIsoDate = (ms: number): string => {
  const date = new Date(requireValidTime(ms));
  return [
    pad(date.getFullYear(), 4),
    pad(date.getMonth() + 1),
    pad(date.getDate()),
  ].join('-');
};

/** Formats a timestamp as an ISO 8601 UTC datetime, used by `createdAt`. */
export const toIsoDateTime = (ms: number): string =>
  new Date(requireValidTime(ms)).toISOString();

/**
 * Parses a `YYYY-MM-DD` date as local midnight and returns Unix milliseconds.
 * Rejects impossible dates such as `2026-02-30`.
 */
export const fromIsoDate = (value: string): number => {
  if (typeof value !== 'string') throw invalidDate(value);
  const match = ISO_DATE.exec(value.trim());
  if (!match) throw invalidDate(value);

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day, 0, 0, 0, 0);

  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    throw invalidDate(value);
  }

  return date.getTime();
};

/** Returns true when `value` is a real local `YYYY-MM-DD` date. */
export const isValidIsoDate = (value: string): boolean => {
  try {
    fromIsoDate(value);
    return true;
  } catch {
    return false;
  }
};

/** Returns true when `value` is a valid ISO 8601 datetime string. */
export const isValidIsoDateTime = (value: string): boolean => {
  if (typeof value !== 'string' || !value.trim()) return false;
  const time = Date.parse(value);
  return Number.isFinite(time);
};
