import { useSQLiteContext, type SQLiteDatabase } from 'expo-sqlite';
import { useCallback } from 'react';
import { z } from 'zod';

import { ORM } from '@/src/orm';
import { withExclusiveTransaction } from '@/src/db/transaction';
import type { TableName } from '@/src/db/schema/tables';
import {
  AI_BLOCKS,
  AI_BLOCK_IDS,
  isAiBlockEnabled,
  isAiBlockId,
} from '@/src/domain/ai/blocks';
import { validateAiEnvelope } from '@/src/domain/ai/contract';
import { calculateClosingTotals } from '@/src/domain/closing/calculator';
import type { ClosingLine } from '@/src/domain/closing/types';
import { AiImportError } from '@/src/domain/ai/errors';
import type {
  AiBlockId,
  AiEnvelope,
  AiIssue,
} from '@/src/domain/ai/types';
import type { FeatureId } from '@/src/features/types';
import { useFeatures } from '@/src/features/store';
import {
  insertSavingMovement,
  syncSavingTotals,
} from '@/src/db/repositories/savings';
import type {
  BudgetLine,
  GroupClosing,
  Saving,
  Vehicle,
} from '@/src/interfaces/schema';
import {
  bagInputSchema,
  bagItemInputSchema,
  budgetLineInputSchema,
  budgetPlanInputSchema,
  budgetTemplateInputSchema,
  budgetTemplateItemInputSchema,
  financingAdjustmentInputSchema,
  financingInputSchema,
  financingPaymentInputSchema,
  groupClosingInputSchema,
  groupClosingLineInputSchema,
  groupInputSchema,
  paidCreditInputSchema,
  paymentMethodInputSchema,
  personInputSchema,
  personSettlementInputSchema,
  recordInputSchema,
  savingInputSchema,
  savingMovementInputSchema,
  sharedAllocationInputSchema,
  sharedParticipantInputSchema,
  shoppingListInputSchema,
  shoppingListItemInputSchema,
  vehicleExpenseLinkInputSchema,
  vehicleFuelEntryInputSchema,
  vehicleInputSchema,
  vehicleMaintenanceInputSchema,
  vehicleMaintenanceItemInputSchema,
  vehicleReminderInputSchema,
} from '@/src/validation/entities';

import { refFor } from '@/src/domain/ai/refs';
import {
  AiRowReader,
  fieldPath,
  normalizeAiName,
  omitUndefined,
  zodIssuesToAi,
} from './importMapping';
import {
  aiCategorySchema,
  aiFixedSchema,
  aiPaymentTypeSchema,
  aiRecordTypeSchema,
} from './importSchemas';

type Row = Record<string, unknown>;

export type AiImportOptions = {
  createCatalogs?: boolean;
  createGroups?: boolean;
  enabled?: Partial<Record<FeatureId, boolean>>;
};

export type AiImportEntityPreview = {
  block: AiBlockId;
  collection: string;
  ref: string | null;
  action: 'create' | 'reuse';
  label: string;
  path: string;
};

export type AiImportCounts = {
  byBlock: Partial<Record<AiBlockId, number>>;
  byCollection: Record<string, number>;
  create: Record<string, number>;
  reuse: Record<string, number>;
};

export type AiImportPreview = {
  envelope: AiEnvelope | null;
  counts: AiImportCounts;
  entities: {
    create: AiImportEntityPreview[];
    reuse: AiImportEntityPreview[];
  };
  issues: AiIssue[];
  canApply: boolean;
};

export type AiImportApplyResult = {
  counts: AiImportCounts;
  refs: Record<string, string>;
};

const aiGroupClosingLineSchema = groupClosingLineInputSchema.extend({
  closing_id: z.number().int().positive(),
});

const SUPPORTED_BLOCK_IDS: AiBlockId[] = [
  'catalogs',
  'groups',
  'people',
  'budgets',
  'shopping',
  'fixeds',
  'financings',
  'savings',
  'vehicle',
  'bags',
  'records',
  'shared',
  'closings',
];

const SUPPORTED_BLOCKS = new Set<AiBlockId>(SUPPORTED_BLOCK_IDS);

const COLLECTION_META = new Map<
  string,
  { block: AiBlockId; table: TableName }
>();

for (const blockId of AI_BLOCK_IDS) {
  for (const table of AI_BLOCKS[blockId].tables) {
    COLLECTION_META.set(table.collection, {
      block: blockId,
      table: table.table,
    });
  }
}

const COLLECTION_ORDER = [
  'paymentTypes',
  'paymentMethods',
  'categories',
  'recordTypes',
  'groups',
  'people',
  'fixed',
  'budgetTemplates',
  'budgetTemplateItems',
  'budgetPlans',
  'budgetLines',
  'financings',
  'savings',
  'vehicles',
  'vehicleReminders',
  'bags',
  'bagItems',
  'paidCredits',
  'records',
  'financingPayments',
  'financingAdjustments',
  'savingsHistory',
  'vehicleFuelEntries',
  'vehicleMaintenance',
  'vehicleMaintenanceItems',
  'vehicleExpenseLinks',
  'shoppingLists',
  'shoppingListItems',
  'sharedExpenseParticipants',
  'sharedPaymentAllocations',
  'personSettlements',
  'groupClosings',
  'groupClosingLines',
];

const NESTED_COLLECTIONS: Record<
  string,
  { childKey: string; collection: string; parentRefKey: string }
> = {
  budgetTemplates: {
    childKey: 'items',
    collection: 'budgetTemplateItems',
    parentRefKey: 'budgetTemplateRef',
  },
  budgetPlans: {
    childKey: 'lines',
    collection: 'budgetLines',
    parentRefKey: 'budgetPlanRef',
  },
  shoppingLists: {
    childKey: 'items',
    collection: 'shoppingListItems',
    parentRefKey: 'shoppingListRef',
  },
  bags: {
    childKey: 'items',
    collection: 'bagItems',
    parentRefKey: 'bagRef',
  },
  groupClosings: {
    childKey: 'lines',
    collection: 'groupClosingLines',
    parentRefKey: 'closingRef',
  },
};

const OWNER_TYPE_BY_TABLE: Partial<Record<TableName, string>> = {
  Fixed: 'fixed',
  Financings: 'financing',
  Savings: 'saving',
  Records: 'record',
};

const OWNER_NAME_MAP: Record<string, string> = {
  fixed: 'fixeds',
  financing: 'financings',
  saving: 'savings',
};

type ExistingRefTarget = {
  kind: 'existing';
  id: number;
  table: TableName;
};
type PendingRefTarget = { kind: 'pending'; plan: EntityPlan };
type RefTarget = ExistingRefTarget | PendingRefTarget;

type EntityPlan = {
  seq: number;
  block: AiBlockId;
  collection: string;
  table: TableName;
  path: string;
  ref: string | null;
  label: string;
  action: 'create' | 'reuse';
  existingId: number | null;
  createdId: number | null;
  upsertOnReuse: boolean;
  fields: Record<string, unknown>;
};

type CollectionInput = {
  row: Row;
  path: string;
  ref: string | null;
  internalRef: string;
};

type CollectionSpec = {
  collection: string;
  block: AiBlockId;
  table: TableName;
  inputs: CollectionInput[];
  existingRows: Row[];
  build: (reader: AiRowReader) => Record<string, unknown> | null;
  existingKeys?: (row: Row) => string[];
  fieldKeys?: (fields: Record<string, unknown>) => string[];
  nameMap?: string;
  nameKey?: (fields: Record<string, unknown>) => string | null;
  existingNameKey?: (row: Row) => string | null;
  onTarget?: (
    fields: Record<string, unknown>,
    target: RefTarget,
    path: string
  ) => void;
  label: (fields: Record<string, unknown>, existing?: Row) => string;
  schema?: z.ZodTypeAny;
  upsertOnReuse?: boolean;
  dedupePlanned?: boolean;
  createAllowed?: boolean;
  createDisabledMessage?: string;
};

const isRecord = (value: unknown): value is Row =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const asId = (value: unknown): number | null => {
  if (value === null || value === undefined || value === '') return null;
  const number = typeof value === 'number' ? value : Number(value);
  return Number.isInteger(number) && number >= 0 ? number : null;
};

const asText = (value: unknown): string =>
  typeof value === 'string' ? value : '';

const asFloat = (value: unknown): number | null => {
  if (value === null || value === undefined || value === '') return null;
  const number = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(number) ? number : null;
};

const targetIdentity = (value: unknown): string => {
  if (isRefTarget(value)) {
    return value.kind === 'existing'
      ? `existing:${value.id}`
      : `pending:${value.plan.seq}`;
  }
  const id = asId(value);
  return id === null ? 'none' : `existing:${id}`;
};

const isRefTarget = (value: unknown): value is RefTarget =>
  isRecord(value) && (value.kind === 'existing' || value.kind === 'pending');

/**
 * Identity for "looks like the same record": group, local calendar day,
 * amount in cents and normalized name. Used only to warn, never to skip.
 */
const recordDuplicateKey = (
  groupId: number,
  amountCents: number,
  dateMs: number,
  name: string
): string => {
  const day = new Date(dateMs);
  return [
    groupId,
    day.getFullYear(),
    day.getMonth(),
    day.getDate(),
    amountCents,
    normalizeAiName(name),
  ].join('|');
};

const sameTarget = (left: RefTarget, right: RefTarget): boolean =>
  left.kind === 'existing' && right.kind === 'existing'
    ? left.id === right.id && left.table === right.table
    : left.kind === 'pending' && right.kind === 'pending'
      ? left.plan.seq === right.plan.seq
      : false;

const emptyCounts = (): AiImportCounts => ({
  byBlock: {},
  byCollection: {},
  create: {},
  reuse: {},
});

class ImportBuilder {
  private readonly existing = new Map<TableName, Row[]>();
  private readonly existingRefs = new Map<string, RefTarget>();
  private readonly maps: Record<string, Map<string, RefTarget>> = {
    paymentTypes: new Map(),
    paymentMethods: new Map(),
    categories: new Map(),
    recordTypes: new Map(),
    groups: new Map(),
    people: new Map(),
    fixeds: new Map(),
    budgetTemplates: new Map(),
    budgetPlans: new Map(),
    shoppingLists: new Map(),
    financings: new Map(),
    savings: new Map(),
    vehicles: new Map(),
    bags: new Map(),
    closings: new Map(),
    paidCredits: new Map(),
    financingPayments: new Map(),
    vehicleFuelEntries: new Map(),
    vehicleMaintenance: new Map(),
    records: new Map(),
  };
  private readonly groupNameIndex = new Map<string, RefTarget[]>();
  private readonly recordLinks = new Map<
    number,
    { kind: string; ownerKey: string }
  >();
  private readonly refs = new Map<string, RefTarget>();
  private readonly seenRecordKeys = new Set<string>();
  private readonly issues: AiIssue[] = [];
  private readonly entities = {
    create: [] as AiImportEntityPreview[],
    reuse: [] as AiImportEntityPreview[],
  };
  private readonly counts = emptyCounts();
  private readonly plans: EntityPlan[] = [];
  private readonly createdClosings: number[] = [];
  private readonly touchedSavings = new Set<number>();
  private envelope: AiEnvelope | null = null;
  private sequence = 0;
  private readonly options: AiImportOptions;

  constructor(
    private readonly db: SQLiteDatabase,
    private readonly rawEnvelope: unknown,
    options: AiImportOptions = {}
  ) {
    this.options = options;
  }

  async build(): Promise<void> {
    try {
      this.envelope = validateAiEnvelope(this.rawEnvelope);
    } catch (error) {
      this.captureError(error, undefined);
      return;
    }

    this.normalizeSimplifiedBudgets();
    this.validateBlocks(this.envelope);
    await this.loadExisting();
    const inputs = this.buildInputs(this.activeBlocks());
    await this.planCollections(inputs);
  }

  /**
   * Accepts the common flat shape some external AIs produce:
   * `data.budgets: [{ groupRef, category, limitAmount }]`.
   * It becomes one plan per group plus category lines. The canonical shape
   * (`budgetPlans` + `budgetLines` or nested `lines`) always wins.
   */
  private normalizeSimplifiedBudgets(): void {
    const envelope = this.envelope;
    if (!envelope) return;
    const data = envelope.data;
    const legacy = data.budgets;
    if (!Array.isArray(legacy) || legacy.length === 0) return;
    if (!envelope.blocks.includes('budgets')) return;
    if (
      (data.budgetPlans?.length ?? 0) > 0 ||
      (data.budgetLines?.length ?? 0) > 0
    ) {
      return;
    }

    const contextGroups = envelope.context.groups ?? [];
    const fallbackGroup =
      envelope.scope.groups[0] ?? contextGroups[0]?.ref ?? null;
    const planNameFallback =
      envelope.locale === 'es' ? 'Presupuesto IA' : 'AI budget';
    const recordTypes = envelope.context.catalogs.recordTypes ?? [];
    const fixedTypes = new Map(
      (envelope.context.fixeds ?? [])
        .filter((fixed) => fixed.category && fixed.recordType)
        .map((fixed) => [
          normalizeAiName(fixed.category as string),
          fixed.recordType as string,
        ])
    );
    const incomeWords = [
      'salary',
      'income',
      'sell',
      'sale',
      'return',
      'sueldo',
      'ingreso',
      'venta',
      'devol',
    ];
    const inferRecordType = (category: string): string =>
      fixedTypes.get(normalizeAiName(category)) ??
      (
        recordTypes.find((type) =>
          incomeWords.some((word) =>
            normalizeAiName(category).includes(word)
          )
            ? type.effect === '+'
            : type.effect === '-'
        ) ?? recordTypes[0]
      )?.name ??
      '';
    const plans = new Map<string, Record<string, unknown>>();
    const lines: Record<string, unknown>[] = [];
    let skipped = 0;

    legacy.forEach((row, index) => {
      const rawGroup =
        asText(row.groupRef) ||
        asText(row.group_idRef) ||
        asText(row.groupName) ||
        asText(row.group_name) ||
        asText(row.group) ||
        fallbackGroup ||
        '';
      const category =
        asText(row.categoryName) ||
        asText(row.category_name) ||
        asText(row.category);
      const amount =
        row.limitAmount ??
        row.limit_amount ??
        row.plannedAmount ??
        row.planned_amount ??
        row.amount;
      const recordType =
        asText(row.recordTypeName) ||
        asText(row.record_type_name) ||
        asText(row.recordType) ||
        (category ? inferRecordType(category) : '');

      if (
        !rawGroup ||
        !category ||
        !recordType ||
        amount === undefined ||
        amount === null ||
        amount === ''
      ) {
        skipped += 1;
        return;
      }

      const groupKey = normalizeAiName(rawGroup);
      let plan = plans.get(groupKey);
      if (!plan) {
        const contextMatch = contextGroups.find(
          (group) =>
            normalizeAiName(group.ref) === groupKey ||
            normalizeAiName(group.name) === groupKey
        );
        plan = {
          ref: `BudgetPlans:legacy-${plans.size + 1}`,
          groupRef: rawGroup,
          planName:
            contextMatch?.name ||
            asText(row.planName) ||
            asText(row.plan_name) ||
            planNameFallback,
          alertThresholdPercent: row.alertThresholdPercent ?? 80,
        };
        plans.set(groupKey, plan);
      }

      lines.push({
        ref: `BudgetLines:legacy-${index + 1}`,
        budgetPlanRef: plan.ref,
        categoryName: category,
        recordTypeName: recordType || undefined,
        scope: asText(row.scope) || 'category',
        plannedAmount: amount,
        priority: row.priority ?? 2,
        sortOrder: row.sortOrder ?? row.sort_order ?? index,
        notes: asText(row.notes) || undefined,
      });
    });

    if (plans.size === 0) return;

    data.budgetPlans = [...plans.values()];
    data.budgetLines = lines;
    delete data.budgets;
    this.addIssue(
      'AI_FORMAT_NORMALIZED',
      `Se convirtió el formato plano budgets en ${plans.size} plan(es) y ${
        lines.length
      } línea(s)${skipped > 0 ? `; se omitieron ${skipped} fila(s)` : ''}.`,
      'data.budgets',
      'budgets',
      'warning'
    );
  }

