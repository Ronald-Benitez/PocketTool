import Constants from 'expo-constants';
import { useSQLiteContext, type SQLiteDatabase } from 'expo-sqlite';
import { useCallback, useEffect, useState } from 'react';

import {
  APP_SCHEMA,
  SCHEMA_VERSION,
  type TableName,
} from '@/src/db/schema/tables';
import {
  AI_BLOCKS,
  AI_BLOCK_IDS,
  getAiBlocks,
  isAiBlockId,
} from '@/src/domain/ai/blocks';
import {
  createAiEnvelope,
  emptyAiContext,
} from '@/src/domain/ai/contract';
import { toIsoDate } from '@/src/domain/ai/dates';
import { AiImportError } from '@/src/domain/ai/errors';
import { centsToMoney } from '@/src/domain/ai/money';
import { buildPromptTokenFromContext } from '@/src/domain/ai/prompts/fingerprint';
import { parseRef, refFor } from '@/src/domain/ai/refs';
import {
  serializeTable,
  type AiResolvedReference,
  type AiSerializableColumn,
} from '@/src/domain/ai/serialize';
import type {
  AiBlockId,
  AiContext,
  AiData,
  AiEnvelope,
  AiExportOptions,
  AiExportStats,
  AiLocale,
} from '@/src/domain/ai/types';
import type { FeatureId } from '@/src/features/types';
import { useFeatures } from '@/src/features/store';
import { useLanguage } from '@/src/lang/LanguageContext';
import { ORM } from '@/src/orm';
import { groupPeriodFromRow } from '@/src/domain/groups/period';

import {
  filterSharedAllocations,
  filterSharedParticipants,
  filterVehicleExpenseLinks,
} from './filters';

type Row = Record<string, unknown>;

export type AiExportMeta = {
  appVersion: string;
  locale: AiLocale;
  currency?: string;
  schemaVersion?: number;
  now?: number;
  enabled?: Partial<Record<FeatureId, boolean>>;
};

export type AiExportResult = {
  envelope: AiEnvelope;
  stats: AiExportStats;
};

const asString = (value: unknown): string =>
  typeof value === 'string' ? value : '';

const asNumber = (value: unknown, fallback = 0): number =>
  typeof value === 'number' && Number.isFinite(value) ? value : fallback;

const asId = (value: unknown): number | null => {
  if (value === null || value === undefined || value === '') return null;
  const number = typeof value === 'number' ? value : Number(value);
  return Number.isInteger(number) && number >= 0 ? number : null;
};

const asTimestamp = (value: unknown): number | null =>
  typeof value === 'number' && Number.isFinite(value) ? value : null;

const hasColumn = (table: TableName, column: string): boolean =>
  APP_SCHEMA[table].columns.some((entry) => entry.name === column);

const loadRows = async (
  db: SQLiteDatabase,
  table: TableName
): Promise<Row[]> =>
  (await new ORM(db, table).getAll()) as unknown as Row[];

/**
 * Export order is dependency-friendly: records are read before vehicle links
 * and shared rows so their included IDs can filter the children.
 */
const EXPORT_BLOCK_ORDER: AiBlockId[] = [
  'catalogs',
  'groups',
  'people',
  'budgets',
  'shopping',
  'fixeds',
  'financings',
  'savings',
  'records',
  'vehicle',
  'bags',
  'shared',
  'closings',
];

const OWNER_TABLES: Record<string, TableName> = {
  fixed: 'Fixed',
  financing: 'Financings',
  saving: 'Savings',
  record: 'Records',
};

const SOURCE_TABLES: Record<string, TableName> = {
  fixed: 'Fixed',
  saving: 'Savings',
  financing: 'Financings',
  vehicle_fuel: 'VehicleFuelEntries',
  vehicle_maintenance: 'VehicleMaintenance',
  shopping: 'ShoppingLists',
  credit: 'PaidCredits',
};

