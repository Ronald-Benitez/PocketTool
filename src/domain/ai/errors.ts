import type { AiBlockId, AiErrorCode } from './types';

export const AI_ERROR_CODES: readonly AiErrorCode[] = [
  'AI_FORMAT_INVALID',
  'AI_VERSION_UNSUPPORTED',
  'AI_BLOCK_UNKNOWN',
  'AI_REF_MISSING',
  'AI_REF_DUPLICATE',
  'AI_REQUIRED',
  'AI_AMOUNT_INVALID',
  'AI_DATE_INVALID',
  'AI_LIMIT_EXCEEDED',
  'AI_IMPORT_FAILED',
] as const;

export type AiImportErrorOptions = {
  path?: string;
  block?: AiBlockId;
};

/**
 * Typed error used by the AI contract. The UI translates `code` and shows the
 * real `message`/`path` only in development.
 */
export class AiImportError extends Error {
  readonly code: AiErrorCode;
  readonly path?: string;
  readonly block?: AiBlockId;

  constructor(
    code: AiErrorCode,
    message: string,
    options: AiImportErrorOptions = {}
  ) {
    super(message);
    this.name = 'AiImportError';
    this.code = code;
    this.path = options.path;
    this.block = options.block;
  }
}

export const isAiImportError = (value: unknown): value is AiImportError =>
  value instanceof AiImportError;

export const aiErrorPath = (parts: (string | number)[]): string =>
  parts
    .map((part, index) => {
      if (typeof part === 'number') return `[${part}]`;
      return index === 0 ? part : `.${part}`;
    })
    .join('');