  preview(): AiImportPreview {
    return {
      envelope: this.envelope,
      counts: this.counts,
      entities: this.entities,
      issues: this.issues,
      canApply: !this.issues.some((issue) => issue.severity !== 'warning'),
    };
  }

  async apply(): Promise<AiImportApplyResult> {
    if (!this.envelope) {
      throw new AiImportError('AI_IMPORT_FAILED', 'Invalid envelope');
    }
    const firstError = this.issues.find(
      (issue) => issue.severity !== 'warning'
    );
    if (firstError) {
      throw new AiImportError('AI_IMPORT_FAILED', firstError.message, {
        path: firstError.path,
        block: firstError.block,
      });
    }

    for (const plan of this.plans) {
      if (plan.action === 'reuse' && !plan.upsertOnReuse) continue;
      await this.executePlan(plan);
    }
    // Re-sync after shared participants because they change own/shared totals.
    for (const savingId of this.touchedSavings) {
      await syncSavingTotals(this.db, savingId);
    }
    await this.refreshClosingTotals();

    const refs: Record<string, string> = {};
    for (const [ref, target] of this.refs) {
      if (ref.startsWith('__auto:')) continue;
      const table =
        target.kind === 'existing' ? target.table : target.plan.table;
      const id =
        target.kind === 'existing' ? target.id : target.plan.createdId;
      if (id !== null && id !== undefined) {
        refs[ref] = refFor(table, id);
      }
    }

    return { counts: this.counts, refs };
  }

  private activeBlocks(): Set<AiBlockId> {
    const active = new Set<AiBlockId>();
    if (!this.envelope) return active;
    for (const block of this.envelope.blocks) {
      if (
        SUPPORTED_BLOCKS.has(block) &&
        isAiBlockEnabled(block, this.options.enabled)
      ) {
        active.add(block);
      }
    }
    return active;
  }

  private validateBlocks(envelope: AiEnvelope): void {
    envelope.blocks.forEach((block, index) => {
      if (!isAiBlockId(block)) {
        this.addIssue(
          'AI_BLOCK_UNKNOWN',
          `Bloque desconocido: ${String(block)}`,
          `blocks[${index}]`,
          undefined
        );
        return;
      }
      if (!isAiBlockEnabled(block, this.options.enabled)) {
        this.addIssue(
          'AI_BLOCK_UNKNOWN',
          `Activa la sección para importar el bloque "${block}".`,
          `blocks[${index}]`,
          block
        );
        return;
      }
      if (!SUPPORTED_BLOCKS.has(block)) {
        this.addIssue(
          'AI_IMPORT_FAILED',
          `El bloque "${block}" se importará en una ola posterior.`,
          `blocks[${index}]`,
          block
        );
      }
    });

    for (const collection of Object.keys(envelope.data)) {
      const meta = COLLECTION_META.get(collection);
      if (!meta) {
        this.addIssue(
          'AI_FORMAT_INVALID',
          `Colección desconocida "${collection}" ignorada.`,
          `data.${collection}`,
          undefined,
          'warning'
        );
        continue;
      }
      if (!envelope.blocks.includes(meta.block)) {
        this.addIssue(
          'AI_FORMAT_INVALID',
          `La colección "${collection}" no está declarada en blocks y se ignorará.`,
          `data.${collection}`,
          meta.block,
          'warning'
        );
      }
    }
  }

  private async loadExisting(): Promise<void> {
    const tables = new Set<TableName>();
    for (const block of SUPPORTED_BLOCK_IDS) {
      for (const table of AI_BLOCKS[block].tables) tables.add(table.table);
    }

    for (const table of tables) {
      const rows = (await new ORM(this.db, table).getAll()) as unknown as Row[];
      this.existing.set(table, rows);
      for (const row of rows) {
        const id = asId(row.id);
        if (id !== null) {
          this.existingRefs.set(refFor(table, id), {
            kind: 'existing',
            id,
            table,
          });
        }
      }
    }

    this.registerExistingLookup('paymentTypes', 'PaymentTypes', (row) =>
      normalizeAiName(asText(row.payment_type_name))
    );
    this.registerExistingLookup('paymentMethods', 'PaymentMethods', (row) =>
      normalizeAiName(asText(row.method_name))
    );
    this.registerExistingLookup('categories', 'Categories', (row) =>
      normalizeAiName(asText(row.category_name))
    );
    this.registerExistingLookup('recordTypes', 'RecordTypes', (row) =>
      normalizeAiName(asText(row.type_name))
    );
    this.registerExistingLookup('groups', 'Groups', (row) =>
      this.groupKey(
        asText(row.group_name),
        asId(row.year) ?? 0,
        asId(row.month) ?? 0
      )
    );
    for (const row of this.existing.get('Groups') ?? []) {
      const id = asId(row.id);
      if (id === null) continue;
      const name = normalizeAiName(asText(row.group_name));
      const list = this.groupNameIndex.get(name) ?? [];
      list.push({ kind: 'existing', id, table: 'Groups' });
      this.groupNameIndex.set(name, list);
    }
    this.registerExistingLookup('people', 'People', (row) =>
      normalizeAiName(asText(row.name))
    );
    this.registerExistingLookup('fixeds', 'Fixed', (row) =>
      normalizeAiName(asText(row.fixed_name))
    );
    this.registerExistingLookup('budgetTemplates', 'BudgetTemplates', (row) =>
      normalizeAiName(asText(row.template_name))
    );
    this.registerExistingLookup('shoppingLists', 'ShoppingLists', (row) =>
      normalizeAiName(asText(row.list_name))
    );
    this.registerExistingLookup('financings', 'Financings', (row) =>
      normalizeAiName(asText(row.name))
    );
    this.registerExistingLookup('savings', 'Savings', (row) =>
      normalizeAiName(asText(row.saving_name))
    );
    this.registerExistingLookup('vehicles', 'Vehicles', (row) =>
      normalizeAiName(asText(row.name))
    );
    this.registerExistingLookup('bags', 'Bags', (row) =>
      normalizeAiName(asText(row.bag_name))
    );
    this.registerExistingLookup('closings', 'GroupClosings', (row) =>
      normalizeAiName(asText(row.close_name))
    );
  }

  private registerExistingLookup(
    mapName: string,
    table: TableName,
    keyOf: (row: Row) => string
  ): void {
    for (const row of this.existing.get(table) ?? []) {
      const id = asId(row.id);
      if (id === null) continue;
      const key = keyOf(row);
      if (key) {
        this.maps[mapName].set(key, { kind: 'existing', id, table });
      }
    }
  }

  private buildInputs(active: Set<AiBlockId>): Record<string, CollectionInput[]> {
    const inputs: Record<string, CollectionInput[]> = {};
    if (!this.envelope) return inputs;

    for (const [collection, rows] of Object.entries(this.envelope.data)) {
      const meta = COLLECTION_META.get(collection);
      if (!meta || !active.has(meta.block)) continue;
      if (!Array.isArray(rows)) continue;
      inputs[collection] = rows.map((row, index) => {
        const ref =
          isRecord(row) && typeof row.ref === 'string' ? row.ref : null;
        return {
          row: isRecord(row) ? row : {},
          path: `data.${collection}[${index}]`,
          ref,
          internalRef: ref ?? `__auto:${collection}:${index}`,
        };
      });
    }

    for (const [parentCollection, config] of Object.entries(
      NESTED_COLLECTIONS
    )) {
      const parents = inputs[parentCollection];
      if (!parents) continue;
      const meta = COLLECTION_META.get(config.collection);
      if (!meta || !active.has(meta.block)) continue;

      const children = inputs[config.collection] ?? [];
      for (const parent of parents) {
        const nested = parent.row[config.childKey];
        if (!Array.isArray(nested)) continue;
        nested.forEach((child, index) => {
          if (!isRecord(child)) return;
          const ref =
            typeof child.ref === 'string' ? child.ref : null;
          children.push({
            row: {
              ...child,
              [config.parentRefKey]: parent.internalRef,
            },
            path: `${parent.path}.${config.childKey}[${index}]`,
            ref,
            internalRef:
              ref ??
              `__auto:${config.collection}:${children.length}`,
          });
        });
      }
      inputs[config.collection] = children;
    }

    return inputs;
  }

  private async planCollections(
    inputs: Record<string, CollectionInput[]>
  ): Promise<void> {
    for (const collection of COLLECTION_ORDER) {
      const items = inputs[collection] ?? [];
      const meta = COLLECTION_META.get(collection);
      if (!meta) continue;
      switch (collection) {
        case 'paymentTypes':
          this.planPaymentTypes(items, meta.block);
          break;
        case 'paymentMethods':
          this.planPaymentMethods(items, meta.block);
          break;
        case 'categories':
          this.planCategories(items, meta.block);
          break;
        case 'recordTypes':
          this.planRecordTypes(items, meta.block);
          break;
        case 'groups':
          this.planGroups(items, meta.block);
          break;
        case 'people':
          this.planPeople(items, meta.block);
          break;
        case 'fixed':
          this.planFixeds(items, meta.block);
          break;
        case 'budgetTemplates':
          this.planBudgetTemplates(items, meta.block);
          break;
        case 'budgetTemplateItems':
          this.planBudgetTemplateItems(items, meta.block);
          break;
        case 'budgetPlans':
          this.planBudgetPlans(items, meta.block);
          break;
        case 'budgetLines':
          this.planBudgetLines(items, meta.block);
          break;
        case 'shoppingLists':
          this.planShoppingLists(items, meta.block);
          break;
        case 'shoppingListItems':
          this.planShoppingListItems(items, meta.block);
          break;
        case 'financings':
          this.planFinancings(items, meta.block);
          break;
        case 'savings':
          this.planSavings(items, meta.block);
          break;
        case 'vehicles':
          this.planVehicles(items, meta.block);
          break;
        case 'vehicleReminders':
          this.planVehicleReminders(items, meta.block);
          break;
        case 'bags':
          this.planBags(items, meta.block);
          break;
        case 'bagItems':
          this.planBagItems(items, meta.block);
          break;
        case 'groupClosings':
          this.planGroupClosings(items, meta.block);
          break;
        case 'groupClosingLines':
          this.planGroupClosingLines(items, meta.block);
          break;
        case 'paidCredits':
          this.planPaidCredits(items, meta.block);
          break;
        case 'records':
          this.planRecords(items, meta.block);
          break;
        case 'financingPayments':
          this.planFinancingPayments(items, meta.block);
          break;
        case 'financingAdjustments':
          this.planFinancingAdjustments(items, meta.block);
          break;
        case 'savingsHistory':
          this.planSavingsHistory(items, meta.block);
          break;
        case 'vehicleFuelEntries':
          this.planVehicleFuelEntries(items, meta.block);
          break;
        case 'vehicleMaintenance':
          this.planVehicleMaintenance(items, meta.block);
          break;
        case 'vehicleMaintenanceItems':
          this.planVehicleMaintenanceItems(items, meta.block);
          break;
        case 'vehicleExpenseLinks':
          this.planVehicleExpenseLinks(items, meta.block);
          break;
        case 'sharedExpenseParticipants':
          this.planSharedExpenseParticipants(items, meta.block);
          break;
        case 'sharedPaymentAllocations':
          this.planSharedPaymentAllocations(items, meta.block);
          break;
        case 'personSettlements':
          this.planPersonSettlements(items, meta.block);
          break;
        default:
          break;
      }
    }

    this.validateParticipantShares();
    this.validateVehicleLinks();
  }

  private planCollection(spec: CollectionSpec): void {
    const existingByKey = new Map<string, Row>();
    for (const row of spec.existingRows) {
      for (const key of spec.existingKeys?.(row) ?? []) {
        if (key) existingByKey.set(key, row);
      }
    }

    if (spec.nameMap && spec.existingNameKey) {
      for (const row of spec.existingRows) {
        const id = asId(row.id);
        if (id === null) continue;
        const key = spec.existingNameKey(row);
        if (key) {
          this.maps[spec.nameMap].set(key, {
            kind: 'existing',
            id,
            table: spec.table,
          });
        }
      }
    }

    const plannedByKey = new Map<string, RefTarget>();

    for (const input of spec.inputs) {
      const reader = new AiRowReader(input.row, input.path);
      const userRef = reader.takeString(['ref'], false);
      reader.consume('lines', 'items', '_help');

      let fields: Record<string, unknown> | null;
      try {
        fields = spec.build(reader);
      } catch (error) {
        this.captureError(error, spec.block, input.path);
        continue;
      }
      if (!fields) continue;

      this.validateFields(spec, fields, input.path);

      const keys = spec.fieldKeys?.(fields) ?? [];
      const existing =
        keys
          .map((key) => existingByKey.get(key))
          .find((row): row is Row => row !== undefined) ?? null;

      let target: RefTarget;
      let action: 'create' | 'reuse';
      const duplicate =
        spec.dedupePlanned === false
          ? null
          : keys
              .map((key) => plannedByKey.get(key))
              .find(
                (value): value is RefTarget => value !== undefined
              ) ?? null;

      if (existing && asId(existing.id) !== null) {
        target = {
          kind: 'existing',
          id: asId(existing.id) as number,
          table: spec.table,
        };
        action = 'reuse';
      } else if (duplicate) {
        target = duplicate;
        action = 'reuse';
        this.addIssue(
          'AI_FORMAT_INVALID',
          'Entidad duplicada en el archivo; se reutiliza la primera.',
          input.path,
          spec.block,
          'warning'
        );
      } else if (spec.createAllowed === false) {
        this.addIssue(
          'AI_REF_MISSING',
          spec.createDisabledMessage ??
            `La entidad "${input.ref ?? spec.collection}" no existe y la creación está desactivada.`,
          input.path,
          spec.block
        );
        this.warnUnused(reader, spec.block, input.path);
        continue;
      } else {
        const plan: EntityPlan = {
          seq: this.sequence,
          block: spec.block,
          collection: spec.collection,
          table: spec.table,
          path: input.path,
          ref: userRef,
          label: spec.label(fields, existing ?? undefined),
          action: 'create',
          existingId: null,
          createdId: null,
          upsertOnReuse: spec.upsertOnReuse ?? false,
          fields,
        };
        this.sequence += 1;
        target = { kind: 'pending', plan };
        action = 'create';
        this.plans.push(plan);
        if (spec.dedupePlanned !== false && keys.length > 0) {
          for (const key of keys) plannedByKey.set(key, target);
        }
        if (spec.nameMap && spec.nameKey) {
          const name = spec.nameKey(fields);
          if (name) this.maps[spec.nameMap].set(name, target);
        }
        spec.onTarget?.(fields, target, input.path);
      }

      if (existing && action === 'reuse' && spec.upsertOnReuse) {
        const plan: EntityPlan = {
          seq: this.sequence,
          block: spec.block,
          collection: spec.collection,
          table: spec.table,
          path: input.path,
          ref: userRef,
          label: spec.label(fields, existing),
          action: 'reuse',
          existingId: asId(existing.id),
          createdId: asId(existing.id),
          upsertOnReuse: true,
          fields,
        };
        this.sequence += 1;
        this.plans.push(plan);
      }

      this.registerRefs(input, userRef, target);
      this.addPreview(spec, input, userRef, action, fields, existing ?? undefined);
      this.warnUnused(reader, spec.block, input.path);
    }
  }