/**
 * Resolves the few internal `_id` columns that have no FK metadata in
 * `APP_SCHEMA`. Unresolved IDs are never exported as raw numbers.
 */
const resolveUnreferenced = (
  table: string,
  column: AiSerializableColumn,
  row: Row
): AiResolvedReference | null => {
  const id = asId(row[column.name]);
  if (id === null) return null;

  if (table === 'FinancingPayments' && column.name === 'record_id') {
    return { table: 'Records', id };
  }

  if (column.name === 'owner_id') {
    const target = OWNER_TABLES[asString(row.owner_type)];
    return target ? { table: target, id } : null;
  }

  if (column.name === 'source_id') {
    const target = SOURCE_TABLES[asString(row.source_kind)];
    return target ? { table: target, id } : null;
  }

  return null;
};

const GROUP_CHILDREN: Partial<
  Record<TableName, { parent: TableName; localColumn: string }>
> = {
  BudgetLines: { parent: 'BudgetPlans', localColumn: 'budget_plan_id' },
  GroupClosingLines: {
    parent: 'GroupClosings',
    localColumn: 'closing_id',
  },
};

const normalizeRefIds = (
  values: readonly string[] | undefined,
  table: TableName
): Set<number> => {
  const ids = new Set<number>();
  for (const value of values ?? []) {
    const parsed = parseRef(value);
    if (parsed && parsed.table === table) {
      ids.add(parsed.id);
      continue;
    }
    if (/^\d+$/.test(value)) ids.add(Number(value));
  }
  return ids;
};

const normalizeGroupIds = (groups: readonly string[] | undefined): Set<number> =>
  normalizeRefIds(groups, 'Groups');

type EntitySelection = {
  savings: Set<number>;
  people: Set<number>;
  shoppingLists: Set<number>;
  fixeds: Set<number>;
  financings: Set<number>;
  vehicles: Set<number>;
  bags: Set<number>;
};

const buildEntitySelection = (options: AiExportOptions): EntitySelection => ({
  savings: normalizeRefIds(options.savings, 'Savings'),
  people: normalizeRefIds(options.people, 'People'),
  shoppingLists: normalizeRefIds(options.shoppingLists, 'ShoppingLists'),
  fixeds: normalizeRefIds(options.fixeds, 'Fixed'),
  financings: normalizeRefIds(options.financings, 'Financings'),
  vehicles: normalizeRefIds(options.vehicles, 'Vehicles'),
  bags: normalizeRefIds(options.bags, 'Bags'),
});

const ENTITY_DIRECT: Partial<Record<TableName, keyof EntitySelection>> = {
  Savings: 'savings',
  People: 'people',
  ShoppingLists: 'shoppingLists',
  Fixed: 'fixeds',
  Financings: 'financings',
  Vehicles: 'vehicles',
  Bags: 'bags',
};

const ENTITY_CHILDREN: Partial<
  Record<TableName, { parent: TableName; localColumn: string }>
> = {
  SavingsHistory: { parent: 'Savings', localColumn: 'savings_id' },
  ShoppingListItems: {
    parent: 'ShoppingLists',
    localColumn: 'shopping_list_id',
  },
  FinancingPayments: { parent: 'Financings', localColumn: 'financing_id' },
  FinancingAdjustments: { parent: 'Financings', localColumn: 'financing_id' },
  VehicleFuelEntries: { parent: 'Vehicles', localColumn: 'vehicle_id' },
  VehicleMaintenance: { parent: 'Vehicles', localColumn: 'vehicle_id' },
  VehicleMaintenanceItems: {
    parent: 'VehicleMaintenance',
    localColumn: 'maintenance_id',
  },
  VehicleReminders: { parent: 'Vehicles', localColumn: 'vehicle_id' },
  BagItems: { parent: 'Bags', localColumn: 'bag_id' },
};

const hasAnyEntitySelection = (selection: EntitySelection): boolean =>
  Object.values(selection).some((ids) => ids.size > 0);

