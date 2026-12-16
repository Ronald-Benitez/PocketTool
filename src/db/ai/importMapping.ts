import type { ZodError } from 'zod';

import { fromIsoDate } from '@/src/domain/ai/dates';
import { AiImportError } from '@/src/domain/ai/errors';
import { toCents } from '@/src/domain/ai/money';
import type { AiBlockId, AiIssue } from '@/src/domain/ai/types';

/** Names are compared with trim + lowercase, as the contract requires. */
export const normalizeAiName = (value: string): string =>
  value.trim().toLocaleLowerCase();

export const fieldPath = (path: string, key: string): string =>
  path ? `${path}.${key}` : key;

const invalid = (
  code: AiImportError['code'],
  message: string,
  path: string
): never => {
  throw new AiImportError(code, message, { path });
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * Reads camelCase/snake_case aliases from an import row and records which
 * fields were consumed so unknown fields can be reported as warnings.
 */
export class AiRowReader {
  private readonly used = new Set<string>();

  constructor(
    readonly row: Record<string, unknown>,
    readonly path: string
  ) {}

  private takeWithKey(keys: readonly string[]): {
    value: unknown;
    key: string;
  } {
    for (const key of keys) {
      if (Object.prototype.hasOwnProperty.call(this.row, key)) {
        this.used.add(key);
        return { value: this.row[key], key };
      }
    }
    return { value: undefined, key: keys[0] ?? 'field' };
  }

  take(...keys: string[]): unknown {
    return this.takeWithKey(keys).value;
  }

  consume(...keys: string[]): void {
    for (const key of keys) {
      if (Object.prototype.hasOwnProperty.call(this.row, key)) {
        this.used.add(key);
      }
    }
  }

  takeString(keys: readonly string[], required = false): string | null {
    const { value, key } = this.takeWithKey(keys);
    if (value === undefined || value === null || value === '') {
      if (required) {
        return invalid(
          'AI_REQUIRED',
          `Missing required field ${keys[0]}`,
          fieldPath(this.path, keys[0] ?? key)
        );
      }
      return null;
    }
    if (typeof value !== 'string') {
      return invalid(
        'AI_FORMAT_INVALID',
        `Expected a string for ${keys[0]}`,
        fieldPath(this.path, key)
      );
    }
    return value.trim();
  }

  takeNumber(keys: readonly string[], required = false): number | null {
    const { value, key } = this.takeWithKey(keys);
    if (value === undefined || value === null || value === '') {
      if (required) {
        return invalid(
          'AI_REQUIRED',
          `Missing required field ${keys[0]}`,
          fieldPath(this.path, keys[0] ?? key)
        );
      }
      return null;
    }

    const number =
      typeof value === 'number'
        ? value
        : typeof value === 'string' && value.trim() !== ''
          ? Number(value)
          : Number.NaN;

    if (!Number.isFinite(number)) {
      return invalid(
        'AI_FORMAT_INVALID',
        `Expected a number for ${keys[0]}`,
        fieldPath(this.path, key)
      );
    }
    return number;
  }

  takeInteger(keys: readonly string[], required = false): number | null {
    const number = this.takeNumber(keys, required);
    if (number === null) return null;
    if (!Number.isInteger(number)) {
      return invalid(
        'AI_FORMAT_INVALID',
        `Expected an integer for ${keys[0]}`,
        fieldPath(this.path, keys[0] ?? 'field')
      );
    }
    return number;
  }

  takeMoney(keys: readonly string[], required = false): number | null {
    const { value, key } = this.takeWithKey(keys);
    if (value === undefined || value === null || value === '') {
      if (required) {
        return invalid(
          'AI_REQUIRED',
          `Missing required amount ${keys[0]}`,
          fieldPath(this.path, keys[0] ?? key)
        );
      }
      return null;
    }

    try {
      if (typeof value !== 'string' && typeof value !== 'number') {
        throw new AiImportError('AI_AMOUNT_INVALID', 'Invalid amount');
      }
      return toCents(value);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Invalid amount';
      return invalid(
        'AI_AMOUNT_INVALID',
        message,
        fieldPath(this.path, key)
      );
    }
  }

  takeDate(keys: readonly string[], required = false): number | null {
    const { value, key } = this.takeWithKey(keys);
    if (value === undefined || value === null || value === '') {
      if (required) {
        return invalid(
          'AI_REQUIRED',
          `Missing required date ${keys[0]}`,
          fieldPath(this.path, keys[0] ?? key)
        );
      }
      return null;
    }

    if (typeof value === 'number' && Number.isFinite(value)) return value;

    if (typeof value === 'string') {
      try {
        return fromIsoDate(value);
      } catch {
        const parsed = Date.parse(value);
        if (Number.isFinite(parsed)) return parsed;
      }
    }

    return invalid(
      'AI_DATE_INVALID',
      `Invalid date for ${keys[0]}`,
      fieldPath(this.path, key)
    );
  }

  /** Returns the contract month as 1–12; callers subtract one for SQLite. */
  takeMonth(keys: readonly string[], required = false): number | null {
    const number = this.takeInteger(keys, required);
    if (number === null) return null;
    if (number < 1 || number > 12) {
      return invalid(
        'AI_DATE_INVALID',
        `Month must be between 1 and 12 for ${keys[0]}`,
        fieldPath(this.path, keys[0] ?? 'month')
      );
    }
    return number;
  }

  takeBoolean(keys: readonly string[], fallback = false): boolean {
    const { value } = this.takeWithKey(keys);
    if (value === undefined || value === null || value === '') return fallback;
    if (typeof value === 'boolean') return value;
    if (typeof value === 'number') return value !== 0;
    if (typeof value === 'string') {
      const normalized = value.trim().toLowerCase();
      if (normalized === 'true' || normalized === '1') return true;
      if (normalized === 'false' || normalized === '0') return false;
    }
    return fallback;
  }

  takeObjectArray(keys: readonly string[]): Record<string, unknown>[] {
    const { value } = this.takeWithKey(keys);
    if (value === undefined || value === null) return [];
    if (!Array.isArray(value)) return [];
    return value.filter(isRecord);
  }

  unused(): string[] {
    return Object.keys(this.row).filter((key) => !this.used.has(key));
  }
}

export const zodIssuesToAi = (
  error: ZodError,
  path: string,
  block: AiBlockId
): AiIssue[] =>
  error.issues.map((issue) => {
    const suffix = issue.path.length > 0 ? `.${issue.path.join('.')}` : '';
    const isMissing =
      issue.code === 'invalid_type' &&
      'received' in issue &&
      issue.received === 'undefined';
    return {
      code: isMissing ? 'AI_REQUIRED' : 'AI_FORMAT_INVALID',
      message: issue.message,
      path: `${path}${suffix}`,
      block,
      severity: 'error',
    };
  });

export const omitUndefined = (
  value: Record<string, unknown>
): Record<string, unknown> =>
  Object.fromEntries(
    Object.entries(value).filter(([, entry]) => entry !== undefined)
  );
