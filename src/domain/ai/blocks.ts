import type { FeatureId } from '@/src/features/types';

import type {
  AiBlockCategory,
  AiBlockDefinition,
  AiBlockId,
} from './types';

export const AI_BLOCK_IDS: AiBlockId[] = [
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

export const AI_BLOCK_CATEGORIES: AiBlockCategory[] = [
  'essential',
  'planning',
  'movements',
  'tools',
];

export const AI_BLOCKS: Record<AiBlockId, AiBlockDefinition> = {
  catalogs: {
    id: 'catalogs',
    feature: null,
    category: 'essential',
    tables: [
      { table: 'PaymentTypes', collection: 'paymentTypes' },
      { table: 'PaymentMethods', collection: 'paymentMethods' },
      { table: 'Categories', collection: 'categories' },
      { table: 'RecordTypes', collection: 'recordTypes' },
    ],
    dependsOn: [],
    exports: true,
    imports: true,
  },
  groups: {
    id: 'groups',
    feature: null,
    category: 'essential',
    tables: [{ table: 'Groups', collection: 'groups' }],
    dependsOn: [],
    exports: true,
    imports: true,
  },
  people: {
    id: 'people',
    feature: 'people',
    category: 'planning',
    tables: [{ table: 'People', collection: 'people' }],
    dependsOn: [],
    exports: true,
    imports: true,
  },
  budgets: {
    id: 'budgets',
    feature: 'budget',
    category: 'planning',
    tables: [
      { table: 'BudgetTemplates', collection: 'budgetTemplates' },
      { table: 'BudgetTemplateItems', collection: 'budgetTemplateItems' },
      { table: 'BudgetPlans', collection: 'budgetPlans' },
      { table: 'BudgetLines', collection: 'budgetLines' },
    ],
    dependsOn: ['groups', 'catalogs'],
    exports: true,
    imports: true,
  },
  shopping: {
    id: 'shopping',
    feature: 'shopping',
    category: 'planning',
    tables: [
      { table: 'ShoppingLists', collection: 'shoppingLists' },
      { table: 'ShoppingListItems', collection: 'shoppingListItems' },
    ],
    dependsOn: ['catalogs'],
    exports: true,
    imports: true,
  },
  fixeds: {
    id: 'fixeds',
    feature: 'fixeds',
    category: 'planning',
    tables: [{ table: 'Fixed', collection: 'fixed' }],
    dependsOn: ['catalogs'],
    exports: true,
    imports: true,
  },
  financings: {
    id: 'financings',
    feature: 'financings',
    category: 'planning',
    tables: [
      { table: 'Financings', collection: 'financings' },
      { table: 'FinancingPayments', collection: 'financingPayments' },
      { table: 'FinancingAdjustments', collection: 'financingAdjustments' },
    ],
    dependsOn: ['groups', 'catalogs'],
    exports: true,
    imports: true,
  },
  savings: {
    id: 'savings',
    feature: 'savings',
    category: 'planning',
    tables: [
      { table: 'Savings', collection: 'savings' },
      { table: 'SavingsHistory', collection: 'savingsHistory' },
    ],
    dependsOn: ['groups', 'catalogs'],
    exports: true,
    imports: true,
  },
  vehicle: {
    id: 'vehicle',
    feature: 'vehicle',
    category: 'tools',
    tables: [
      { table: 'Vehicles', collection: 'vehicles' },
      { table: 'VehicleFuelEntries', collection: 'vehicleFuelEntries' },
      { table: 'VehicleMaintenance', collection: 'vehicleMaintenance' },
      { table: 'VehicleMaintenanceItems', collection: 'vehicleMaintenanceItems' },
      { table: 'VehicleReminders', collection: 'vehicleReminders' },
      { table: 'VehicleExpenseLinks', collection: 'vehicleExpenseLinks' },
    ],
    dependsOn: ['catalogs'],
    exports: true,
    imports: true,
  },
  bags: {
    id: 'bags',
    feature: null,
    category: 'tools',
    tables: [
      { table: 'Bags', collection: 'bags' },
      { table: 'BagItems', collection: 'bagItems' },
    ],
    dependsOn: [],
    exports: true,
    imports: true,
  },
  records: {
    id: 'records',
    feature: null,
    category: 'movements',
    tables: [
      { table: 'Records', collection: 'records' },
      { table: 'PaidCredits', collection: 'paidCredits' },
    ],
    dependsOn: ['groups', 'catalogs'],
    exports: true,
    imports: true,
  },
  shared: {
    id: 'shared',
    feature: 'shared',
    category: 'movements',
    tables: [
      { table: 'PersonSettlements', collection: 'personSettlements' },
      { table: 'SharedExpenseParticipants', collection: 'sharedExpenseParticipants' },
      { table: 'SharedPaymentAllocations', collection: 'sharedPaymentAllocations' },
    ],
    dependsOn: ['people', 'records'],
    exports: true,
    imports: true,
  },
  closings: {
    id: 'closings',
    feature: 'closing',
    category: 'tools',
    tables: [
      { table: 'GroupClosings', collection: 'groupClosings' },
      { table: 'GroupClosingLines', collection: 'groupClosingLines' },
    ],
    dependsOn: ['groups', 'records'],
    exports: true,
    imports: true,
  },
};

export const isAiBlockId = (value: unknown): value is AiBlockId =>
  typeof value === 'string' &&
  (AI_BLOCK_IDS as string[]).includes(value);

export const getAiBlock = (id: AiBlockId): AiBlockDefinition => AI_BLOCKS[id];

const isBlockEnabled = (
  block: AiBlockDefinition,
  enabled?: Partial<Record<FeatureId, boolean>>
): boolean => {
  if (!block.feature) return true;
  if (!enabled) return true;
  return enabled[block.feature] === true;
};

/** Returns blocks whose feature is active. Core blocks are always included. */
export const getAiBlocks = (
  enabled?: Partial<Record<FeatureId, boolean>>
): AiBlockDefinition[] =>
  AI_BLOCK_IDS.map((id) => AI_BLOCKS[id]).filter((block) =>
    isBlockEnabled(block, enabled)
  );

export const filterAiBlocksByFeature = (
  ids: readonly AiBlockId[],
  enabled?: Partial<Record<FeatureId, boolean>>
): AiBlockId[] => {
  const allowed = new Set(getAiBlocks(enabled).map((block) => block.id));
  return ids.filter((id) => allowed.has(id));
};

export const isAiBlockEnabled = (
  id: AiBlockId,
  enabled?: Partial<Record<FeatureId, boolean>>
): boolean => isBlockEnabled(AI_BLOCKS[id], enabled);