const filterRowsByEntitySelection = (
  table: TableName,
  rows: Row[],
  selection: EntitySelection,
  includedIds: Map<TableName, Set<number>>
): Row[] => {
  const direct = ENTITY_DIRECT[table];
  if (direct) {
    const ids = selection[direct];
    if (ids.size === 0) return rows;
    return rows.filter((row) => {
      const id = asId(row.id);
      return id !== null && ids.has(id);
    });
  }

  const child = ENTITY_CHILDREN[table];
  let filtered = rows;
  if (child) {
    const parents = includedIds.get(child.parent);
    if (!parents || parents.size === 0) return [];
    filtered = rows.filter((row) => {
      const parentId = asId(row[child.localColumn]);
      return parentId !== null && parents.has(parentId);
    });
  }

  if (
    selection.people.size > 0 &&
    (table === 'PersonSettlements' ||
      table === 'SharedExpenseParticipants' ||
      table === 'SharedPaymentAllocations') &&
    hasColumn(table, 'person_id')
  ) {
    return filtered.filter((row) => {
      const personId = asId(row.person_id);
      return personId !== null && selection.people.has(personId);
    });
  }

  return filtered;
};

const filterRowsByGroup = (
  table: TableName,
  rows: Row[],
  groupIds: Set<number>,
  includedParents: Map<TableName, Set<number>>
): Row[] => {
  if (groupIds.size === 0) return rows;

  if (table === 'Groups') {
    return rows.filter((row) => {
      const id = asId(row.id);
      return id !== null && groupIds.has(id);
    });
  }

  if (hasColumn(table, 'group_id')) {
    return rows.filter((row) => {
      const groupId = asId(row.group_id);
      return groupId !== null && groupIds.has(groupId);
    });
  }

  const child = GROUP_CHILDREN[table];
  if (child) {
    const parents = includedParents.get(child.parent) ?? new Set<number>();
    return rows.filter((row) => {
      const parentId = asId(row[child.localColumn]);
      return parentId !== null && parents.has(parentId);
    });
  }

  return rows;
};

const rememberIncludedIds = (
  table: TableName,
  rows: Row[],
  includedIds: Map<TableName, Set<number>>
) => {
  const ids = new Set<number>();
  for (const row of rows) {
    const id = asId(row.id);
    if (id !== null) ids.add(id);
  }
  includedIds.set(table, ids);
};