  private validateFields(
    spec: CollectionSpec,
    fields: Record<string, unknown>,
    path: string
  ): void {
    if (!spec.schema) return;
    try {
      spec.schema.parse(placeholderRefs(omitUndefined(fields)));
    } catch (error) {
      if (error instanceof z.ZodError) {
        this.issues.push(...zodIssuesToAi(error, path, spec.block));
      }
    }
  }

  private addPreview(
    spec: CollectionSpec,
    input: CollectionInput,
    userRef: string | null,
    action: 'create' | 'reuse',
    fields: Record<string, unknown>,
    existing?: Row
  ): void {
    const entry: AiImportEntityPreview = {
      block: spec.block,
      collection: spec.collection,
      ref: userRef,
      action,
      label: spec.label(fields, existing),
      path: input.path,
    };
    this.entities[action].push(entry);
    this.counts.byCollection[spec.collection] =
      (this.counts.byCollection[spec.collection] ?? 0) + 1;
    this.counts.byBlock[spec.block] =
      (this.counts.byBlock[spec.block] ?? 0) + 1;
    this.counts[action][spec.collection] =
      (this.counts[action][spec.collection] ?? 0) + 1;
  }

  private registerRefs(
    input: CollectionInput,
    userRef: string | null,
    target: RefTarget
  ): void {
    if (userRef) {
      const existing = this.refs.get(userRef);
      if (existing && !sameTarget(existing, target)) {
        this.addIssue(
          'AI_REF_DUPLICATE',
          `La referencia "${userRef}" está duplicada.`,
          fieldPath(input.path, 'ref'),
          undefined
        );
      } else {
        this.refs.set(userRef, target);
      }
    }
    this.refs.set(input.internalRef, target);
  }

  private warnUnused(
    reader: AiRowReader,
    block: AiBlockId,
    path: string
  ): void {
    for (const key of reader.unused()) {
      this.addIssue(
        'AI_FORMAT_INVALID',
        `Campo desconocido "${key}" ignorado.`,
        fieldPath(path, key),
        block,
        'warning'
      );
    }
  }

  private captureError(
    error: unknown,
    block: AiBlockId | undefined,
    fallbackPath?: string
  ): void {
    if (error instanceof AiImportError) {
      this.addIssue(
        error.code,
        error.message,
        error.path ?? fallbackPath,
        error.block ?? block
      );
      return;
    }
    const message = error instanceof Error ? error.message : String(error);
    this.addIssue(
      'AI_IMPORT_FAILED',
      message,
      fallbackPath,
      block
    );
  }

  private addIssue(
    code: AiIssue['code'],
    message: string,
    path?: string,
    block?: AiBlockId,
    severity: AiIssue['severity'] = 'error'
  ): void {
    this.issues.push({ code, message, path, block, severity });
  }

  /**
   * Non-blocking warning when a record being created matches (same group,
   * local day, amount and name) another record in the file or in the database.
   * The import still proceeds: the user decides in the preview.
   */
  private warnDuplicateRecord(
    fields: Record<string, unknown>,
    path: string
  ): void {
    const amount = asId(fields.amount);
    const date = asId(fields.date);
    const group = fields.group_id;
    const name = asText(fields.record_name);
    if (
      amount === null ||
      date === null ||
      !name.trim() ||
      !isRefTarget(group) ||
      group.kind !== 'existing'
    ) {
      return;
    }

    const key = recordDuplicateKey(group.id, amount, date, name);
    const duplicatedInFile = this.seenRecordKeys.has(key);
    this.seenRecordKeys.add(key);

    const duplicatedInDatabase =
      !duplicatedInFile &&
      (this.existing.get('Records') ?? []).some((row) => {
        const rowGroup = asId(row.group_id);
        const rowAmount = asId(row.amount);
        const rowDate = asId(row.date);
        if (rowGroup === null || rowAmount === null || rowDate === null) {
          return false;
        }
        return (
          recordDuplicateKey(
            rowGroup,
            rowAmount,
            rowDate,
            asText(row.record_name)
          ) === key
        );
      });

    if (!duplicatedInFile && !duplicatedInDatabase) return;
    this.addIssue(
      'AI_DUPLICATE_WARNING',
      duplicatedInFile
        ? 'Ya hay un registro igual en este archivo; revisa si es el mismo movimiento.'
        : 'Ya existe un registro con el mismo grupo, fecha, monto y nombre; revisa si es el mismo movimiento.',
      path,
      'records',
      'warning'
    );
  }

  private resolveRelation(
    reader: AiRowReader,
    {
      refKeys,
      nameKeys,
      mapName,
      path,
      required = false,
    }: {
      refKeys: string[];
      nameKeys: string[];
      mapName: string;
      path: string;
      required?: boolean;
    }
  ): RefTarget | null {
    let attempted = false;
    const rawRef = reader.take(...refKeys);
    if (typeof rawRef === 'string' && rawRef.trim()) {
      attempted = true;
      const trimmed = rawRef.trim();
      const direct =
        this.refs.get(trimmed) ?? this.existingRefs.get(trimmed) ?? null;
      if (direct) return direct;

      const byName = this.lookupName(mapName, trimmed);
      if (byName) return byName;
    }

    const rawName = reader.take(...nameKeys);
    if (typeof rawName === 'string' && rawName.trim()) {
      attempted = true;
      const byName = this.lookupName(mapName, rawName);
      if (byName) return byName;
    }

    if (required || attempted) {
      this.addIssue(
        'AI_REF_MISSING',
        `No se pudo resolver ${refKeys[0]} en ${path}.`,
        fieldPath(path, refKeys[0] ?? 'ref'),
        undefined
      );
    }
    return null;
  }

  private lookupName(
    mapName: string,
    raw: string
  ): RefTarget | null {
    const key = normalizeAiName(raw);
    return this.maps[mapName]?.get(key) ?? null;
  }

  private resolveGroup(
    reader: AiRowReader,
    path: string,
    required = false
  ): RefTarget | null {
    let attempted = false;
    const rawRef = reader.take('groupRef', 'group_idRef', 'groupRefId');
    if (typeof rawRef === 'string' && rawRef.trim()) {
      attempted = true;
      const trimmed = rawRef.trim();
      const direct =
        this.refs.get(trimmed) ?? this.existingRefs.get(trimmed) ?? null;
      if (direct) return direct;
      const byName = this.lookupName('groups', trimmed);
      if (byName) return byName;
      const unique = this.uniqueGroupByName(trimmed);
      if (unique) return unique;
    }

    const rawName = reader.take('groupName', 'group_name', 'group');
    if (typeof rawName === 'string' && rawName.trim()) {
      attempted = true;
      const year = reader.takeInteger(['year'], false);
      const month = reader.takeMonth(['month'], false);
      if (year !== null && month !== null) {
        const key = this.groupKey(rawName, year, month - 1);
        const byKey = this.maps.groups.get(key);
        if (byKey) return byKey;
      }
      const unique = this.uniqueGroupByName(rawName);
      if (unique) return unique;
    }

    if (required || attempted) {
      this.addIssue(
        'AI_REF_MISSING',
        `No se pudo resolver el grupo en ${path}.`,
        fieldPath(path, 'groupRef'),
        undefined
      );
    }
    return null;
  }

  private resolveImportedRecord(
    reader: AiRowReader,
    path: string,
    block: AiBlockId
  ): EntityPlan | null {
    const raw = reader.take(
      'recordRef',
      'record_idRef',
      'recordIdRef'
    );
    if (raw === undefined || raw === null || raw === '') {
      this.addIssue(
        'AI_LINK_SKIPPED',
        'Sin registro vinculado; no afecta resúmenes.',
        fieldPath(path, 'recordRef'),
        block,
        'warning'
      );
      return null;
    }
    if (typeof raw !== 'string') {
      this.addIssue(
        'AI_LINK_SKIPPED',
        'recordRef debe ser una referencia de texto.',
        fieldPath(path, 'recordRef'),
        block,
        'warning'
      );
      return null;
    }

    const target =
      this.refs.get(raw.trim()) ?? this.existingRefs.get(raw.trim()) ?? null;
    if (target?.kind === 'pending' && target.plan.collection === 'records') {
      return target.plan;
    }

    this.addIssue(
      'AI_LINK_SKIPPED',
      'El registro no viene en el bloque records de este archivo; se deja sin vínculo.',
      fieldPath(path, 'recordRef'),
      block,
      'warning'
    );
    return null;
  }

  private resolveRecordAny(
    reader: AiRowReader,
    path: string,
    required = false
  ): RefTarget | null {
    const raw = reader.take(
      'recordRef',
      'record_idRef',
      'recordIdRef'
    );
    if (raw === undefined || raw === null || raw === '') {
      if (required) {
        this.addIssue(
          'AI_REF_MISSING',
          'Falta recordRef.',
          fieldPath(path, 'recordRef'),
          'shared'
        );
      }
      return null;
    }
    if (typeof raw === 'string') {
      const target =
        this.refs.get(raw.trim()) ??
        this.existingRefs.get(raw.trim()) ??
        null;
      if (target) return target;
    }
    this.addIssue(
      'AI_REF_MISSING',
      'No se pudo resolver recordRef.',
      fieldPath(path, 'recordRef'),
      'shared'
    );
    return null;
  }

  private resolveOwner(
    reader: AiRowReader,
    path: string,
    required = false
  ): { ownerType: string | null; target: RefTarget | null } {
    const rawType = reader.takeString(['ownerType', 'owner_type']);
    const rawRef = reader.take('ownerRef', 'owner_idRef', 'ownerIdRef');
    let target: RefTarget | null = null;

    if (typeof rawRef === 'string' && rawRef.trim()) {
      target =
        this.refs.get(rawRef.trim()) ??
        this.existingRefs.get(rawRef.trim()) ??
        null;
      if (!target) {
        const mapName = rawType ? OWNER_NAME_MAP[rawType] : undefined;
        if (mapName) {
          target = this.lookupName(mapName, rawRef);
        }
      }
    }

    if (!target && rawType) {
      const ownerName = reader.takeString([
        'ownerName',
        'owner_name',
        'name',
      ]);
      const mapName = OWNER_NAME_MAP[rawType];
      if (ownerName && mapName) {
        target = this.lookupName(mapName, ownerName);
      }
    }

    const table =
      target?.kind === 'pending' ? target.plan.table : target?.table;
    const inferredType = table ? OWNER_TYPE_BY_TABLE[table] ?? null : null;
    const ownerType = rawType ?? inferredType;

    if (target && rawType && inferredType && rawType !== inferredType) {
      this.addIssue(
        'AI_REF_MISSING',
        'ownerType no coincide con la entidad de ownerRef.',
        fieldPath(path, 'ownerRef'),
        'shared'
      );
      return { ownerType, target: null };
    }

    if (required && !target) {
      this.addIssue(
        'AI_REF_MISSING',
        'No se pudo resolver el owner.',
        fieldPath(path, 'ownerRef'),
        'shared'
      );
    }

    return { ownerType, target };
  }

  private claimRecordLink(
    plan: EntityPlan,
    kind: string,
    owner: RefTarget | null,
    path: string
  ): boolean {
    const ownerKey = owner ? targetIdentity(owner) : 'none';
    const current = this.recordLinks.get(plan.seq);
    if (!current) {
      this.recordLinks.set(plan.seq, { kind, ownerKey });
      return true;
    }
    if (
      kind === 'saving' &&
      current.kind === 'saving' &&
      current.ownerKey === ownerKey
    ) {
      return true;
    }

    this.addIssue(
      'AI_FORMAT_INVALID',
      'El registro ya está vinculado a otra operación; se omite este vínculo.',
      path,
      'records',
      'warning'
    );
    return false;
  }

  private validateParticipantShares(): void {
    const existingTotals = new Map<string, number>();
    for (const row of this.existing.get('SharedExpenseParticipants') ?? []) {
      if (row.share_mode === 'amount') continue;
      const percent = asFloat(row.share_percent);
      if (percent === null) continue;
      const key = `${String(row.owner_type ?? '')}:existing:${String(
        row.owner_id ?? ''
      )}`;
      existingTotals.set(key, (existingTotals.get(key) ?? 0) + percent);
    }

    const plannedTotals = new Map<string, number>();
    const firstPath = new Map<string, string>();
    for (const plan of this.plans) {
      if (plan.collection !== 'sharedExpenseParticipants') continue;
      if (plan.fields.share_mode === 'amount') continue;
      const percent = plan.fields.share_percent;
      if (typeof percent !== 'number') continue;
      const key = `${String(plan.fields.owner_type ?? '')}:${targetIdentity(
        plan.fields.owner_id
      )}`;
      plannedTotals.set(key, (plannedTotals.get(key) ?? 0) + percent);
      if (!firstPath.has(key)) firstPath.set(key, plan.path);
    }

    for (const [key, total] of plannedTotals) {
      const overall = total + (existingTotals.get(key) ?? 0);
      if (overall <= 100.0001) continue;
      this.addIssue(
        'AI_FORMAT_INVALID',
        `La suma de repartos del owner supera 100% (${overall.toFixed(2)}%).`,
        firstPath.get(key),
        'shared',
        'warning'
      );
    }
  }

