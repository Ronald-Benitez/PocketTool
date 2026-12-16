import { toIsoDate } from './dates';
import { centsToMoney } from './money';
import { refFor } from './refs';

export type AiSerializableColumnKind = 'money' | 'timestamp' | 'boolean';

export type AiSerializableColumn = {
  name: string;
  kind?: AiSerializableColumnKind;
  references?: {
    table: string;
    column: string;
  };
};

export type AiSerializableTable = {
  name: string;
  columns: AiSerializableColumn[];
};

export type AiResolvedReference = {
  table: string;
  id: number;
};

export type AiReferenceResolver = (
  table: string,
  column: AiSerializableColumn,
  row: Record<string, unknown>
) => AiResolvedReference | null;

export type AiSerializeOptions = {
  includeNotes?: boolean;
  refFor?: (table: string, id: number) => string;
  resolveReference?: AiReferenceResolver;
  /** Extra columns to omit, on top of the default audit/internal list. */
  omitColumns?: string[];
};

const OMITTED_COLUMNS = new Set([
  'id',
  'created_at',
  'updated_at',
  'deleted_at',
]);

const NOTE_COLUMNS = new Set(['notes', 'description']);

const camelCase = (value: string): string =>
  value.replace(/_([a-z0-9])/g, (_match, letter: string) =>
    letter.toUpperCase()
  );

const referenceKey = (columnName: string): string => {
  const base = columnName.endsWith('_id')
    ? columnName.slice(0, -3)
    : columnName;
  return `${camelCase(base)}Ref`;
};

const normalizeValue = (
  column: AiSerializableColumn,
  value: unknown
): unknown => {
  if (value === null || value === undefined) return null;

  switch (column.kind) {
    case 'money':
      return centsToMoney(Number(value));
    case 'timestamp':
      return toIsoDate(Number(value));
    case 'boolean':
      return Boolean(value);
    default:
      if (column.name === 'month') return Number(value) + 1;
      return value;
  }
};

/**
 * Serializes one database row to the AI contract. Internal IDs and audit
 * columns are never copied; foreign keys become `<name>Ref` values.
 */
export const serializeRow = (
  table: AiSerializableTable,
  row: Record<string, unknown>,
  options: AiSerializeOptions = {}
): Record<string, unknown> => {
  const buildRef = options.refFor ?? refFor;
  const output: Record<string, unknown> = {};
  const extraOmitted = new Set(options.omitColumns ?? []);
  const rawId = row.id;

  if (typeof rawId === 'number' && Number.isInteger(rawId)) {
    output.ref = buildRef(table.name, rawId);
  }

  for (const column of table.columns) {
    if (OMITTED_COLUMNS.has(column.name)) continue;
    if (extraOmitted.has(column.name)) continue;
    if (options.includeNotes === false && NOTE_COLUMNS.has(column.name)) {
      continue;
    }

    const value = row[column.name];
    if (value === undefined) continue;

    if (column.references) {
      output[referenceKey(column.name)] =
        value === null ? null : buildRef(column.references.table, Number(value));
      continue;
    }

    if (column.name.endsWith('_id')) {
      const resolved =
        value === null
          ? null
          : options.resolveReference?.(table.name, column, row) ?? null;
      if (resolved) {
        output[referenceKey(column.name)] = buildRef(
          resolved.table,
          resolved.id
        );
      }
      // Unresolved internal IDs are skipped rather than leaked raw.
      continue;
    }

    output[camelCase(column.name)] = normalizeValue(column, value);
  }

  return output;
};

export const serializeTable = (
  table: AiSerializableTable,
  rows: readonly Record<string, unknown>[],
  options: AiSerializeOptions = {}
): Record<string, unknown>[] =>
  rows.map((row) => serializeRow(table, row, options));