const loadContext = async (db: SQLiteDatabase): Promise<AiContext> => {
  const [
    groups,
    recordTypes,
    categories,
    paymentTypes,
    paymentMethods,
    people,
    fixeds,
    savings,
    shoppingLists,
    financings,
    vehicles,
    bags,
  ] = await Promise.all([
    loadRows(db, 'Groups'),
    loadRows(db, 'RecordTypes'),
    loadRows(db, 'Categories'),
    loadRows(db, 'PaymentTypes'),
    loadRows(db, 'PaymentMethods'),
    loadRows(db, 'People'),
    loadRows(db, 'Fixed'),
    loadRows(db, 'Savings'),
    loadRows(db, 'ShoppingLists'),
    loadRows(db, 'Financings'),
    loadRows(db, 'Vehicles'),
    loadRows(db, 'Bags'),
  ]);

  const paymentTypeNames = new Map<number, string>();
  for (const paymentType of paymentTypes) {
    const id = asId(paymentType.id);
    if (id !== null) {
      paymentTypeNames.set(id, asString(paymentType.payment_type_name));
    }
  }

  const recordTypeNames = new Map<number, string>();
  for (const recordType of recordTypes) {
    const id = asId(recordType.id);
    if (id !== null) {
      recordTypeNames.set(id, asString(recordType.type_name));
    }
  }

  const categoryNames = new Map<number, string>();
  for (const category of categories) {
    const id = asId(category.id);
    if (id !== null) {
      categoryNames.set(id, asString(category.category_name));
    }
  }

  const methodNames = new Map<number, string>();
  for (const method of paymentMethods) {
    const id = asId(method.id);
    if (id !== null) {
      methodNames.set(id, asString(method.method_name));
    }
  }

  const contextGroups = groups
    .flatMap((group) => {
      const id = asId(group.id);
      if (id === null) return [];
      const year = asNumber(group.year);
      const month = asNumber(group.month);
      const period = groupPeriodFromRow({
        year,
        month,
        period_start: asTimestamp(group.period_start),
        period_end: asTimestamp(group.period_end),
      });
      return [
        {
          ref: refFor('Groups', id),
          name: asString(group.group_name),
          year,
          month: month + 1,
          periodStart: toIsoDate(period.start),
          periodEnd: toIsoDate(period.end),
        },
      ];
    })
    .sort(
      (left, right) =>
        right.year - left.year ||
        right.month - left.month ||
        left.name.localeCompare(right.name)
    );

  const savingsContext = savings
    .flatMap((entry) => {
      const id = asId(entry.id);
      if (id === null) return [];
      return [
        {
          ref: refFor('Savings', id),
          name: asString(entry.saving_name),
          status: asString(entry.status) || null,
        },
      ];
    })
    .filter((entry) => entry.name.length > 0)
    .sort((left, right) => left.name.localeCompare(right.name));

  const shoppingListContext = shoppingLists
    .flatMap((entry) => {
      const id = asId(entry.id);
      if (id === null) return [];
      return [
        {
          ref: refFor('ShoppingLists', id),
          name: asString(entry.list_name),
          status: asString(entry.status) || null,
        },
      ];
    })
    .filter((entry) => entry.name.length > 0)
    .sort((left, right) => left.name.localeCompare(right.name));

  const financingContext = financings
    .flatMap((entry) => {
      const id = asId(entry.id);
      if (id === null) return [];
      return [
        {
          ref: refFor('Financings', id),
          name: asString(entry.name),
          kind: asString(entry.kind) || null,
          lender: asString(entry.lender) || null,
          status: asString(entry.status) || null,
        },
      ];
    })
    .filter((entry) => entry.name.length > 0)
    .sort((left, right) => left.name.localeCompare(right.name));

  const vehicleContext = vehicles
    .flatMap((entry) => {
      const id = asId(entry.id);
      if (id === null) return [];
      return [
        {
          ref: refFor('Vehicles', id),
          name: asString(entry.name),
          plate: asString(entry.plate) || null,
        },
      ];
    })
    .filter((entry) => entry.name.length > 0)
    .sort((left, right) => left.name.localeCompare(right.name));

  const bagContext = bags
    .flatMap((entry) => {
      const id = asId(entry.id);
      if (id === null) return [];
      return [
        {
          ref: refFor('Bags', id),
          name: asString(entry.bag_name),
        },
      ];
    })
    .filter((entry) => entry.name.length > 0)
    .sort((left, right) => left.name.localeCompare(right.name));

  const recordTypeContext = recordTypes
    .map((entry) => ({
      name: asString(entry.type_name),
      effect: asString(entry.effect) || '=',
    }))
    .filter((entry) => entry.name.length > 0)
    .sort((left, right) => left.name.localeCompare(right.name));

  const categoryContext = categories
    .map((entry) => asString(entry.category_name))
    .filter((name) => name.length > 0)
    .sort((left, right) => left.localeCompare(right));

  const paymentTypeContext = paymentTypes
    .map((entry) => asString(entry.payment_type_name))
    .filter((name) => name.length > 0)
    .sort((left, right) => left.localeCompare(right));

  const paymentMethodContext = paymentMethods
    .map((entry) => ({
      name: asString(entry.method_name),
      type:
        asId(entry.payment_type_id) !== null
          ? paymentTypeNames.get(asId(entry.payment_type_id) as number) ?? null
          : null,
    }))
    .filter((entry) => entry.name.length > 0)
    .sort((left, right) => left.name.localeCompare(right.name));

  const peopleContext = people
    .flatMap((person) => {
      const id = asId(person.id);
      if (id === null) return [];
      return [
        {
          ref: refFor('People', id),
          name: asString(person.name),
          active: Boolean(person.is_active),
        },
      ];
    })
    .sort((left, right) => left.name.localeCompare(right.name));

  const fixedContext = fixeds
    .flatMap((fixed) => {
      const id = asId(fixed.id);
      if (id === null) return [];
      return [
        {
          ref: refFor('Fixed', id),
          name: asString(fixed.fixed_name),
          amount: centsToMoney(asNumber(fixed.fixed_amount)),
          recordType:
            recordTypeNames.get(asId(fixed.record_type_id) as number) ?? null,
          category:
            categoryNames.get(asId(fixed.category_id) as number) ?? null,
          paymentMethod:
            methodNames.get(asId(fixed.payment_method_id) as number) ?? null,
          day: asNumber(fixed.fixed_day),
        },
      ];
    })
    .sort((left, right) => left.name.localeCompare(right.name));

  return {
    groups: contextGroups,
    catalogs: {
      recordTypes: recordTypeContext,
      categories: categoryContext,
      paymentMethods: paymentMethodContext,
      paymentTypes: paymentTypeContext,
    },
    people: peopleContext,
    fixeds: fixedContext,
    savings: savingsContext,
    shoppingLists: shoppingListContext,
    financings: financingContext,
    vehicles: vehicleContext,
    bags: bagContext,
  };
};