  private uniqueGroupByName(name: string): RefTarget | null {
    const list = this.groupNameIndex.get(normalizeAiName(name)) ?? [];
    return list.length === 1 ? list[0] : null;
  }

  private groupKey(name: string, year: number, month: number): string {
    return `${normalizeAiName(name)}|${year}|${month}`;
  }

  private targetFields(target: RefTarget): Record<string, unknown> | null {
    if (target.kind === 'pending') return target.plan.fields;
    return this.findExistingById(target, target.id);
  }

  private findExistingById(
    target: ExistingRefTarget,
    id: number
  ): Record<string, unknown> | null {
    return (
      (this.existing.get(target.table) ?? []).find(
        (entry) => asId(entry.id) === id
      ) ?? null
    );
  }

  private lineKey(
    plan: unknown,
    scope: unknown,
    category: unknown,
    recordType: unknown,
    fixed: unknown
  ): string {
    const normalizedScope = scope === 'fixed' ? 'fixed' : 'category';
    const tail =
      normalizedScope === 'fixed'
        ? `fixed:${targetIdentity(fixed)}`
        : `category:${targetIdentity(category)}:${targetIdentity(recordType)}`;
    return `${targetIdentity(plan)}|${normalizedScope}|${tail}`;
  }

  // -------------------------------------------------------------------------
  // Entity planners
  // -------------------------------------------------------------------------

  private planPaymentTypes(inputs: CollectionInput[], block: AiBlockId): void {
    this.planCollection({
      collection: 'paymentTypes',
      block,
      table: 'PaymentTypes',
      inputs,
      existingRows: this.existing.get('PaymentTypes') ?? [],
      schema: aiPaymentTypeSchema,
      createAllowed: this.options.createCatalogs !== false,
      createDisabledMessage:
        'No existe el tipo de pago y la creación de catálogos está desactivada.',
      existingKeys: (row) => [normalizeAiName(asText(row.payment_type_name))],
      fieldKeys: (fields) => [
        normalizeAiName(asText(fields.payment_type_name)),
      ],
      nameMap: 'paymentTypes',
      nameKey: (fields) => normalizeAiName(asText(fields.payment_type_name)),
      existingNameKey: (row) =>
        normalizeAiName(asText(row.payment_type_name)),
      label: (fields) => asText(fields.payment_type_name),
      build: (reader) => ({
        payment_type_name: reader.takeString(
          ['paymentTypeName', 'payment_type_name', 'name'],
          true
        ),
        payment_color: reader.takeString([
          'paymentColor',
          'payment_color',
          'color',
        ]),
      }),
    });
  }

  private planCategories(inputs: CollectionInput[], block: AiBlockId): void {
    this.planCollection({
      collection: 'categories',
      block,
      table: 'Categories',
      inputs,
      existingRows: this.existing.get('Categories') ?? [],
      schema: aiCategorySchema,
      createAllowed: this.options.createCatalogs !== false,
      createDisabledMessage:
        'No existe la categoría y la creación de catálogos está desactivada.',
      existingKeys: (row) => [normalizeAiName(asText(row.category_name))],
      fieldKeys: (fields) => [
        normalizeAiName(asText(fields.category_name)),
      ],
      nameMap: 'categories',
      nameKey: (fields) => normalizeAiName(asText(fields.category_name)),
      existingNameKey: (row) => normalizeAiName(asText(row.category_name)),
      label: (fields) => asText(fields.category_name),
      build: (reader) => ({
        category_name: reader.takeString(
          ['categoryName', 'category_name', 'name'],
          true
        ),
      }),
    });
  }

  private planRecordTypes(
    inputs: CollectionInput[],
    block: AiBlockId
  ): void {
    this.planCollection({
      collection: 'recordTypes',
      block,
      table: 'RecordTypes',
      inputs,
      existingRows: this.existing.get('RecordTypes') ?? [],
      schema: aiRecordTypeSchema,
      createAllowed: this.options.createCatalogs !== false,
      createDisabledMessage:
        'No existe el tipo de registro y la creación de catálogos está desactivada.',
      existingKeys: (row) => [normalizeAiName(asText(row.type_name))],
      fieldKeys: (fields) => [normalizeAiName(asText(fields.type_name))],
      nameMap: 'recordTypes',
      nameKey: (fields) => normalizeAiName(asText(fields.type_name)),
      existingNameKey: (row) => normalizeAiName(asText(row.type_name)),
      label: (fields) => asText(fields.type_name),
      build: (reader) => ({
        type_name: reader.takeString(
          ['typeName', 'type_name', 'name'],
          true
        ),
        effect: reader.takeString(['effect']) ?? '=',
        record_color: reader.takeString([
          'recordColor',
          'record_color',
          'color',
        ]),
      }),
    });
  }

  private planPaymentMethods(
    inputs: CollectionInput[],
    block: AiBlockId
  ): void {
    this.planCollection({
      collection: 'paymentMethods',
      block,
      table: 'PaymentMethods',
      inputs,
      existingRows: this.existing.get('PaymentMethods') ?? [],
      schema: paymentMethodInputSchema,
      createAllowed: this.options.createCatalogs !== false,
      createDisabledMessage:
        'No existe el método de pago y la creación de catálogos está desactivada.',
      existingKeys: (row) => [normalizeAiName(asText(row.method_name))],
      fieldKeys: (fields) => [normalizeAiName(asText(fields.method_name))],
      nameMap: 'paymentMethods',
      nameKey: (fields) => normalizeAiName(asText(fields.method_name)),
      existingNameKey: (row) => normalizeAiName(asText(row.method_name)),
      label: (fields) => asText(fields.method_name),
      build: (reader) => ({
        method_name: reader.takeString(
          ['methodName', 'method_name', 'name'],
          true
        ),
        payment_type_id: this.resolveRelation(reader, {
          refKeys: ['paymentTypeRef', 'payment_type_idRef'],
          nameKeys: ['paymentTypeName', 'payment_type_name', 'paymentType'],
          mapName: 'paymentTypes',
          path: reader.path,
        }),
        closing_date: reader.takeInteger(['closingDate', 'closing_date']),
        payment_date: reader.takeInteger(['paymentDate', 'payment_date']),
        is_credit_card: reader.takeBoolean(
          ['isCreditCard', 'is_credit_card'],
          false
        ),
        credit_limit: reader.takeMoney(['creditLimit', 'credit_limit']),
        visual_kind:
          reader.takeString(['visualKind', 'visual_kind']) ?? 'other',
        card_brand: reader.takeString(['cardBrand', 'card_brand']),
        card_style: reader.takeString(['cardStyle', 'card_style']),
        card_color: reader.takeString(['cardColor', 'card_color']),
        card_last4: reader.takeString(['cardLast4', 'card_last4']),
        card_holder: reader.takeString(['cardHolder', 'card_holder']),
        card_issuer: reader.takeString(['cardIssuer', 'card_issuer']),
      }),
    });
  }

  private planGroups(inputs: CollectionInput[], block: AiBlockId): void {
    this.planCollection({
      collection: 'groups',
      block,
      table: 'Groups',
      inputs,
      existingRows: this.existing.get('Groups') ?? [],
      schema: groupInputSchema,
      createAllowed: this.options.createGroups !== false,
      createDisabledMessage:
        'No existe el grupo y la creación de grupos está desactivada.',
      existingKeys: (row) => [
        this.groupKey(
          asText(row.group_name),
          asId(row.year) ?? 0,
          asId(row.month) ?? 0
        ),
      ],
      fieldKeys: (fields) => [
        this.groupKey(
          asText(fields.group_name),
          asId(fields.year) ?? 0,
          asId(fields.month) ?? 0
        ),
      ],
      nameMap: 'groups',
      nameKey: (fields) =>
        this.groupKey(
          asText(fields.group_name),
          asId(fields.year) ?? 0,
          asId(fields.month) ?? 0
        ),
      existingNameKey: (row) =>
        this.groupKey(
          asText(row.group_name),
          asId(row.year) ?? 0,
          asId(row.month) ?? 0
        ),
      onTarget: (fields, target) => {
        const name = normalizeAiName(asText(fields.group_name));
        const list = this.groupNameIndex.get(name) ?? [];
        list.push(target);
        this.groupNameIndex.set(name, list);
      },
      label: (fields) => asText(fields.group_name),
      build: (reader) => {
        const name = reader.takeString(
          ['groupName', 'group_name', 'name'],
          true
        ) as string;
        const goal = reader.takeMoney(['goal'], true) as number;
        const year = reader.takeInteger(['year'], true) as number;
        const month = reader.takeMonth(['month'], true) as number;
        return {
          group_name: name,
          goal,
          year,
          month: month - 1,
          period_start: reader.takeDate(['periodStart', 'period_start']),
          period_end: reader.takeDate(['periodEnd', 'period_end']),
          period_mode:
            reader.takeString(['periodMode', 'period_mode']) ??
            'calendar_month',
        };
      },
    });
  }

  private planPeople(inputs: CollectionInput[], block: AiBlockId): void {
    this.planCollection({
      collection: 'people',
      block,
      table: 'People',
      inputs,
      existingRows: this.existing.get('People') ?? [],
      schema: personInputSchema,
      existingKeys: (row) => [normalizeAiName(asText(row.name))],
      fieldKeys: (fields) => [normalizeAiName(asText(fields.name))],
      nameMap: 'people',
      nameKey: (fields) => normalizeAiName(asText(fields.name)),
      existingNameKey: (row) => normalizeAiName(asText(row.name)),
      label: (fields) => asText(fields.name),
      build: (reader) => ({
        name: reader.takeString(['name', 'personName', 'person_name'], true),
        notes: reader.takeString(['notes']),
        is_active: reader.takeBoolean(['isActive', 'is_active'], true),
      }),
    });
  }

  private planFixeds(inputs: CollectionInput[], block: AiBlockId): void {
    this.planCollection({
      collection: 'fixed',
      block,
      table: 'Fixed',
      inputs,
      existingRows: this.existing.get('Fixed') ?? [],
      schema: aiFixedSchema,
      existingKeys: (row) => [normalizeAiName(asText(row.fixed_name))],
      fieldKeys: (fields) => [normalizeAiName(asText(fields.fixed_name))],
      nameMap: 'fixeds',
      nameKey: (fields) => normalizeAiName(asText(fields.fixed_name)),
      existingNameKey: (row) => normalizeAiName(asText(row.fixed_name)),
      label: (fields) => asText(fields.fixed_name),
      build: (reader) => ({
        fixed_name: reader.takeString(
          ['fixedName', 'fixed_name', 'name'],
          true
        ),
        fixed_amount: reader.takeMoney(
          ['fixedAmount', 'fixed_amount', 'amount'],
          true
        ),
        fixed_day: reader.takeInteger(['fixedDay', 'fixed_day', 'day'], true),
        record_type_id: this.resolveRelation(reader, {
          refKeys: ['recordTypeRef', 'record_type_idRef'],
          nameKeys: ['recordTypeName', 'record_type_name', 'recordType'],
          mapName: 'recordTypes',
          path: reader.path,
        }),
        category_id: this.resolveRelation(reader, {
          refKeys: ['categoryRef', 'category_idRef'],
          nameKeys: ['categoryName', 'category_name', 'category'],
          mapName: 'categories',
          path: reader.path,
        }),
        payment_method_id: this.resolveRelation(reader, {
          refKeys: ['paymentMethodRef', 'payment_method_idRef'],
          nameKeys: [
            'paymentMethodName',
            'payment_method_name',
            'paymentMethod',
          ],
          mapName: 'paymentMethods',
          path: reader.path,
        }),
      }),
    });
  }

  private planBudgetTemplates(
    inputs: CollectionInput[],
    block: AiBlockId
  ): void {
    this.planCollection({
      collection: 'budgetTemplates',
      block,
      table: 'BudgetTemplates',
      inputs,
      existingRows: this.existing.get('BudgetTemplates') ?? [],
      schema: budgetTemplateInputSchema,
      existingKeys: (row) => [normalizeAiName(asText(row.template_name))],
      fieldKeys: (fields) => [
        normalizeAiName(asText(fields.template_name)),
      ],
      nameMap: 'budgetTemplates',
      nameKey: (fields) => normalizeAiName(asText(fields.template_name)),
      existingNameKey: (row) =>
        normalizeAiName(asText(row.template_name)),
      label: (fields) => asText(fields.template_name),
      build: (reader) => ({
        template_name: reader.takeString(
          ['templateName', 'template_name', 'name'],
          true
        ),
        description: reader.takeString(['description']),
        is_default: reader.takeBoolean(['isDefault', 'is_default'], false),
        notes: reader.takeString(['notes']),
      }),
    });
  }

  private planBudgetTemplateItems(
    inputs: CollectionInput[],
    block: AiBlockId
  ): void {
    this.planCollection({
      collection: 'budgetTemplateItems',
      block,
      table: 'BudgetTemplateItems',
      inputs,
      existingRows: [],
      schema: budgetTemplateItemInputSchema,
      label: () => 'Item de plantilla',
      build: (reader) => {
        const template = this.resolveRelation(reader, {
          refKeys: ['budgetTemplateRef', 'budget_template_idRef'],
          nameKeys: ['templateName', 'template_name', 'budgetTemplateName'],
          mapName: 'budgetTemplates',
          path: reader.path,
          required: true,
        });
        if (!template) return null;
        return {
          budget_template_id: template,
          amount: reader.takeMoney(['amount', 'plannedAmount'], true),
          record_type_id: this.resolveRelation(reader, {
            refKeys: ['recordTypeRef', 'record_type_idRef'],
            nameKeys: ['recordTypeName', 'record_type_name', 'recordType'],
            mapName: 'recordTypes',
            path: reader.path,
            required: true,
          }),
          category_id: this.resolveRelation(reader, {
            refKeys: ['categoryRef', 'category_idRef'],
            nameKeys: ['categoryName', 'category_name', 'category'],
            mapName: 'categories',
            path: reader.path,
            required: true,
          }),
          fixed_id: this.resolveRelation(reader, {
            refKeys: ['fixedRef', 'fixed_idRef'],
            nameKeys: ['fixedName', 'fixed_name', 'fixed'],
            mapName: 'fixeds',
            path: reader.path,
          }),
          scope: reader.takeString(['scope']) ?? 'category',
          priority: reader.takeInteger(['priority']) ?? 2,
          notes: reader.takeString(['notes']),
          sort_order: reader.takeInteger(['sortOrder', 'sort_order']) ?? 0,
        };
      },
    });
  }

