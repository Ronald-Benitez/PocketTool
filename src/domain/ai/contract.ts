import { SCHEMA_VERSION } from '@/src/db/schema/tables';

import { isAiBlockId } from './blocks';
import { isValidIsoDateTime, toIsoDateTime } from './dates';
import { AiImportError } from './errors';
import type {
  AiBlockId,
  AiContext,
  AiData,
  AiDataRow,
  AiEnvelope,
  AiErrorCode,
  AiKind,
  AiLocale,
  AiScope,
} from './types';

export const AI_FORMAT = 'pockettool-ai';
export const AI_FORMAT_VERSION = 1;
export const AI_MAX_BYTES = 5 * 1024 * 1024;
export const AI_MAX_ENTITIES = 10_000;
export const AI_MAX_DEPTH = 50;

const AI_KINDS: AiKind[] = ['data', 'template', 'agent'];
const AI_LOCALES: AiLocale[] = ['en', 'es'];

export type CreateAiEnvelopeInput = {
  kind?: AiKind;
  blocks: AiBlockId[];
  scope?: Partial<AiScope>;
  context?: Partial<AiContext>;
  data?: AiData;
  template?: AiData;
  appVersion: string;
  schemaVersion?: number;
  locale?: AiLocale;
  currency?: string;
  promptToken: string;
  now?: number;
};

export const emptyAiContext = (): AiContext => ({
  groups: [],
  catalogs: {
    recordTypes: [],
    categories: [],
    paymentMethods: [],
    paymentTypes: [],
  },
  people: [],
  fixeds: [],
  savings: [],
  shoppingLists: [],
  financings: [],
  vehicles: [],
  bags: [],
});

const fail = (
  code: AiErrorCode,
  message: string,
  path?: string,
  block?: AiBlockId
): never => {
  throw new AiImportError(code, message, { path, block });
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const requireRecord = (
  value: unknown,
  path: string,
  block?: AiBlockId
): Record<string, unknown> => {
  if (!isRecord(value)) {
    return fail('AI_REQUIRED', `Missing or invalid ${path}`, path, block);
  }
  return value;
};

const requireString = (
  value: unknown,
  path: string,
  block?: AiBlockId
): string => {
  if (typeof value !== 'string' || !value.trim()) {
    return fail('AI_REQUIRED', `Missing or invalid ${path}`, path, block);
  }
  return value;
};

const requireNumber = (
  value: unknown,
  path: string,
  block?: AiBlockId
): number => {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return fail('AI_REQUIRED', `Missing or invalid ${path}`, path, block);
  }
  return value;
};

const requireArray = (
  value: unknown,
  path: string,
  block?: AiBlockId
): unknown[] => {
  if (!Array.isArray(value)) {
    return fail('AI_REQUIRED', `Missing or invalid ${path}`, path, block);
  }
  return value;
};

const readStringArray = (value: unknown, path: string): string[] =>
  requireArray(value, path).map((item, index) =>
    requireString(item, `${path}[${index}]`)
  );

const readNamedEntities = (
  value: unknown,
  path: string
): { ref: string; name: string }[] => {
  if (value === undefined) return [];
  return requireArray(value, path).map((item, index) => {
    const entryPath = `${path}[${index}]`;
    const entry = requireRecord(item, entryPath);
    return {
      ref: requireString(entry.ref, `${entryPath}.ref`),
      name: requireString(entry.name, `${entryPath}.name`),
    };
  });
};