/**
 * Keeps the complete catalogs/people/fixeds but narrows groups to the export
 * scope. Exported for tests: the prompt token must be built from the complete
 * context, not this filtered copy.
 */
export const selectContextGroups = (
  context: AiContext,
  groupIds: Set<number>
): AiContext => {
  if (groupIds.size === 0) return context;
  return {
    ...context,
    groups: context.groups.filter((group) => {
      const parsed = parseRef(group.ref);
      return parsed !== null && groupIds.has(parsed.id);
    }),
  };
};

const selectContextEntities = (
  context: AiContext,
  selection: EntitySelection
): AiContext => {
  const keep = <T extends { ref: string }>(
    entries: T[] | undefined,
    ids: Set<number>
  ): T[] | undefined =>
    !entries || ids.size === 0
      ? entries
      : entries.filter((entry) => {
          const parsed = parseRef(entry.ref);
          return parsed !== null && ids.has(parsed.id);
        });

  return {
    ...context,
    people: keep(context.people, selection.people) ?? [],
    fixeds: keep(context.fixeds, selection.fixeds) ?? [],
    savings: keep(context.savings, selection.savings),
    shoppingLists: keep(context.shoppingLists, selection.shoppingLists),
    financings: keep(context.financings, selection.financings),
    vehicles: keep(context.vehicles, selection.vehicles),
    bags: keep(context.bags, selection.bags),
  };
};

const emptyStats = (): AiExportStats =>
  AI_BLOCK_IDS.reduce((stats, id) => {
    stats[id] = 0;
    return stats;
  }, {} as AiExportStats);

const resolveSelectedBlocks = (
  options: AiExportOptions,
  enabled?: Partial<Record<FeatureId, boolean>>
): AiBlockId[] => {
  const available = new Set(getAiBlocks(enabled).map((block) => block.id));
  if (!options.blocks || options.blocks.length === 0) {
    return EXPORT_BLOCK_ORDER.filter((id) => available.has(id));
  }

  for (const id of options.blocks) {
    if (!isAiBlockId(id)) {
      throw new AiImportError(
        'AI_BLOCK_UNKNOWN',
        `Unknown AI block: ${String(id)}`
      );
    }
  }

  const requested = new Set(options.blocks);
  return EXPORT_BLOCK_ORDER.filter(
    (id) => requested.has(id) && available.has(id)
  );
};

/**
 * Collects every selected block through the ORM and returns a complete
 * `pockettool-ai` envelope plus per-block counts.
 */
