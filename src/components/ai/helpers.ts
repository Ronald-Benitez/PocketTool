import type { TranslationKey } from '@/src/lang/messages';
import {
  AI_BLOCKS,
  AI_BLOCK_IDS,
  getAiBlocks,
  isAiBlockId,
} from '@/src/domain/ai/blocks';
import { parseRef } from '@/src/domain/ai/refs';
import type {
  AiBlockId,
  AiData,
  AiDataRow,
  AiExportStats,
} from '@/src/domain/ai/types';
import type { FeatureId } from '@/src/features/types';

export type AiExportFormat = 'json' | 'markdown' | 'template';

/** Blocks whose data can be narrowed by the selected groups. */
export const AI_GROUP_SCOPED_BLOCKS: readonly AiBlockId[] = [
  'groups',
  'budgets',
  'savings',
  'records',
  'shared',
  'closings',
];

export const isAiGroupScopedBlock = (block: AiBlockId): boolean =>
  AI_GROUP_SCOPED_BLOCKS.includes(block);

export const usesGroupScope = (blocks: readonly AiBlockId[]): boolean =>
  blocks.some(isAiGroupScopedBlock);

export const parseParamList = (
  value: string | string[] | null | undefined
): string[] => {
  if (value === null || value === undefined) return [];
  const list = Array.isArray(value) ? value : [value];
  return list
    .flatMap((entry) => entry.split(','))
    .map((entry) => entry.trim())
    .filter(Boolean);
};

export const parseBlocksParam = (
  value: string | string[] | null | undefined,
  enabled?: Partial<Record<FeatureId, boolean>>
): AiBlockId[] => {
  const allowed = new Set(getAiBlocks(enabled).map((block) => block.id));
  const unique: AiBlockId[] = [];
  for (const entry of parseParamList(value)) {
    if (!isAiBlockId(entry)) continue;
    if (!allowed.has(entry)) continue;
    if (unique.includes(entry)) continue;
    unique.push(entry);
  }
  return unique;
};

/** Essential blocks are a safe, small default when no task preselects data. */
export const defaultAiBlocks = (
  enabled?: Partial<Record<FeatureId, boolean>>
): AiBlockId[] =>
  getAiBlocks(enabled)
    .filter((block) => block.category === 'essential')
    .map((block) => block.id);

export const parseGroupRefs = (
  value: string | string[] | null | undefined
): number[] => {
  const ids: number[] = [];
  for (const entry of parseParamList(value)) {
    const parsed = parseRef(entry);
    const id =
      parsed?.table === 'Groups'
        ? parsed.id
        : /^\d+$/.test(entry)
          ? Number(entry)
          : null;
    if (id === null) continue;
    if (!ids.includes(id)) ids.push(id);
  }
  return ids;
};

export const aiBlockLabelKey = (id: AiBlockId): TranslationKey =>
  `ai.blocks.${id}.label` as TranslationKey;

export const aiBlockDescriptionKey = (id: AiBlockId): TranslationKey =>
  `ai.blocks.${id}.description` as TranslationKey;

export const zeroAiStats = (): AiExportStats =>
  AI_BLOCK_IDS.reduce((stats, id) => {
    stats[id] = 0;
    return stats;
  }, {} as AiExportStats);

export const sumAiStats = (stats: AiExportStats): number =>
  AI_BLOCK_IDS.reduce((total, id) => total + (stats[id] ?? 0), 0);

/** SQL dumps belong to the SQL backup flow, never to the AI importer. */
export const isSqlDocument = (text: string): boolean => {
  const trimmed = text.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('{')) return false;
  if (
    /^(?:--|\.dump\b|PRAGMA\b|BEGIN\b|COMMIT\b|CREATE\b|INSERT\b|DROP\b|ALTER\b|SELECT\b)/i.test(
      trimmed
    )
  ) {
    return true;
  }
  return /\b(?:CREATE\s+TABLE|INSERT\s+INTO|DROP\s+TABLE|ALTER\s+TABLE)\b/i.test(
    trimmed
  );
};