  private planBudgetPlans(inputs: CollectionInput[], block: AiBlockId): void {
    this.planCollection({
      collection: 'budgetPlans',
      block,
      table: 'BudgetPlans',
      inputs,
      existingRows: this.existing.get('BudgetPlans') ?? [],
      schema: budgetPlanInputSchema,
      existingKeys: (row) => {
        const groupId = asId(row.group_id);
        return groupId === null ? [] : [`existing:${groupId}`];
      },
      fieldKeys: (fields) => [targetIdentity(fields.group_id)],
      nameMap: 'budgetPlans',
      nameKey: (fields) =>
        fields.plan_name ? normalizeAiName(asText(fields.plan_name)) : null,
      existingNameKey: (row) =>
        row.plan_name ? normalizeAiName(asText(row.plan_name)) : null,
      label: (fields) =>
        asText(fields.plan_name) || 'Plan de presupuesto',
      build: (reader) => {
        reader.consume('appliedTemplateAt', 'applied_template_at');
        const group = this.resolveGroup(reader, reader.path, true);
        if (!group) return null;
        return {
          group_id: group,
          template_id: this.resolveRelation(reader, {
            refKeys: ['templateRef', 'template_idRef'],
            nameKeys: ['templateName', 'template_name'],
            mapName: 'budgetTemplates',
            path: reader.path,
          }),
          plan_name: reader.takeString(['planName', 'plan_name', 'name']),
          alert_threshold_percent:
            reader.takeInteger([
              'alertThresholdPercent',
              'alert_threshold_percent',
            ]) ?? 80,
          notes: reader.takeString(['notes']),
        };
      },
    });
  }

  private planBudgetLines(inputs: CollectionInput[], block: AiBlockId): void {
    this.planCollection({
      collection: 'budgetLines',
      block,
      table: 'BudgetLines',
      inputs,
      existingRows: this.existing.get('BudgetLines') ?? [],
      schema: budgetLineInputSchema,
      dedupePlanned: false,
      upsertOnReuse: true,
      existingKeys: (row) => [
        this.lineKey(
          row.budget_plan_id,
          row.scope,
          row.category_id,
          row.record_type_id,
          row.fixed_id
        ),
      ],
      fieldKeys: (fields) => [
        this.lineKey(
          fields.budget_plan_id,
          fields.scope,
          fields.category_id,
          fields.record_type_id,
          fields.fixed_id
        ),
      ],
      label: () => 'Línea de presupuesto',
      build: (reader) => {
        reader.consume('templateItemRef', 'template_item_idRef');
        const plan = this.resolveRelation(reader, {
          refKeys: ['budgetPlanRef', 'budget_plan_idRef'],
          nameKeys: ['budgetPlanName', 'planName', 'plan_name'],
          mapName: 'budgetPlans',
          path: reader.path,
          required: true,
        });
        if (!plan) return null;

        let category = this.resolveRelation(reader, {
          refKeys: ['categoryRef', 'category_idRef'],
          nameKeys: ['categoryName', 'category_name', 'category'],
          mapName: 'categories',
          path: reader.path,
        });
        let recordType = this.resolveRelation(reader, {
          refKeys: ['recordTypeRef', 'record_type_idRef'],
          nameKeys: ['recordTypeName', 'record_type_name', 'recordType'],
          mapName: 'recordTypes',
          path: reader.path,
        });
        const fixed = this.resolveRelation(reader, {
          refKeys: ['fixedRef', 'fixed_idRef'],
          nameKeys: ['fixedName', 'fixed_name', 'fixed'],
          mapName: 'fixeds',
          path: reader.path,
        });
        const scope = reader.takeString(['scope']) ?? 'category';

        if (scope === 'fixed' && fixed) {
          const fixedFields = this.targetFields(fixed);
          category = category ?? (fixedFields?.category_id as RefTarget);
          recordType =
            recordType ?? (fixedFields?.record_type_id as RefTarget);
        }

        return {
          budget_plan_id: plan,
          category_id: category,
          record_type_id: recordType,
          fixed_id: scope === 'fixed' ? fixed : null,
          scope,
          source: reader.takeString(['source']) ?? undefined,
          planned_amount: reader.takeMoney(
            ['plannedAmount', 'planned_amount', 'planned', 'amount'],
            true
          ),
          priority: reader.takeInteger(['priority']) ?? undefined,
          notes: reader.takeString(['notes']),
          sort_order:
            reader.takeInteger(['sortOrder', 'sort_order']) ?? undefined,
        };
      },
    });
  }

  private planShoppingLists(
    inputs: CollectionInput[],
    block: AiBlockId
  ): void {
    this.planCollection({
      collection: 'shoppingLists',
      block,
      table: 'ShoppingLists',
      inputs,
      existingRows: this.existing.get('ShoppingLists') ?? [],
      schema: shoppingListInputSchema,
      nameMap: 'shoppingLists',
      nameKey: (fields) => normalizeAiName(asText(fields.list_name)),
      existingNameKey: (row) => normalizeAiName(asText(row.list_name)),
      label: (fields) => asText(fields.list_name),
      build: (reader) => {
        const listName = reader.takeString(
          ['listName', 'list_name', 'name'],
          true
        );
        const status = reader.takeString(['status']) ?? 'open';
        const closedAt = reader.takeDate(['closedAt', 'closed_at']);
        const purchaseDate = reader.takeDate([
          'purchaseDate',
          'purchase_date',
        ]);
        const recordTotal = reader.takeMoney([
          'recordTotalCents',
          'record_total_cents',
        ]);

        if (status !== 'closed') {
          reader.consume('recordRef', 'record_idRef');
          return { list_name: listName, status: 'open' };
        }

        const record = this.resolveImportedRecord(
          reader,
          reader.path,
          block
        );
        if (
          !record ||
          !this.claimRecordLink(record, 'shopping', null, reader.path)
        ) {
          this.addIssue(
            'AI_FORMAT_INVALID',
            'La lista cerrada no tiene un registro válido; se importa como abierta.',
            reader.path,
            block,
            'warning'
          );
          return { list_name: listName, status: 'open' };
        }

        const recordFields = this.targetFields({
          kind: 'pending',
          plan: record,
        });
        const recordAmount = asFloat(recordFields?.amount);
        return {
          list_name: listName,
          status: 'closed',
          closed_at: closedAt ?? Date.now(),
          purchase_date: purchaseDate,
          record_id: { kind: 'pending', plan: record },
          record_total_cents: recordTotal ?? recordAmount,
        };
      },
    });
  }

  private planShoppingListItems(
    inputs: CollectionInput[],
    block: AiBlockId
  ): void {
    this.planCollection({
      collection: 'shoppingListItems',
      block,
      table: 'ShoppingListItems',
      inputs,
      existingRows: [],
      schema: shoppingListItemInputSchema,
      label: (fields) => asText(fields.item_name),
      build: (reader) => {
        const list = this.resolveRelation(reader, {
          refKeys: ['shoppingListRef', 'shopping_list_idRef'],
          nameKeys: ['shoppingListName', 'listName', 'list_name'],
          mapName: 'shoppingLists',
          path: reader.path,
          required: true,
        });
        if (!list) return null;
        return {
          shopping_list_id: list,
          item_name: reader.takeString(
            ['itemName', 'item_name', 'name'],
            true
          ),
          price_cents: reader.takeMoney([
            'priceCents',
            'price_cents',
            'price',
          ]),
          quantity: reader.takeNumber(['quantity']),
          unit: reader.takeString(['unit']),
          is_checked: reader.takeBoolean(
            ['isChecked', 'is_checked'],
            false
          ),
          sort_order: reader.takeInteger(['sortOrder', 'sort_order']) ?? 0,
        };
      },
    });
  }

  private planFinancings(inputs: CollectionInput[], block: AiBlockId): void {
    this.planCollection({
      collection: 'financings',
      block,
      table: 'Financings',
      inputs,
      existingRows: this.existing.get('Financings') ?? [],
      schema: financingInputSchema,
      existingKeys: (row) => [normalizeAiName(asText(row.name))],
      fieldKeys: (fields) => [normalizeAiName(asText(fields.name))],
      nameMap: 'financings',
      nameKey: (fields) => normalizeAiName(asText(fields.name)),
      existingNameKey: (row) => normalizeAiName(asText(row.name)),
      label: (fields) => asText(fields.name),
      build: (reader) => {
        const principal = reader.takeMoney(
          ['principalCents', 'principal_cents', 'principal'],
          true
        ) as number;
        const downPayment =
          reader.takeMoney([
            'downPaymentCents',
            'down_payment_cents',
            'downPayment',
          ]) ?? 0;
        return {
          name: reader.takeString(['name', 'financingName'], true),
          kind: reader.takeString(['kind']) ?? 'other',
          lender: reader.takeString(['lender']),
          principal_cents: principal,
          down_payment_cents: downPayment,
          financed_cents:
            reader.takeMoney([
              'financedCents',
              'financed_cents',
              'financed',
            ]) ?? Math.max(0, principal - downPayment),
          payment_cents: reader.takeMoney([
            'paymentCents',
            'payment_cents',
            'payment',
          ]),
          annual_rate_bps:
            reader.takeInteger(['annualRateBps', 'annual_rate_bps']) ?? 0,
          rate_type: reader.takeString(['rateType', 'rate_type']) ?? 'fixed',
          term_months: reader.takeInteger(
            ['termMonths', 'term_months'],
            true
          ),
          start_date: reader.takeDate(['startDate', 'start_date'], true),
          first_payment_date: reader.takeDate([
            'firstPaymentDate',
            'first_payment_date',
          ]),
          payment_day: reader.takeInteger(['paymentDay', 'payment_day']),
          payment_method_id: this.resolveRelation(reader, {
            refKeys: ['paymentMethodRef', 'payment_method_idRef'],
            nameKeys: [
              'paymentMethodName',
              'payment_method_name',
              'paymentMethod',
            ],
            mapName: 'paymentMethods',
            path: reader.path,
          }),
          category_id: this.resolveRelation(reader, {
            refKeys: ['categoryRef', 'category_idRef'],
            nameKeys: ['categoryName', 'category_name', 'category'],
            mapName: 'categories',
            path: reader.path,
          }),
          record_type_id: this.resolveRelation(reader, {
            refKeys: ['recordTypeRef', 'record_type_idRef'],
            nameKeys: ['recordTypeName', 'record_type_name', 'recordType'],
            mapName: 'recordTypes',
            path: reader.path,
          }),
          paid_installments_before_app:
            reader.takeInteger([
              'paidInstallmentsBeforeApp',
              'paid_installments_before_app',
            ]) ?? 0,
          capital_paid_before_app_cents:
            reader.takeMoney([
              'capitalPaidBeforeAppCents',
              'capital_paid_before_app_cents',
            ]) ?? 0,
          is_shared: reader.takeBoolean(['isShared', 'is_shared'], false),
          shared_percent: reader.takeNumber([
            'sharedPercent',
            'shared_percent',
          ]),
          shared_counterparty: reader.takeString([
            'sharedCounterparty',
            'shared_counterparty',
          ]),
          status: reader.takeString(['status']) ?? 'active',
          notes: reader.takeString(['notes']),
        };
      },
    });
  }

  private planSavings(inputs: CollectionInput[], block: AiBlockId): void {
    this.planCollection({
      collection: 'savings',
      block,
      table: 'Savings',
      inputs,
      existingRows: this.existing.get('Savings') ?? [],
      schema: savingInputSchema,
      existingKeys: (row) => [normalizeAiName(asText(row.saving_name))],
      fieldKeys: (fields) => [normalizeAiName(asText(fields.saving_name))],
      nameMap: 'savings',
      nameKey: (fields) => normalizeAiName(asText(fields.saving_name)),
      existingNameKey: (row) => normalizeAiName(asText(row.saving_name)),
      label: (fields) => asText(fields.saving_name),
      build: (reader) => {
        reader.consume(
          'goalReachedAt',
          'goal_reached_at',
          'goalAlertedAt',
          'goal_alerted_at',
          'archivedAt',
          'archived_at'
        );
        return {
          saving_name: reader.takeString(
            ['savingName', 'saving_name', 'name'],
            true
          ),
          amount: reader.takeMoney(['amount'], false) ?? 0,
          target_amount_cents: reader.takeMoney([
            'targetAmountCents',
            'target_amount_cents',
            'targetAmount',
          ]),
          target_date: reader.takeDate(['targetDate', 'target_date']),
          status: reader.takeString(['status']) ?? 'active',
          records_mode:
            reader.takeString(['recordsMode', 'records_mode']) ??
            'separate',
          contribution_rule:
            reader.takeString(['contributionRule', 'contribution_rule']) ??
            'none',
          contribution_percent_bps: reader.takeInteger([
            'contributionPercentBps',
            'contribution_percent_bps',
          ]),
          contribution_amount_cents: reader.takeMoney([
            'contributionAmountCents',
            'contribution_amount_cents',
            'contributionAmount',
          ]),
          interest_rate_bps: reader.takeInteger([
            'interestRateBps',
            'interest_rate_bps',
          ]),
          icon: reader.takeString(['icon']),
          color: reader.takeString(['color']),
          own_amount_cents: reader.takeMoney([
            'ownAmountCents',
            'own_amount_cents',
          ]),
          shared_amount_cents: reader.takeMoney([
            'sharedAmountCents',
            'shared_amount_cents',
          ]),
        };
      },
    });
  }

  private planVehicles(inputs: CollectionInput[], block: AiBlockId): void {
    this.planCollection({
      collection: 'vehicles',
      block,
      table: 'Vehicles',
      inputs,
      existingRows: this.existing.get('Vehicles') ?? [],
      schema: vehicleInputSchema,
      existingKeys: (row) => {
        const keys = [normalizeAiName(asText(row.name))];
        const plate = normalizeAiName(asText(row.plate));
        if (plate) keys.push(`plate:${plate}`);
        return keys;
      },
      fieldKeys: (fields) => {
        const keys = [normalizeAiName(asText(fields.name))];
        const plate = normalizeAiName(asText(fields.plate));
        if (plate) keys.push(`plate:${plate}`);
        return keys;
      },
      nameMap: 'vehicles',
      nameKey: (fields) => normalizeAiName(asText(fields.name)),
      existingNameKey: (row) => normalizeAiName(asText(row.name)),
      label: (fields) => asText(fields.name),
      build: (reader) => ({
        name: reader.takeString(['name', 'vehicleName'], true),
        make: reader.takeString(['make']),
        model: reader.takeString(['model']),
        year: reader.takeInteger(['year']),
        plate: reader.takeString(['plate']),
        color: reader.takeString(['color']),
        vehicle_type:
          reader.takeString(['vehicleType', 'vehicle_type', 'type']) ??
          'sedan',
        fuel_type:
          reader.takeString(['fuelType', 'fuel_type']) ?? 'gasoline',
        distance_unit:
          reader.takeString(['distanceUnit', 'distance_unit']) ?? 'mi',
        volume_unit:
          reader.takeString(['volumeUnit', 'volume_unit']) ?? 'gal',
        consumption_format:
          reader.takeString([
            'consumptionFormat',
            'consumption_format',
          ]) ?? 'mi_gal',
        tank_capacity: reader.takeNumber([
          'tankCapacity',
          'tank_capacity',
        ]),
        tank_capacity_unit: reader.takeString([
          'tankCapacityUnit',
          'tank_capacity_unit',
        ]),
        is_default: reader.takeBoolean(['isDefault', 'is_default'], false),
        notes: reader.takeString(['notes']),
      }),
    });
  }