export const collectAiData = async (
  db: SQLiteDatabase,
  options: AiExportOptions,
  meta: AiExportMeta
): Promise<AiExportResult> => {
  const groupIds = normalizeGroupIds(options.groups);
  const entitySelection = buildEntitySelection(options);
  const selectedBlocks = resolveSelectedBlocks(options, meta.enabled);
  const includeNotes = options.includeNotes !== false;
  const completeContext = await loadContext(db);
  const exportContext = selectContextEntities(
    selectContextGroups(completeContext, groupIds),
    entitySelection
  );
  const schemaVersion = meta.schemaVersion ?? SCHEMA_VERSION;
  // The token describes the catalogs/groups/people of the whole database, so
  // exporting one group must not make the agent look out of date.
  const promptToken = buildPromptTokenFromContext(
    completeContext,
    schemaVersion
  );

  const data: AiData = {};
  const stats = emptyStats();
  const includedIds = new Map<TableName, Set<number>>();

  for (const blockId of selectedBlocks) {
    for (const { table, collection } of AI_BLOCKS[blockId].tables) {
      const rows = await loadRows(db, table);
      let filtered = filterRowsByGroup(table, rows, groupIds, includedIds);
      if (hasAnyEntitySelection(entitySelection)) {
        filtered = filterRowsByEntitySelection(
          table,
          filtered,
          entitySelection,
          includedIds
        );
      }

      if (groupIds.size > 0 && table === 'SharedExpenseParticipants') {
        filtered = filterSharedParticipants(filtered, includedIds);
      }
      if (groupIds.size > 0 && table === 'SharedPaymentAllocations') {
        filtered = filterSharedAllocations(filtered, includedIds);
      }
      if (groupIds.size > 0 && table === 'VehicleExpenseLinks') {
        filtered = filterVehicleExpenseLinks(filtered, includedIds);
      }

      rememberIncludedIds(table, filtered, includedIds);
      data[collection] = serializeTable(APP_SCHEMA[table], filtered, {
        includeNotes,
        resolveReference: resolveUnreferenced,
      });
      stats[blockId] += filtered.length;
    }
  }

  const context =
    options.includeContext === false ? emptyAiContext() : exportContext;

  const envelope = createAiEnvelope({
    kind: options.kind ?? 'data',
    blocks: selectedBlocks,
    scope: {
      groups: [...groupIds].map((id) => refFor('Groups', id)),
      includeNotes,
    },
    context,
    data,
    appVersion: meta.appVersion,
    schemaVersion,
    locale: meta.locale,
    currency: meta.currency ?? 'USD',
    promptToken,
    now: meta.now,
  });

  return { envelope, stats };
};

/** Hook wrapper that supplies the database, locale and active feature flags. */
export const useAiExport = () => {
  const db = useSQLiteContext();
  const { language } = useLanguage();
  const enabled = useFeatures((state) => state.enabled);

  const exportData = useCallback(
    (options: AiExportOptions = {}): Promise<AiExportResult> =>
      collectAiData(db, options, {
        appVersion: Constants.expoConfig?.version ?? '0.0.0',
        locale: language,
        currency: 'USD',
        enabled,
      }),
    [db, enabled, language]
  );

  return { exportData };
};

export type AiPromptContextState = {
  context: AiContext | null;
  promptToken: string;
  loading: boolean;
  error: unknown;
  reload: () => Promise<void>;
};

/**
 * Loads the complete context (all groups) and the catalog token for the agent
 * prompt without collecting any business data.
 */
export const useAiPromptContext = (): AiPromptContextState => {
  const db = useSQLiteContext();
  const [context, setContext] = useState<AiContext | null>(null);
  const [promptToken, setPromptToken] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const completeContext = await loadContext(db);
      setContext(completeContext);
      setPromptToken(
        buildPromptTokenFromContext(completeContext, SCHEMA_VERSION)
      );
    } catch (caught) {
      setError(caught);
    } finally {
      setLoading(false);
    }
  }, [db]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { context, promptToken, loading, error, reload };
};