export const AI_BLOCK_ROUTES: Record<AiBlockId, string> = {
  catalogs: '/(financials)/CatalogsScreen?tab=categories',
  groups: '/',
  people: '/(people)',
  budgets: '/(budget)',
  shopping: '/(shopping)',
  fixeds: '/(fixeds)',
  financings: '/(fixeds)/FinancingsScreen',
  savings: '/(savings)',
  vehicle: '/(vehicle)',
  bags: '/(bags)',
  records: '/(financials)/RecordsScreen',
  shared: '/(people)',
  closings: '/(closing)',
};

/**
 * Minimal, fictional examples for the empty template. They never read the
 * database and only help the external AI understand the contract.
 */
const TEMPLATE_ROWS: Record<string, AiDataRow> = {
  paymentTypes: { paymentTypeName: 'Cash', color: '#2E7D32' },
  paymentMethods: {
    methodName: 'Cash',
    paymentTypeName: 'Cash',
    isCreditCard: false,
  },
  categories: { categoryName: 'Food' },
  recordTypes: { typeName: 'Expense', effect: '-' },
  groups: {
    ref: 'Groups:1',
    groupName: 'December 2026',
    goal: '0.00',
    year: 2026,
    month: 12,
    periodStart: '2026-12-01',
    periodEnd: '2026-12-31',
  },
  people: { ref: 'People:1', name: 'Ana', notes: null, isActive: true },
  fixed: {
    ref: 'Fixed:1',
    fixedName: 'Rent',
    fixedAmount: '500.00',
    fixedDay: 5,
    recordTypeName: 'Expense',
    categoryName: 'Food',
    paymentMethodName: 'Cash',
  },
  budgetTemplates: {
    ref: 'BudgetTemplates:1',
    templateName: 'Monthly template',
    description: 'Example',
    isDefault: false,
  },
  budgetTemplateItems: {
    ref: 'BudgetTemplateItems:1',
    budgetTemplateRef: 'BudgetTemplates:1',
    amount: '100.00',
    recordTypeName: 'Expense',
    categoryName: 'Food',
    scope: 'category',
    priority: 2,
  },
  budgetPlans: {
    ref: 'BudgetPlans:1',
    groupRef: 'Groups:1',
    planName: 'December 2026',
    alertThresholdPercent: 80,
  },
  budgetLines: {
    ref: 'BudgetLines:1',
    budgetPlanRef: 'BudgetPlans:1',
    categoryName: 'Food',
    recordTypeName: 'Expense',
    scope: 'category',
    plannedAmount: '350.00',
    priority: 2,
  },
  shoppingLists: {
    ref: 'ShoppingLists:1',
    listName: 'Groceries',
    status: 'open',
  },
  shoppingListItems: {
    ref: 'ShoppingListItems:1',
    shoppingListRef: 'ShoppingLists:1',
    itemName: 'Milk',
    priceCents: '2.50',
    quantity: 1,
    unit: 'unit',
    isChecked: false,
    sortOrder: 0,
  },
  financings: {
    ref: 'Financings:1',
    name: 'Loan',
    kind: 'bank_loan',
    principalCents: '1000.00',
    financedCents: '1000.00',
    annualRateBps: 0,
    termMonths: 12,
    startDate: '2026-12-01',
  },
  financingPayments: {
    ref: 'FinancingPayments:1',
    financingRef: 'Financings:1',
    date: '2026-12-15',
    amountCents: '100.00',
  },
  financingAdjustments: {
    ref: 'FinancingAdjustments:1',
    financingRef: 'Financings:1',
    date: '2026-12-15',
    amountCents: '0.00',
    reason: 'Example',
  },
  savings: {
    ref: 'Savings:1',
    savingName: 'Emergency fund',
    amount: '0.00',
    targetAmountCents: '3000.00',
    targetDate: '2027-06-30',
    contributionRule: 'amount',
    contributionAmountCents: '250.00',
  },
  savingsHistory: {
    ref: 'SavingsHistory:1',
    savingRef: 'Savings:1',
    date: '2026-12-15',
    amountCents: '250.00',
    direction: 'deposit',
  },
  vehicles: {
    ref: 'Vehicles:1',
    name: 'Car',
    make: 'Make',
    model: 'Model',
    year: 2020,
    plate: 'ABC123',
  },
  vehicleFuelEntries: {
    ref: 'VehicleFuelEntries:1',
    vehicleRef: 'Vehicles:1',
    date: '2026-12-15',
    volume: 10,
    totalCost: '35.00',
    isFullTank: true,
  },
  vehicleMaintenance: {
    ref: 'VehicleMaintenance:1',
    vehicleRef: 'Vehicles:1',
    date: '2026-12-15',
    serviceType: 'oil',
    title: 'Oil change',
    cost: '45.00',
  },
  vehicleMaintenanceItems: {
    ref: 'VehicleMaintenanceItems:1',
    maintenanceRef: 'VehicleMaintenance:1',
    name: 'Oil',
    quantity: 4,
    unit: 'quarts',
    cost: '45.00',
  },
  vehicleReminders: {
    ref: 'VehicleReminders:1',
    vehicleRef: 'Vehicles:1',
    title: 'Next service',
    dueDate: '2027-03-01',
  },
  vehicleExpenseLinks: {
    ref: 'VehicleExpenseLinks:1',
    vehicleRef: 'Vehicles:1',
    expenseRef: 'VehicleFuelEntries:1',
    ownerType: 'vehicle_fuel',
  },
  bags: { ref: 'Bags:1', bagName: 'Savings goals' },
  bagItems: { ref: 'BagItems:1', bagRef: 'Bags:1', valueCents: '100.00' },
  records: {
    ref: 'Records:1',
    amount: '25.00',
    recordName: 'Groceries',
    date: '2026-12-15',
    groupRef: 'Groups:1',
    categoryName: 'Food',
    recordTypeName: 'Expense',
    paymentMethodName: 'Cash',
  },
  paidCredits: {
    ref: 'PaidCredits:1',
    amount: '100.00',
    date: '2026-12-15',
    groupRef: 'Groups:1',
    paymentMethodName: 'Cash',
  },
  sharedExpenseParticipants: {
    ref: 'SharedExpenseParticipants:1',
    ownerType: 'record',
    ownerRef: 'Records:1',
    personRef: 'People:1',
    shareMode: 'percent',
    sharePercent: 50,
  },
  sharedPaymentAllocations: {
    ref: 'SharedPaymentAllocations:1',
    paymentRef: 'Records:1',
    personRef: 'People:1',
    amountCents: '12.50',
  },
  personSettlements: {
    ref: 'PersonSettlements:1',
    personRef: 'People:1',
    groupRef: 'Groups:1',
    date: '2026-12-15',
    amountCents: '20.00',
    direction: 'i_paid_them',
  },
  groupClosings: {
    ref: 'GroupClosings:1',
    groupRef: 'Groups:1',
    closeName: 'December closing',
    closeDate: '2026-12-31',
    periodStart: '2026-12-01',
    periodEnd: '2026-12-31',
    status: 'draft',
  },
  groupClosingLines: {
    ref: 'GroupClosingLines:1',
    closingRef: 'GroupClosings:1',
    section: 'available',
    kind: 'manual',
    label: 'Adjustment',
    operation: 'add',
    amountCents: '0.00',
  },
};

export const buildAiTemplateData = (
  blocks: readonly AiBlockId[],
  help: string
): AiData => {
  const data: AiData = {};
  for (const block of blocks) {
    for (const { table, collection } of AI_BLOCKS[block].tables) {
      const example = TEMPLATE_ROWS[collection] ?? {
        ref: `${table}:1`,
      };
      data[collection] = [{ _help: help, ...example }];
    }
  }
  return data;
};