const readContext = (value: unknown, path: string): AiContext => {
  if (value === undefined) return emptyAiContext();
  const context = requireRecord(value, path);
  const catalogsValue =
    context.catalogs === undefined
      ? {}
      : requireRecord(context.catalogs, `${path}.catalogs`);
  const catalogs: AiContext['catalogs'] = {
    recordTypes: [],
    categories: [],
    paymentMethods: [],
    paymentTypes: [],
  };

  if (catalogsValue.recordTypes !== undefined) {
    catalogs.recordTypes = requireArray(
      catalogsValue.recordTypes,
      `${path}.catalogs.recordTypes`
    ).map((item, index) => {
      const entryPath = `${path}.catalogs.recordTypes[${index}]`;
      const entry = requireRecord(item, entryPath);
      return {
        name: requireString(entry.name, `${entryPath}.name`),
        effect:
          typeof entry.effect === 'string' ? entry.effect : '=',
      };
    });
  }
  if (catalogsValue.categories !== undefined) {
    catalogs.categories = readStringArray(
      catalogsValue.categories,
      `${path}.catalogs.categories`
    );
  }
  if (catalogsValue.paymentMethods !== undefined) {
    catalogs.paymentMethods = requireArray(
      catalogsValue.paymentMethods,
      `${path}.catalogs.paymentMethods`
    ).map((item, index) => {
      const entryPath = `${path}.catalogs.paymentMethods[${index}]`;
      const entry = requireRecord(item, entryPath);
      return {
        name: requireString(entry.name, `${entryPath}.name`),
        type: typeof entry.type === 'string' ? entry.type : null,
      };
    });
  }
  if (catalogsValue.paymentTypes !== undefined) {
    catalogs.paymentTypes = readStringArray(
      catalogsValue.paymentTypes,
      `${path}.catalogs.paymentTypes`
    );
  }

  const groups =
    context.groups === undefined
      ? []
      : requireArray(context.groups, `${path}.groups`).map((item, index) => {
          const entryPath = `${path}.groups[${index}]`;
          const entry = requireRecord(item, entryPath);
          return {
            ref: requireString(entry.ref, `${entryPath}.ref`),
            name: requireString(entry.name, `${entryPath}.name`),
            year: requireNumber(entry.year, `${entryPath}.year`),
            month: requireNumber(entry.month, `${entryPath}.month`),
            periodStart: requireString(
              entry.periodStart,
              `${entryPath}.periodStart`
            ),
            periodEnd: requireString(entry.periodEnd, `${entryPath}.periodEnd`),
          };
        });

  const people =
    context.people === undefined
      ? []
      : requireArray(context.people, `${path}.people`).map((item, index) => {
          const entryPath = `${path}.people[${index}]`;
          const entry = requireRecord(item, entryPath);
          return {
            ref: requireString(entry.ref, `${entryPath}.ref`),
            name: requireString(entry.name, `${entryPath}.name`),
            active: entry.active === undefined ? true : Boolean(entry.active),
          };
        });

  const fixeds =
    context.fixeds === undefined
      ? []
      : requireArray(context.fixeds, `${path}.fixeds`).map((item, index) => {
          const entryPath = `${path}.fixeds[${index}]`;
          const entry = requireRecord(item, entryPath);
          return {
            ref: requireString(entry.ref, `${entryPath}.ref`),
            name: requireString(entry.name, `${entryPath}.name`),
            amount: requireString(entry.amount, `${entryPath}.amount`),
            recordType:
              typeof entry.recordType === 'string' ? entry.recordType : null,
            category:
              typeof entry.category === 'string' ? entry.category : null,
            paymentMethod:
              typeof entry.paymentMethod === 'string'
                ? entry.paymentMethod
                : null,
            day: requireNumber(entry.day, `${entryPath}.day`),
          };
        });

  return {
    groups,
    catalogs,
    people,
    fixeds,
    savings: readNamedEntities(context.savings, `${path}.savings`),
    shoppingLists: readNamedEntities(
      context.shoppingLists,
      `${path}.shoppingLists`
    ),
    financings: readNamedEntities(context.financings, `${path}.financings`),
    vehicles: readNamedEntities(context.vehicles, `${path}.vehicles`),
    bags: readNamedEntities(context.bags, `${path}.bags`),
  };
};

const readData = (value: unknown, path: string): AiData => {
  if (value === undefined) return {};
  const record = requireRecord(value, path);
  const data: AiData = {};
  for (const [collection, rows] of Object.entries(record)) {
    const rowsPath = `${path}.${collection}`;
    const list = requireArray(rows, rowsPath);
    data[collection] = list.map((row, index) => {
      const rowPath = `${rowsPath}[${index}]`;
      return requireRecord(row, rowPath) as AiDataRow;
    });
  }
  return data;
};

const readBlocks = (value: unknown): AiBlockId[] => {
  const list = requireArray(value, 'blocks');
  const blocks: AiBlockId[] = [];
  for (const [index, item] of list.entries()) {
    if (!isAiBlockId(item)) {
      return fail(
        'AI_BLOCK_UNKNOWN',
        `Unknown block at blocks[${index}]: ${String(item)}`,
        `blocks[${index}]`
      );
    }
    if (blocks.includes(item)) {
      fail(
        'AI_FORMAT_INVALID',
        `Duplicated block at blocks[${index}]: ${item}`,
        `blocks[${index}]`
      );
    }
    blocks.push(item);
  }
  if (blocks.length === 0) {
    fail('AI_REQUIRED', 'Missing blocks', 'blocks');
  }
  return blocks;
};

const readScope = (value: unknown): AiScope => {
  if (value === undefined) return { groups: [], includeNotes: true };
  const scope = requireRecord(value, 'scope');
  return {
    groups:
      scope.groups === undefined
        ? []
        : readStringArray(scope.groups, 'scope.groups'),
    includeNotes:
      scope.includeNotes === undefined ? true : Boolean(scope.includeNotes),
  };
};

/**
 * Extracts the first valid JSON object from plain text or a Markdown
 * ` ```json ` fence. Throws `AI_FORMAT_INVALID` when nothing can be parsed.
 */
export const parseAiEnvelope = (text: string): unknown => {
  if (typeof text !== 'string' || !text.trim()) {
    fail('AI_FORMAT_INVALID', 'Empty document');
  }
  if (text.length > AI_MAX_BYTES) {
    fail('AI_LIMIT_EXCEEDED', 'Document is larger than 5 MB');
  }

  const candidates: string[] = [text.trim()];
  const fence = /```(?:json)?\s*([\s\S]*?)```/i.exec(text);
  if (fence?.[1]) candidates.push(fence[1].trim());

  const firstBrace = text.indexOf('{');
  const lastBrace = text.lastIndexOf('}');
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    candidates.push(text.slice(firstBrace, lastBrace + 1));
  }

  for (const candidate of candidates) {
    try {
      return JSON.parse(candidate) as unknown;
    } catch {
      // Try the next candidate.
    }
  }

  throw new AiImportError(
    'AI_FORMAT_INVALID',
    'Document is not valid JSON and has no JSON block'
  );
};