  private planVehicleReminders(
    inputs: CollectionInput[],
    block: AiBlockId
  ): void {
    this.planCollection({
      collection: 'vehicleReminders',
      block,
      table: 'VehicleReminders',
      inputs,
      existingRows: [],
      schema: vehicleReminderInputSchema,
      label: (fields) => asText(fields.title),
      build: (reader) => {
        const vehicle = this.resolveRelation(reader, {
          refKeys: ['vehicleRef', 'vehicle_idRef'],
          nameKeys: ['vehicleName', 'vehicle_name', 'name'],
          mapName: 'vehicles',
          path: reader.path,
          required: true,
        });
        if (!vehicle) return null;
        return {
          vehicle_id: vehicle,
          service_type:
            reader.takeString(['serviceType', 'service_type']) ?? 'other',
          title: reader.takeString(['title'], true),
          interval_distance: reader.takeNumber([
            'intervalDistance',
            'interval_distance',
          ]),
          interval_distance_unit: reader.takeString([
            'intervalDistanceUnit',
            'interval_distance_unit',
          ]),
          interval_months: reader.takeInteger([
            'intervalMonths',
            'interval_months',
          ]),
          last_service_date: reader.takeDate([
            'lastServiceDate',
            'last_service_date',
          ]),
          last_service_odometer: reader.takeNumber([
            'lastServiceOdometer',
            'last_service_odometer',
          ]),
          odometer_unit: reader.takeString([
            'odometerUnit',
            'odometer_unit',
          ]),
          next_due_date: reader.takeDate([
            'nextDueDate',
            'next_due_date',
          ]),
          next_due_odometer: reader.takeNumber([
            'nextDueOdometer',
            'next_due_odometer',
          ]),
          is_active: reader.takeBoolean(['isActive', 'is_active'], true),
          notes: reader.takeString(['notes']),
        };
      },
    });
  }

  private planBags(inputs: CollectionInput[], block: AiBlockId): void {
    this.planCollection({
      collection: 'bags',
      block,
      table: 'Bags',
      inputs,
      existingRows: this.existing.get('Bags') ?? [],
      schema: bagInputSchema,
      existingKeys: (row) => [normalizeAiName(asText(row.bag_name))],
      fieldKeys: (fields) => [normalizeAiName(asText(fields.bag_name))],
      nameMap: 'bags',
      nameKey: (fields) => normalizeAiName(asText(fields.bag_name)),
      existingNameKey: (row) => normalizeAiName(asText(row.bag_name)),
      label: (fields) => asText(fields.bag_name),
      build: (reader) => ({
        bag_name: reader.takeString(['bagName', 'bag_name', 'name'], true),
      }),
    });
  }

  private planBagItems(inputs: CollectionInput[], block: AiBlockId): void {
    this.planCollection({
      collection: 'bagItems',
      block,
      table: 'BagItems',
      inputs,
      existingRows: [],
      schema: bagItemInputSchema,
      label: (fields) => asText(fields.item_name),
      build: (reader) => {
        const bag = this.resolveRelation(reader, {
          refKeys: ['bagRef', 'bag_idRef'],
          nameKeys: ['bagName', 'bag_name', 'name'],
          mapName: 'bags',
          path: reader.path,
          required: true,
        });
        if (!bag) return null;
        const sourceRef = reader.take('sourceRef', 'source_idRef');
        if (sourceRef !== undefined && sourceRef !== null) {
          this.addIssue(
            'AI_FORMAT_INVALID',
            'sourceRef se omite: los registros se importan en la Ola 3.',
            fieldPath(reader.path, 'sourceRef'),
            block,
            'warning'
          );
        }
        return {
          bag_id: bag,
          item_name: reader.takeString(
            ['itemName', 'item_name', 'name'],
            true
          ),
          description: reader.takeString(['description']),
          amount_cents: reader.takeMoney(
            ['amountCents', 'amount_cents', 'amount'],
            true
          ),
          direction: reader.takeString(['direction']) ?? 'add',
          source_kind:
            reader.takeString(['sourceKind', 'source_kind']) ?? 'manual',
          source_id: null,
          source_name: reader.takeString(['sourceName', 'source_name']),
          source_date: reader.takeDate(['sourceDate', 'source_date']),
        };
      },
    });
  }

  private planGroupClosings(
    inputs: CollectionInput[],
    block: AiBlockId
  ): void {
    this.planCollection({
      collection: 'groupClosings',
      block,
      table: 'GroupClosings',
      inputs,
      existingRows: this.existing.get('GroupClosings') ?? [],
      schema: groupClosingInputSchema,
      nameMap: 'closings',
      nameKey: (fields) => normalizeAiName(asText(fields.close_name)),
      existingNameKey: (row) => normalizeAiName(asText(row.close_name)),
      label: (fields) => asText(fields.close_name),
      build: (reader) => {
        reader.consume(
          'totalAvailableCents',
          'total_available_cents',
          'totalReserveCents',
          'total_reserve_cents',
          'totalObligationsCents',
          'total_obligations_cents',
          'resultCents',
          'result_cents',
          'totalResolutionCents',
          'total_resolution_cents',
          'remainingCents',
          'remaining_cents'
        );
        const group = this.resolveGroup(reader, reader.path, true);
        if (!group) return null;

        const status = reader.takeString(['status']) ?? 'draft';
        if (status === 'final') {
          this.addIssue(
            'AI_IMPORT_FAILED',
            'Los cierres finales no se importan; solo se crean borradores.',
            fieldPath(reader.path, 'status'),
            block
          );
          return null;
        }
        if (this.hasFinalClosing(group)) {
          this.addIssue(
            'AI_IMPORT_FAILED',
            'Ya existe un cierre final para este grupo.',
            fieldPath(reader.path, 'groupRef'),
            block
          );
          return null;
        }

        const closeDate = reader.takeDate(
          ['closeDate', 'close_date'],
          true
        ) as number;
        const periodStart = reader.takeDate(
          ['periodStart', 'period_start'],
          true
        ) as number;
        const periodEnd = reader.takeDate(
          ['periodEnd', 'period_end'],
          true
        ) as number;
        return {
          group_id: group,
          close_name: reader.takeString(
            ['closeName', 'close_name', 'name'],
            true
          ),
          close_date: closeDate,
          period_start: periodStart,
          period_end: periodEnd,
          editable_until:
            reader.takeDate(['editableUntil', 'editable_until']) ??
            periodEnd,
          status: 'draft',
          notes: reader.takeString(['notes']),
        };
      },
    });
  }

  private planGroupClosingLines(
    inputs: CollectionInput[],
    block: AiBlockId
  ): void {
    this.planCollection({
      collection: 'groupClosingLines',
      block,
      table: 'GroupClosingLines',
      inputs,
      existingRows: [],
      schema: aiGroupClosingLineSchema,
      label: (fields) => asText(fields.label),
      build: (reader) => {
        const closing = this.resolveRelation(reader, {
          refKeys: ['closingRef', 'closing_idRef'],
          nameKeys: ['closeName', 'close_name', 'closingName'],
          mapName: 'closings',
          path: reader.path,
          required: true,
        });
        if (!closing) return null;
        if (closing.kind === 'existing') {
          const existing = (this.existing.get('GroupClosings') ?? []).find(
            (row) => asId(row.id) === closing.id
          );
          this.addIssue(
            'AI_IMPORT_FAILED',
            existing?.status === 'final'
              ? 'No se pueden modificar cierres finales.'
              : 'Las líneas deben pertenecer a un cierre creado en este archivo.',
            fieldPath(reader.path, 'closingRef'),
            block
          );
          return null;
        }
        return {
          closing_id: closing,
          section: reader.takeString(['section']) ?? 'available',
          kind: reader.takeString(['kind']) ?? 'manual',
          label: reader.takeString(['label', 'name'], true),
          operation: reader.takeString(['operation']) ?? 'add',
          direction: reader.takeString(['direction']),
          amount_cents: reader.takeMoney(
            ['amountCents', 'amount_cents', 'amount'],
            true
          ),
          reference_cents: reader.takeMoney([
            'referenceCents',
            'reference_cents',
          ]),
          reason: reader.takeString(['reason']),
          payment_method_id: this.resolveRelation(reader, {
            refKeys: ['paymentMethodRef', 'payment_method_idRef'],
            nameKeys: [
              'paymentMethodName',
              'payment_method_name',
              'paymentMethod',
            ],
            mapName: 'paymentMethods',
            path: reader.path,
          }),
          saving_id: this.resolveRelation(reader, {
            refKeys: ['savingRef', 'saving_idRef'],
            nameKeys: ['savingName', 'saving_name', 'saving'],
            mapName: 'savings',
            path: reader.path,
          }),
          fixed_id: this.resolveRelation(reader, {
            refKeys: ['fixedRef', 'fixed_idRef'],
            nameKeys: ['fixedName', 'fixed_name', 'fixed'],
            mapName: 'fixeds',
            path: reader.path,
          }),
          financing_id: this.resolveRelation(reader, {
            refKeys: ['financingRef', 'financing_idRef'],
            nameKeys: ['financingName', 'financing_name', 'financing'],
            mapName: 'financings',
            path: reader.path,
          }),
          related_group_id: this.resolveGroup(reader, reader.path),
          notes: reader.takeString(['notes']),
          sort_order: reader.takeInteger(['sortOrder', 'sort_order']) ?? 0,
        };
      },
    });
  }

  private planPaidCredits(inputs: CollectionInput[], block: AiBlockId): void {
    this.planCollection({
      collection: 'paidCredits',
      block,
      table: 'PaidCredits',
      inputs,
      existingRows: [],
      schema: paidCreditInputSchema,
      label: () => 'Pago de crédito',
      build: (reader) => ({
        amount: reader.takeMoney(['amount'], true),
        date: reader.takeDate(['date'], true),
        group_id: this.resolveGroup(reader, reader.path),
        payment_method_id: this.resolveRelation(reader, {
          refKeys: ['paymentMethodRef', 'payment_method_idRef'],
          nameKeys: [
            'paymentMethodName',
            'payment_method_name',
            'paymentMethod',
          ],
          mapName: 'paymentMethods',
          path: reader.path,
        }),
      }),
    });
  }

  private planRecords(inputs: CollectionInput[], block: AiBlockId): void {
    this.planCollection({
      collection: 'records',
      block,
      table: 'Records',
      inputs,
      existingRows: [],
      schema: recordInputSchema,
      label: (fields) => asText(fields.record_name) || 'Registro',
      onTarget: (fields, target, path) => {
        if (target.kind === 'pending') {
          this.warnDuplicateRecord(fields, path);
        }
        if (
          target.kind === 'pending' &&
          isRefTarget(fields.saving_id)
        ) {
          this.claimRecordLink(
            target.plan,
            'saving',
            fields.saving_id,
            path
          );
        }
      },
      build: (reader) => ({
        amount: reader.takeMoney(['amount'], true),
        own_amount_cents: reader.takeMoney([
          'ownAmountCents',
          'own_amount_cents',
        ]),
        shared_amount_cents: reader.takeMoney([
          'sharedAmountCents',
          'shared_amount_cents',
        ]),
        record_name: reader.takeString(
          ['recordName', 'record_name', 'name'],
          true
        ),
        date: reader.takeDate(['date'], true),
        record_type_id: this.resolveRelation(reader, {
          refKeys: ['recordTypeRef', 'record_type_idRef'],
          nameKeys: ['recordTypeName', 'record_type_name', 'recordType'],
          mapName: 'recordTypes',
          path: reader.path,
        }),
        group_id: this.resolveGroup(reader, reader.path),
        category_id: this.resolveRelation(reader, {
          refKeys: ['categoryRef', 'category_idRef'],
          nameKeys: ['categoryName', 'category_name', 'category'],
          mapName: 'categories',
          path: reader.path,
        }),
        payment_method_id: this.resolveRelation(reader, {
          refKeys: ['paymentMethodRef', 'payment_method_idRef'],
          nameKeys: [
            'paymentMethodName',
            'payment_method_name',
            'paymentMethod',
          ],
          mapName: 'paymentMethods',
          path: reader.path,
        }),
        fixed_id: this.resolveRelation(reader, {
          refKeys: ['fixedRef', 'fixed_idRef'],
          nameKeys: ['fixedName', 'fixed_name', 'fixed'],
          mapName: 'fixeds',
          path: reader.path,
        }),
        paid_credit_id: this.resolveRelation(reader, {
          refKeys: ['paidCreditRef', 'paid_credit_idRef'],
          nameKeys: ['paidCreditName', 'paid_credit_name'],
          mapName: 'paidCredits',
          path: reader.path,
        }),
        saving_id: this.resolveRelation(reader, {
          refKeys: ['savingRef', 'saving_idRef'],
          nameKeys: ['savingName', 'saving_name', 'saving'],
          mapName: 'savings',
          path: reader.path,
        }),
        paid_by_person_id: this.resolveRelation(reader, {
          refKeys: ['paidByPersonRef', 'paid_by_person_idRef'],
          nameKeys: ['paidByPersonName', 'paid_by_person_name', 'personName'],
          mapName: 'people',
          path: reader.path,
        }),
        paid_scope:
          reader.takeString(['paidScope', 'paid_scope']) ?? 'full',
      }),
    });
  }

  private planFinancingPayments(
    inputs: CollectionInput[],
    block: AiBlockId
  ): void {
    this.planCollection({
      collection: 'financingPayments',
      block,
      table: 'FinancingPayments',
      inputs,
      existingRows: [],
      schema: financingPaymentInputSchema,
      label: () => 'Pago de financiamiento',
      build: (reader) => {
        const financing = this.resolveRelation(reader, {
          refKeys: ['financingRef', 'financing_idRef'],
          nameKeys: ['financingName', 'financing_name', 'name'],
          mapName: 'financings',
          path: reader.path,
          required: true,
        });
        if (!financing) return null;

        const record = this.resolveImportedRecord(
          reader,
          reader.path,
          block
        );
        const recordId =
          record &&
          this.claimRecordLink(
            record,
            'financing',
            financing,
            reader.path
          )
            ? { kind: 'pending' as const, plan: record }
            : null;

        return {
          financing_id: financing,
          date: reader.takeDate(['date'], true),
          amount_cents: reader.takeMoney(
            ['amountCents', 'amount_cents', 'amount'],
            true
          ),
          principal_cents:
            reader.takeMoney([
              'principalCents',
              'principal_cents',
            ]) ?? undefined,
          interest_cents:
            reader.takeMoney([
              'interestCents',
              'interest_cents',
            ]) ?? undefined,
          insurance_cents:
            reader.takeMoney([
              'insuranceCents',
              'insurance_cents',
            ]) ?? undefined,
          fees_cents:
            reader.takeMoney(['feesCents', 'fees_cents']) ?? undefined,
          extra_principal_cents:
            reader.takeMoney([
              'extraPrincipalCents',
              'extra_principal_cents',
            ]) ?? undefined,
          extra_reduce_payment_cents:
            reader.takeMoney([
              'extraReducePaymentCents',
              'extra_reduce_payment_cents',
            ]) ?? undefined,
          is_shared: reader.takeBoolean(['isShared', 'is_shared'], false),
          shared_amount_cents: reader.takeMoney([
            'sharedAmountCents',
            'shared_amount_cents',
          ]),
          group_id: this.resolveGroup(reader, reader.path),
          payment_method_id: this.resolveRelation(reader, {
            refKeys: ['paymentMethodRef', 'payment_method_idRef'],
            nameKeys: [
              'paymentMethodName',
              'payment_method_name',
              'paymentMethod',
            ],
            mapName: 'paymentMethods',
            path: reader.path,
          }),
          record_id: recordId,
          notes: reader.takeString(['notes']),
        };
      },
    });
  }

  private planFinancingAdjustments(
    inputs: CollectionInput[],
    block: AiBlockId
  ): void {
    this.planCollection({
      collection: 'financingAdjustments',
      block,
      table: 'FinancingAdjustments',
      inputs,
      existingRows: [],
      schema: financingAdjustmentInputSchema,
      label: () => 'Ajuste de financiamiento',
      build: (reader) => {
        const financing = this.resolveRelation(reader, {
          refKeys: ['financingRef', 'financing_idRef'],
          nameKeys: ['financingName', 'financing_name', 'name'],
          mapName: 'financings',
          path: reader.path,
          required: true,
        });
        if (!financing) return null;
        return {
          financing_id: financing,
          date: reader.takeDate(['date'], true),
          kind: reader.takeString(['kind'], true),
          new_annual_rate_bps: reader.takeInteger([
            'newAnnualRateBps',
            'new_annual_rate_bps',
          ]),
          new_term_months: reader.takeInteger([
            'newTermMonths',
            'new_term_months',
          ]),
          new_payment_cents: reader.takeMoney([
            'newPaymentCents',
            'new_payment_cents',
          ]),
          capitalized_interest_cents: reader.takeMoney([
            'capitalizedInterestCents',
            'capitalized_interest_cents',
          ]),
          fees_cents: reader.takeMoney(['feesCents', 'fees_cents']),
          notes: reader.takeString(['notes']),
        };
      },
    });
  }

  private planSavingsHistory(
    inputs: CollectionInput[],
    block: AiBlockId
  ): void {
    this.planCollection({
      collection: 'savingsHistory',
      block,
      table: 'SavingsHistory',
      inputs,
      existingRows: [],
      schema: savingMovementInputSchema,
      label: () => 'Movimiento de ahorro',
      build: (reader) => {
        reader.consume(
          'previousAmount',
          'previous_amount',
          'newAmount',
          'new_amount'
        );
        const saving = this.resolveRelation(reader, {
          refKeys: ['savingRef', 'savings_idRef', 'saving_idRef'],
          nameKeys: ['savingName', 'saving_name', 'saving'],
          mapName: 'savings',
          path: reader.path,
          required: true,
        });
        if (!saving) return null;

        const record = this.resolveImportedRecord(
          reader,
          reader.path,
          block
        );
        const recordId =
          record &&
          this.claimRecordLink(record, 'saving', saving, reader.path)
            ? { kind: 'pending' as const, plan: record }
            : null;

        return {
          savings_id: saving,
          person_id: this.resolveRelation(reader, {
            refKeys: ['personRef', 'person_idRef'],
            nameKeys: ['personName', 'person_name', 'name'],
            mapName: 'people',
            path: reader.path,
          }),
          kind: reader.takeString(['kind'], true),
          amount_cents: reader.takeMoney(
            ['amountCents', 'amount_cents', 'amount'],
            true
          ),
          change_date: reader.takeDate(
            ['changeDate', 'change_date', 'date'],
            true
          ),
          period_year:
            reader.takeInteger(['periodYear', 'period_year']) ?? undefined,
          period_month:
            reader.takeInteger(['periodMonth', 'period_month']) ??
            undefined,
          note: reader.takeString(['note', 'notes']),
          group_id: this.resolveGroup(reader, reader.path),
          record_type_id: this.resolveRelation(reader, {
            refKeys: ['recordTypeRef', 'record_type_idRef'],
            nameKeys: [
              'recordTypeName',
              'record_type_name',
              'recordType',
            ],
            mapName: 'recordTypes',
            path: reader.path,
          }),
          record_id: recordId,
        };
      },
    });
  }

  private planVehicleFuelEntries(
    inputs: CollectionInput[],
    block: AiBlockId
  ): void {
    this.planCollection({
      collection: 'vehicleFuelEntries',
      block,
      table: 'VehicleFuelEntries',
      inputs,
      existingRows: [],
      schema: vehicleFuelEntryInputSchema,
      label: () => 'Carga de combustible',
      build: (reader) => {
        reader.consume('recordRef', 'record_idRef');
        const vehicle = this.resolveRelation(reader, {
          refKeys: ['vehicleRef', 'vehicle_idRef'],
          nameKeys: ['vehicleName', 'vehicle_name', 'name'],
          mapName: 'vehicles',
          path: reader.path,
          required: true,
        });
        if (!vehicle) return null;
        return {
          vehicle_id: vehicle,
          date: reader.takeDate(['date'], true),
          odometer: reader.takeNumber(['odometer']),
          odometer_source: reader.takeString([
            'odometerSource',
            'odometer_source',
          ]),
          distance_unit:
            reader.takeString([
              'distanceUnit',
              'distance_unit',
            ]) ?? undefined,
          distance_traveled: reader.takeNumber([
            'distanceTraveled',
            'distance_traveled',
          ]),
          distance_source: reader.takeString([
            'distanceSource',
            'distance_source',
          ]),
          volume: reader.takeNumber(['volume']),
          volume_unit:
            reader.takeString(['volumeUnit', 'volume_unit']) ??
            undefined,
          price_per_unit: reader.takeMoney([
            'pricePerUnit',
            'price_per_unit',
          ]),
          total_cost: reader.takeMoney(['totalCost', 'total_cost']),
          is_full_tank: reader.takeBoolean(
            ['isFullTank', 'is_full_tank'],
            true
          ),
          is_baseline: reader.takeBoolean(
            ['isBaseline', 'is_baseline'],
            false
          ),
          station: reader.takeString(['station']),
          notes: reader.takeString(['notes']),
        };
      },
    });
  }

  private planVehicleMaintenance(
    inputs: CollectionInput[],
    block: AiBlockId
  ): void {
    this.planCollection({
      collection: 'vehicleMaintenance',
      block,
      table: 'VehicleMaintenance',
      inputs,
      existingRows: [],
      schema: vehicleMaintenanceInputSchema,
      label: (fields) => asText(fields.title) || 'Mantenimiento',
      build: (reader) => {
        reader.consume('recordRef', 'record_idRef');
        const vehicle = this.resolveRelation(reader, {
          refKeys: ['vehicleRef', 'vehicle_idRef'],
          nameKeys: ['vehicleName', 'vehicle_name', 'name'],
          mapName: 'vehicles',
          path: reader.path,
          required: true,
        });
        if (!vehicle) return null;
        return {
          vehicle_id: vehicle,
          date: reader.takeDate(['date'], true),
          odometer: reader.takeNumber(['odometer']),
          distance_unit:
            reader.takeString([
              'distanceUnit',
              'distance_unit',
            ]) ?? undefined,
          service_type:
            reader.takeString(['serviceType', 'service_type']) ?? 'other',
          title: reader.takeString(['title'], true),
          cost: reader.takeMoney(['cost']) ?? undefined,
          vendor: reader.takeString(['vendor']),
          notes: reader.takeString(['notes']),
        };
      },
    });
  }

  private planVehicleMaintenanceItems(
    inputs: CollectionInput[],
    block: AiBlockId
  ): void {
    this.planCollection({
      collection: 'vehicleMaintenanceItems',
      block,
      table: 'VehicleMaintenanceItems',
      inputs,
      existingRows: [],
      schema: vehicleMaintenanceItemInputSchema,
      label: (fields) => asText(fields.name) || 'Ítem de mantenimiento',
      build: (reader) => {
        const maintenance = this.resolveRelation(reader, {
          refKeys: ['maintenanceRef', 'maintenance_idRef'],
          nameKeys: ['maintenanceName', 'maintenance_name', 'title'],
          mapName: 'vehicleMaintenance',
          path: reader.path,
          required: true,
        });
        if (!maintenance) return null;
        return {
          maintenance_id: maintenance,
          name: reader.takeString(['name'], true),
          notes: reader.takeString(['notes']),
          quantity: reader.takeNumber(['quantity']),
          unit: reader.takeString(['unit']),
          cost: reader.takeMoney(['cost']),
        };
      },
    });
  }

  private planVehicleExpenseLinks(
    inputs: CollectionInput[],
    block: AiBlockId
  ): void {
    this.planCollection({
      collection: 'vehicleExpenseLinks',
      block,
      table: 'VehicleExpenseLinks',
      inputs,
      existingRows: [],
      schema: vehicleExpenseLinkInputSchema,
      label: () => 'Vínculo de vehículo',
      build: (reader) => {
        const record = this.resolveImportedRecord(
          reader,
          reader.path,
          block
        );
        const fuel = this.resolveRelation(reader, {
          refKeys: ['fuelEntryRef', 'fuel_entry_idRef'],
          nameKeys: [],
          mapName: 'vehicleFuelEntries',
          path: reader.path,
        });
        const maintenance = this.resolveRelation(reader, {
          refKeys: ['maintenanceRef', 'maintenance_idRef'],
          nameKeys: [],
          mapName: 'vehicleMaintenance',
          path: reader.path,
        });
        if (!record) return null;
        if (!fuel && !maintenance) {
          this.addIssue(
            'AI_REF_MISSING',
            'El vínculo necesita fuelEntryRef o maintenanceRef.',
            reader.path,
            block
          );
          return null;
        }
        if (
          !this.claimRecordLink(
            record,
            'vehicle',
            fuel ?? maintenance,
            reader.path
          )
        ) {
          return null;
        }
        return {
          record_id: { kind: 'pending', plan: record },
          fuel_entry_id: fuel,
          maintenance_id: maintenance,
        };
      },
    });
  }

  private planSharedExpenseParticipants(
    inputs: CollectionInput[],
    block: AiBlockId
  ): void {
    this.planCollection({
      collection: 'sharedExpenseParticipants',
      block,
      table: 'SharedExpenseParticipants',
      inputs,
      existingRows: [],
      schema: sharedParticipantInputSchema,
      label: () => 'Participante compartido',
      build: (reader) => {
        const owner = this.resolveOwner(reader, reader.path, true);
        if (!owner.target || !owner.ownerType) return null;
        const person = this.resolveRelation(reader, {
          refKeys: ['personRef', 'person_idRef'],
          nameKeys: ['personName', 'person_name', 'name'],
          mapName: 'people',
          path: reader.path,
          required: true,
        });
        if (!person) return null;
        return {
          owner_type: owner.ownerType,
          owner_id: owner.target,
          person_id: person,
          share_percent: reader.takeNumber(
            ['sharePercent', 'share_percent'],
            true
          ),
          share_mode:
            reader.takeString(['shareMode', 'share_mode']) ?? 'percent',
          share_amount_cents: reader.takeMoney([
            'shareAmountCents',
            'share_amount_cents',
          ]),
          notes: reader.takeString(['notes']),
        };
      },
    });
  }

  private planSharedPaymentAllocations(
    inputs: CollectionInput[],
    block: AiBlockId
  ): void {
    this.planCollection({
      collection: 'sharedPaymentAllocations',
      block,
      table: 'SharedPaymentAllocations',
      inputs,
      existingRows: [],
      schema: sharedAllocationInputSchema,
      label: (fields) => asText(fields.label) || 'Reparto compartido',
      build: (reader) => {
        const owner = this.resolveOwner(reader, reader.path, true);
        if (!owner.target || !owner.ownerType) return null;
        const person = this.resolveRelation(reader, {
          refKeys: ['personRef', 'person_idRef'],
          nameKeys: ['personName', 'person_name', 'name'],
          mapName: 'people',
          path: reader.path,
          required: true,
        });
        const record = this.resolveRecordAny(
          reader,
          reader.path,
          true
        );
        if (!person || !record) return null;
        return {
          person_id: person,
          owner_type: owner.ownerType,
          owner_id: owner.target,
          record_id: record,
          financing_payment_id: this.resolveRelation(reader, {
            refKeys: ['financingPaymentRef', 'financing_payment_idRef'],
            nameKeys: [],
            mapName: 'financingPayments',
            path: reader.path,
          }),
          label: reader.takeString(['label'], true),
          date: reader.takeDate(['date'], true),
          amount_cents: reader.takeMoney(
            ['amountCents', 'amount_cents', 'amount'],
            true
          ),
          share_percent: reader.takeNumber(
            ['sharePercent', 'share_percent'],
            true
          ),
        };
      },
    });
  }

  private planPersonSettlements(
    inputs: CollectionInput[],
    block: AiBlockId
  ): void {
    this.planCollection({
      collection: 'personSettlements',
      block,
      table: 'PersonSettlements',
      inputs,
      existingRows: [],
      schema: personSettlementInputSchema,
      label: () => 'Liquidación',
      build: (reader) => {
        const person = this.resolveRelation(reader, {
          refKeys: ['personRef', 'person_idRef'],
          nameKeys: ['personName', 'person_name', 'name'],
          mapName: 'people',
          path: reader.path,
          required: true,
        });
        if (!person) return null;
        return {
          person_id: person,
          group_id: this.resolveGroup(reader, reader.path),
          date: reader.takeDate(['date'], true),
          amount_cents: reader.takeMoney(
            ['amountCents', 'amount_cents', 'amount'],
            true
          ),
          direction: reader.takeString(['direction'], true),
          notes: reader.takeString(['notes']),
        };
      },
    });
  }

  private validateVehicleLinks(): void {
    const linked = new Set<number>();
    for (const plan of this.plans) {
      if (plan.collection !== 'vehicleExpenseLinks') continue;
      for (const key of ['fuel_entry_id', 'maintenance_id'] as const) {
        const target = plan.fields[key];
        if (
          isRefTarget(target) &&
          target.kind === 'pending'
        ) {
          linked.add(target.plan.seq);
        }
      }
    }

    for (const plan of this.plans) {
      if (
        plan.collection !== 'vehicleFuelEntries' &&
        plan.collection !== 'vehicleMaintenance'
      ) {
        continue;
      }
      if (linked.has(plan.seq)) continue;
      this.addIssue(
        'AI_FORMAT_INVALID',
        'Sin registro vinculado; no afecta resúmenes.',
        plan.path,
        'vehicle',
        'warning'
      );
    }
  }