/** Validates and normalizes a parsed `pockettool-ai` envelope. */
export const validateAiEnvelope = (value: unknown): AiEnvelope => {
  const envelope = requireRecord(value, 'envelope');

  if (envelope.format !== AI_FORMAT) {
    fail(
      'AI_FORMAT_INVALID',
      `Expected format "${AI_FORMAT}"`,
      'format'
    );
  }

  const formatVersion = requireNumber(envelope.formatVersion, 'formatVersion');
  if (formatVersion !== AI_FORMAT_VERSION) {
    fail(
      'AI_VERSION_UNSUPPORTED',
      `Unsupported format version ${formatVersion}`,
      'formatVersion'
    );
  }

  if (!AI_KINDS.includes(envelope.kind as AiKind)) {
    fail(
      'AI_FORMAT_INVALID',
      `Unsupported kind ${String(envelope.kind)}`,
      'kind'
    );
  }

  const createdAt = requireString(envelope.createdAt, 'createdAt');
  if (!isValidIsoDateTime(createdAt)) {
    fail('AI_DATE_INVALID', `Invalid createdAt "${createdAt}"`, 'createdAt');
  }

  const appVersion = requireString(envelope.appVersion, 'appVersion');
  const schemaVersion = requireNumber(envelope.schemaVersion, 'schemaVersion');
  if (!Number.isInteger(schemaVersion) || schemaVersion < 1) {
    fail(
      'AI_VERSION_UNSUPPORTED',
      `Invalid schema version ${schemaVersion}`,
      'schemaVersion'
    );
  }
  if (schemaVersion > SCHEMA_VERSION) {
    fail(
      'AI_VERSION_UNSUPPORTED',
      `Schema version ${schemaVersion} is newer than ${SCHEMA_VERSION}`,
      'schemaVersion'
    );
  }

  if (!AI_LOCALES.includes(envelope.locale as AiLocale)) {
    fail(
      'AI_FORMAT_INVALID',
      `Unsupported locale ${String(envelope.locale)}`,
      'locale'
    );
  }

  const currency = requireString(envelope.currency, 'currency');
  const promptToken = requireString(envelope.promptToken, 'promptToken');
  const blocks = readBlocks(envelope.blocks);
  const scope = readScope(envelope.scope);
  const context = readContext(envelope.context, 'context');

  if (envelope.data === undefined && envelope.kind !== 'agent') {
    fail('AI_REQUIRED', 'Missing data', 'data');
  }
  const data = readData(envelope.data, 'data');

  const entities = Object.values(data).reduce(
    (total, rows) => total + rows.length,
    0
  );
  if (entities > AI_MAX_ENTITIES) {
    fail(
      'AI_LIMIT_EXCEEDED',
      `Too many entities: ${entities} > ${AI_MAX_ENTITIES}`,
      'data'
    );
  }

  return {
    format: AI_FORMAT,
    formatVersion: AI_FORMAT_VERSION,
    kind: envelope.kind as AiKind,
    createdAt,
    appVersion,
    schemaVersion,
    locale: envelope.locale as AiLocale,
    currency,
    promptToken,
    blocks,
    scope,
    context,
    data,
    template:
      envelope.template === undefined
        ? undefined
        : readData(envelope.template, 'template'),
  };
};

/** Builds a well-formed envelope with the current contract constants. */
export const createAiEnvelope = (
  input: CreateAiEnvelopeInput
): AiEnvelope => ({
  format: AI_FORMAT,
  formatVersion: AI_FORMAT_VERSION,
  kind: input.kind ?? 'data',
  createdAt: toIsoDateTime(input.now ?? Date.now()),
  appVersion: input.appVersion,
  schemaVersion: input.schemaVersion ?? SCHEMA_VERSION,
  locale: input.locale ?? 'es',
  currency: input.currency ?? 'USD',
  promptToken: input.promptToken,
  blocks: [...input.blocks],
  scope: {
    groups: [...(input.scope?.groups ?? [])],
    includeNotes: input.scope?.includeNotes ?? true,
  },
  context: input.context
    ? {
        groups: input.context.groups ?? [],
        people: input.context.people ?? [],
        fixeds: input.context.fixeds ?? [],
        savings: input.context.savings ?? [],
        shoppingLists: input.context.shoppingLists ?? [],
        financings: input.context.financings ?? [],
        vehicles: input.context.vehicles ?? [],
        bags: input.context.bags ?? [],
        catalogs: {
          recordTypes: input.context.catalogs?.recordTypes ?? [],
          categories: input.context.catalogs?.categories ?? [],
          paymentMethods: input.context.catalogs?.paymentMethods ?? [],
          paymentTypes: input.context.catalogs?.paymentTypes ?? [],
        },
      }
    : emptyAiContext(),
  data: input.data ?? {},
  template: input.template,
});