  private hasFinalClosing(group: RefTarget): boolean {
    if (group.kind !== 'existing') return false;
    return (this.existing.get('GroupClosings') ?? []).some(
      (row) => asId(row.group_id) === group.id && row.status === 'final'
    );
  }

  // -------------------------------------------------------------------------
  // Apply
  // -------------------------------------------------------------------------

  private async executePlan(plan: EntityPlan): Promise<void> {
    const fields = materializeFields(plan.fields);
    switch (plan.collection) {
      case 'paymentTypes':
        plan.createdId = await this.insert(
          'PaymentTypes',
          aiPaymentTypeSchema.parse(fields)
        );
        break;
      case 'paymentMethods':
        plan.createdId = await this.insert(
          'PaymentMethods',
          paymentMethodInputSchema.parse(fields)
        );
        break;
      case 'categories':
        plan.createdId = await this.insert(
          'Categories',
          aiCategorySchema.parse(fields)
        );
        break;
      case 'recordTypes':
        plan.createdId = await this.insert(
          'RecordTypes',
          aiRecordTypeSchema.parse(fields)
        );
        break;
      case 'groups':
        plan.createdId = await this.insert(
          'Groups',
          groupInputSchema.parse(fields)
        );
        break;
      case 'people':
        plan.createdId = await this.insert(
          'People',
          personInputSchema.parse(fields)
        );
        break;
      case 'fixed':
        plan.createdId = await this.insert(
          'Fixed',
          aiFixedSchema.parse(fields)
        );
        break;
      case 'budgetTemplates':
        plan.createdId = await this.insert(
          'BudgetTemplates',
          budgetTemplateInputSchema.parse(fields)
        );
        break;
      case 'budgetTemplateItems':
        plan.createdId = await this.insert(
          'BudgetTemplateItems',
          budgetTemplateItemInputSchema.parse(fields)
        );
        break;
      case 'budgetPlans':
        plan.createdId = await this.insert(
          'BudgetPlans',
          budgetPlanInputSchema.parse(fields)
        );
        break;
      case 'budgetLines':
        plan.createdId = await this.saveBudgetLine(fields);
        break;
      case 'shoppingLists':
        plan.createdId = await this.insert(
          'ShoppingLists',
          shoppingListInputSchema.parse(fields)
        );
        break;
      case 'shoppingListItems':
        plan.createdId = await this.insert(
          'ShoppingListItems',
          shoppingListItemInputSchema.parse(fields)
        );
        break;
      case 'financings':
        plan.createdId = await this.insert(
          'Financings',
          financingInputSchema.parse(fields)
        );
        break;
      case 'savings':
        plan.createdId = await this.insert(
          'Savings',
          savingInputSchema.parse(fields)
        );
        break;
      case 'vehicles':
        plan.createdId = await this.insertVehicle(fields);
        break;
      case 'vehicleReminders':
        plan.createdId = await this.insert(
          'VehicleReminders',
          vehicleReminderInputSchema.parse(fields)
        );
        break;
      case 'bags':
        plan.createdId = await this.insert(
          'Bags',
          bagInputSchema.parse(fields)
        );
        break;
      case 'bagItems':
        plan.createdId = await this.insert(
          'BagItems',
          bagItemInputSchema.parse(fields)
        );
        break;
      case 'groupClosings': {
        const parsed = groupClosingInputSchema.parse({
          ...fields,
          status: 'draft',
        });
        const groupId = parsed.group_id;
        const finals = (await new ORM(this.db, 'GroupClosings')
          .where('group_id', groupId)
          .where('status', 'final')
          .getAll()) as GroupClosing[];
        if (finals.length > 0) {
          throw new AiImportError(
            'AI_IMPORT_FAILED',
            'Ya existe un cierre final para este grupo.'
          );
        }
        const id = await this.insert('GroupClosings', parsed);
        plan.createdId = id;
        this.createdClosings.push(id);
        break;
      }
      case 'groupClosingLines':
        plan.createdId = await this.insert(
          'GroupClosingLines',
          aiGroupClosingLineSchema.parse(fields)
        );
        break;
      case 'paidCredits':
        plan.createdId = await this.insert(
          'PaidCredits',
          paidCreditInputSchema.parse(fields)
        );
        break;
      case 'records':
        plan.createdId = await this.insert(
          'Records',
          recordInputSchema.parse(fields)
        );
        break;
      case 'financingPayments':
        plan.createdId = await this.insert(
          'FinancingPayments',
          financingPaymentInputSchema.parse(fields)
        );
        break;
      case 'financingAdjustments':
        plan.createdId = await this.insert(
          'FinancingAdjustments',
          financingAdjustmentInputSchema.parse(fields)
        );
        break;
      case 'savingsHistory':
        plan.createdId = await this.insertSavingHistory(fields);
        break;
      case 'vehicleFuelEntries':
        plan.createdId = await this.insert(
          'VehicleFuelEntries',
          vehicleFuelEntryInputSchema.parse(fields)
        );
        break;
      case 'vehicleMaintenance':
        plan.createdId = await this.insert(
          'VehicleMaintenance',
          vehicleMaintenanceInputSchema.parse(fields)
        );
        break;
      case 'vehicleMaintenanceItems':
        plan.createdId = await this.insert(
          'VehicleMaintenanceItems',
          vehicleMaintenanceItemInputSchema.parse(fields)
        );
        break;
      case 'vehicleExpenseLinks':
        plan.createdId = await this.insert(
          'VehicleExpenseLinks',
          vehicleExpenseLinkInputSchema.parse(fields)
        );
        break;
      case 'sharedExpenseParticipants':
        plan.createdId = await this.insert(
          'SharedExpenseParticipants',
          sharedParticipantInputSchema.parse(fields)
        );
        break;
      case 'sharedPaymentAllocations':
        plan.createdId = await this.insert(
          'SharedPaymentAllocations',
          sharedAllocationInputSchema.parse(fields)
        );
        break;
      case 'personSettlements':
        plan.createdId = await this.insert(
          'PersonSettlements',
          personSettlementInputSchema.parse(fields)
        );
        break;
      default:
        throw new AiImportError(
          'AI_IMPORT_FAILED',
          `El bloque ${plan.collection} todavía no se puede importar.`
        );
    }
  }

  private async insert(
    table: TableName,
    payload: object
  ): Promise<number> {
    const orm = new ORM(this.db, table) as ORM<TableName>;
    return orm.insert(payload as never);
  }

  private async insertSavingHistory(
    fields: Record<string, unknown>
  ): Promise<number> {
    const payload = savingMovementInputSchema.parse(fields);
    const savingId = asId(payload.savings_id);
    if (savingId === null) {
      throw new AiImportError(
        'AI_REF_MISSING',
        'El movimiento de ahorro no tiene una cuenta válida.'
      );
    }
    const saving = (await new ORM(this.db, 'Savings').getById(
      savingId
    )) as Saving | null;
    if (!saving) {
      throw new AiImportError(
        'AI_REF_MISSING',
        `No existe el ahorro ${savingId}.`
      );
    }

    const id = await insertSavingMovement(
      this.db,
      payload,
      saving,
      asId(payload.record_id)
    );
    this.touchedSavings.add(savingId);
    await syncSavingTotals(this.db, savingId);
    return id;
  }

  private async insertVehicle(fields: Record<string, unknown>): Promise<number> {
    const parsed = vehicleInputSchema.parse(fields);
    const orm = new ORM(this.db, 'Vehicles') as ORM<'Vehicles'>;
    const rows = (await orm.getAll()) as Vehicle[];
    const shouldDefault =
      parsed.is_default === true ||
      parsed.is_default === 1 ||
      rows.length === 0;
    if (shouldDefault) {
      for (const row of rows) {
        if (row.id !== undefined) await orm.update(row.id, { is_default: 0 });
      }
    }
    return orm.insert({
      ...parsed,
      is_default: shouldDefault ? 1 : 0,
    } as never);
  }

  private async saveBudgetLine(fields: Record<string, unknown>): Promise<number> {
    const parsed = budgetLineInputSchema.parse(fields);
    const scope = parsed.scope ?? 'category';
    let categoryId = parsed.category_id ?? null;
    let recordTypeId = parsed.record_type_id ?? null;

    if (scope === 'fixed' && parsed.fixed_id) {
      const fixed = (await new ORM(this.db, 'Fixed').getById(
        parsed.fixed_id
      )) as Row | null;
      if (!fixed) {
        throw new AiImportError(
          'AI_REF_MISSING',
          `No existe el fijo ${parsed.fixed_id}.`
        );
      }
      categoryId = categoryId ?? asId(fixed.category_id);
      recordTypeId = recordTypeId ?? asId(fixed.record_type_id);
    }

    const orm = new ORM(this.db, 'BudgetLines') as ORM<'BudgetLines'>;
    const lines = (await orm
      .where('budget_plan_id', parsed.budget_plan_id)
      .getAll()) as BudgetLine[];
    const existing = lines.find((line) => {
      if ((line.scope ?? 'category') !== scope) return false;
      if (scope === 'fixed') return line.fixed_id === parsed.fixed_id;
      return (
        line.category_id === categoryId &&
        line.record_type_id === recordTypeId
      );
    });

    if (existing?.id !== undefined) {
      await orm.update(existing.id, {
        category_id: categoryId,
        record_type_id: recordTypeId,
        fixed_id: scope === 'fixed' ? parsed.fixed_id ?? null : null,
        planned_amount: parsed.planned_amount,
        priority: parsed.priority ?? existing.priority,
        notes: parsed.notes ?? existing.notes,
        sort_order: parsed.sort_order ?? existing.sort_order,
        source: parsed.source ?? existing.source,
        template_item_id:
          parsed.template_item_id ?? existing.template_item_id,
      });
      return existing.id;
    }

    const nextSortOrder =
      lines.reduce((max, line) => Math.max(max, line.sort_order ?? 0), -1) + 1;
    return orm.insert({
      ...parsed,
      category_id: categoryId,
      record_type_id: recordTypeId,
      fixed_id: scope === 'fixed' ? parsed.fixed_id ?? null : null,
      scope,
      source: parsed.source ?? 'manual',
      priority: parsed.priority ?? 2,
      sort_order: parsed.sort_order ?? nextSortOrder,
    } as never);
  }

  private async refreshClosingTotals(): Promise<void> {
    for (const closingId of this.createdClosings) {
      const lines = (await new ORM(this.db, 'GroupClosingLines')
        .where('closing_id', closingId)
        .getAll()) as unknown as Row[];
      const domainLines: ClosingLine[] = lines.map((line, index) => ({
        section: asText(line.section) as ClosingLine['section'],
        kind: asText(line.kind) as ClosingLine['kind'],
        label: asText(line.label),
        operation: asText(line.operation) as ClosingLine['operation'],
        direction: (line.direction ?? null) as ClosingLine['direction'],
        amountCents: asId(line.amount_cents) ?? 0,
        referenceCents: asId(line.reference_cents),
        reason: (line.reason ?? null) as string | null,
        paymentMethodId: asId(line.payment_method_id),
        savingId: asId(line.saving_id),
        fixedId: asId(line.fixed_id),
        financingId: asId(line.financing_id),
        relatedGroupId: asId(line.related_group_id),
        notes: (line.notes ?? null) as string | null,
        sortOrder: asId(line.sort_order) ?? index,
      }));
      const totals = calculateClosingTotals(domainLines);
      await new ORM(this.db, 'GroupClosings').update(closingId, {
        total_available_cents: totals.availableCents,
        total_reserve_cents: totals.reserveCents,
        total_obligations_cents: totals.obligationsCents,
        result_cents: totals.resultCents,
        total_resolution_cents: totals.totalResolutionCents,
        remaining_cents: totals.remainingCents,
      });
    }
  }
}

const materializeFields = (
  fields: Record<string, unknown>
): Record<string, unknown> =>
  Object.fromEntries(
    Object.entries(fields).map(([key, value]) => [
      key,
      materializeValue(value),
    ])
  );

const materializeValue = (value: unknown): unknown => {
  if (isRefTarget(value)) {
    if (value.kind === 'existing') return value.id;
    if (value.plan.createdId === null) {
      throw new AiImportError(
        'AI_REF_MISSING',
        `La entidad referenciada no se creó: ${value.plan.collection}.`
      );
    }
    return value.plan.createdId;
  }
  if (Array.isArray(value)) return value.map(materializeValue);
  return value;
};

const placeholderRefs = (value: unknown): unknown => {
  if (isRefTarget(value)) return 1;
  if (Array.isArray(value)) return value.map(placeholderRefs);
  if (isRecord(value)) {
    return Object.fromEntries(
      Object.entries(value).map(([key, entry]) => [
        key,
        placeholderRefs(entry),
      ])
    );
  }
  return value;
};

export const previewAiImport = async (
  db: SQLiteDatabase,
  envelope: unknown,
  options: AiImportOptions = {}
): Promise<AiImportPreview> => {
  try {
    const builder = new ImportBuilder(db, envelope, options);
    await builder.build();
    return builder.preview();
  } catch (error) {
    const issue: AiIssue =
      error instanceof AiImportError
        ? {
            code: error.code,
            message: error.message,
            path: error.path,
            block: error.block,
            severity: 'error',
          }
        : {
            code: 'AI_IMPORT_FAILED',
            message:
              error instanceof Error ? error.message : String(error),
            severity: 'error',
          };
    return {
      envelope: null,
      counts: emptyCounts(),
      entities: { create: [], reuse: [] },
      issues: [issue],
      canApply: false,
    };
  }
};

export const applyAiImport = async (
  db: SQLiteDatabase,
  envelope: unknown,
  options: AiImportOptions = {}
): Promise<AiImportApplyResult> => {
  let result!: AiImportApplyResult;
  try {
    await withExclusiveTransaction(db, async (txn) => {
      const builder = new ImportBuilder(txn, envelope, options);
      await builder.build();
      result = await builder.apply();
    });
    return result;
  } catch (error) {
    if (error instanceof AiImportError) throw error;
    const message = error instanceof Error ? error.message : String(error);
    const cause =
      error instanceof Error && 'cause' in error
        ? (error as Error & { cause?: unknown }).cause
        : undefined;
    const detail =
      cause instanceof Error ? `: ${cause.message}` : '';
    throw new AiImportError('AI_IMPORT_FAILED', `${message}${detail}`);
  }
};

export const useAiImport = () => {
  const db = useSQLiteContext();
  const enabled = useFeatures((state) => state.enabled);

  const preview = useCallback(
    (envelope: unknown, options: AiImportOptions = {}) =>
      previewAiImport(db, envelope, {
        ...options,
        enabled: options.enabled ?? enabled,
      }),
    [db, enabled]
  );

  const apply = useCallback(
    (envelope: unknown, options: AiImportOptions = {}) =>
      applyAiImport(db, envelope, {
        ...options,
        enabled: options.enabled ?? enabled,
      }),
    [db, enabled]
  );

  return { preview, apply };
};
