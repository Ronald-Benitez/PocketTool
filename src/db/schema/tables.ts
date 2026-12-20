import type { TableDefinition, TableSchema } from '../types';

export const SCHEMA_VERSION = 35;

export type TableName =
  | 'Groups'
  | 'PaymentTypes'
  | 'PaymentMethods'
  | 'Categories'
  | 'RecordTypes'
  | 'Fixed'
  | 'Records'
  | 'RecordImages'
  | 'PaidCredits'
  | 'Financings'
  | 'FinancingPayments'
  | 'FinancingAdjustments'
  | 'People'
  | 'PersonSettlements'
  | 'SharedExpenseParticipants'
  | 'SharedPaymentAllocations'
  | 'BudgetTemplates'
  | 'BudgetTemplateItems'
  | 'BudgetPlans'
  | 'BudgetLines'
  | 'Savings'
  | 'SavingsHistory'
  | 'SavingsSettings'
  | 'GroupClosings'
  | 'GroupClosingLines'
  | 'ChartPreferences'
  | 'Vehicles'
  | 'VehicleFuelEntries'
  | 'VehicleMaintenance'
  | 'VehicleMaintenanceItems'
  | 'VehicleReminders'
  | 'VehicleSettings'
  | 'VehicleExpenseLinks'
  | 'ShoppingLists'
  | 'ShoppingListItems'
  | 'Bags'
  | 'BagItems'
  | 'Reminders'
  | 'Migrations';

const softDelete = { name: 'deleted_at', type: 'INTEGER', kind: 'timestamp', defaultValue: null } as const;
const createdAt = { name: 'created_at', type: 'INTEGER', kind: 'timestamp', defaultValue: null } as const;
const updatedAt = { name: 'updated_at', type: 'INTEGER', kind: 'timestamp', defaultValue: null } as const;
const timestamps = [createdAt, updatedAt] as const;

export const APP_SCHEMA: Record<TableName, TableDefinition> = {
  Groups: {
    name: 'Groups',
    sqlName: 'groups',
    entity: 'Group',
    columns: [
      { name: 'id', type: 'INTEGER', primaryKey: true, autoIncrement: true },
      { name: 'group_name', type: 'TEXT', notNull: true },
      { name: 'goal', type: 'INTEGER', kind: 'money', notNull: true },
      { name: 'year', type: 'INTEGER', notNull: true },
      { name: 'month', type: 'INTEGER', notNull: true },
      { name: 'period_start', type: 'INTEGER', kind: 'timestamp', defaultValue: null },
      { name: 'period_end', type: 'INTEGER', kind: 'timestamp', defaultValue: null },
      { name: 'period_mode', type: 'TEXT', notNull: true, defaultValue: 'calendar_month' },
      ...timestamps,
      softDelete,
    ],
    indexes: [
      { name: 'idx_groups_active', columns: ['year', 'month'], where: 'deleted_at IS NULL' },
      {
        name: 'idx_groups_period',
        columns: ['period_start', 'period_end'],
        where: 'deleted_at IS NULL',
      },
    ],
  },
  PaymentTypes: {
    name: 'PaymentTypes',
    sqlName: 'payment_types',
    entity: 'PaymentType',
    columns: [
      { name: 'id', type: 'INTEGER', primaryKey: true, autoIncrement: true },
      { name: 'payment_type_name', type: 'TEXT', unique: true },
      { name: 'payment_color', type: 'TEXT', defaultValue: '#000000' },
      ...timestamps,
      softDelete,
    ],
  },
  PaymentMethods: {
    name: 'PaymentMethods',
    sqlName: 'payment_methods',
    entity: 'PaymentMethod',
    columns: [
      { name: 'id', type: 'INTEGER', primaryKey: true, autoIncrement: true },
      { name: 'method_name', type: 'TEXT', notNull: true, unique: true },
      { name: 'closing_date', type: 'INTEGER' },
      { name: 'payment_date', type: 'INTEGER' },
      {
        name: 'payment_type_id',
        type: 'INTEGER',
        references: { table: 'PaymentTypes', column: 'id', onDelete: 'SET NULL' },
      },
      { name: 'is_credit_card', type: 'INTEGER', kind: 'boolean', notNull: true, defaultValue: 0 },
      { name: 'credit_limit', type: 'INTEGER', kind: 'money' },
      { name: 'visual_kind', type: 'TEXT', notNull: true, defaultValue: 'other' },
      { name: 'card_brand', type: 'TEXT' },
      { name: 'card_style', type: 'TEXT' },
      { name: 'card_color', type: 'TEXT' },
      { name: 'card_last4', type: 'TEXT' },
      { name: 'card_holder', type: 'TEXT' },
      { name: 'card_issuer', type: 'TEXT' },
      ...timestamps,
      softDelete,
    ],
    indexes: [
      { name: 'idx_payment_methods_type', columns: ['payment_type_id'], where: 'deleted_at IS NULL' },
    ],
  },
  Categories: {
    name: 'Categories',
    sqlName: 'categories',
    entity: 'Category',
    columns: [
      { name: 'id', type: 'INTEGER', primaryKey: true, autoIncrement: true },
      { name: 'category_name', type: 'TEXT', notNull: true },
      { name: 'icon_kind', type: 'TEXT', notNull: true, defaultValue: 'none' },
      { name: 'icon_value', type: 'TEXT' },
      { name: 'icon_color', type: 'TEXT' },
      ...timestamps,
      softDelete,
    ],
    indexes: [
      {
        name: 'idx_categories_category_name_unique',
        columns: ['category_name'],
        unique: true,
        where: 'deleted_at IS NULL',
      },
    ],
  },
  RecordTypes: {
    name: 'RecordTypes',
    sqlName: 'record_types',
    entity: 'RecordType',
    columns: [
      { name: 'id', type: 'INTEGER', primaryKey: true, autoIncrement: true },
      { name: 'type_name', type: 'TEXT', notNull: true, unique: true },
      { name: 'effect', type: 'TEXT', defaultValue: '=' },
      { name: 'record_color', type: 'TEXT', defaultValue: '#000000' },
      ...timestamps,
      softDelete,
    ],
  },
  Fixed: {
    name: 'Fixed',
    sqlName: 'fixed_records',
    entity: 'FixedRecord',
    columns: [
      { name: 'id', type: 'INTEGER', primaryKey: true, autoIncrement: true },
      { name: 'fixed_amount', type: 'INTEGER', kind: 'money', notNull: true },
      { name: 'fixed_name', type: 'TEXT', notNull: true },
      { name: 'fixed_day', type: 'INTEGER', notNull: true },
      {
        name: 'record_type_id',
        type: 'INTEGER',
        references: { table: 'RecordTypes', column: 'id', onDelete: 'SET NULL' },
      },
      {
        name: 'category_id',
        type: 'INTEGER',
        references: { table: 'Categories', column: 'id', onDelete: 'SET NULL' },
      },
      {
        name: 'payment_method_id',
        type: 'INTEGER',
        references: { table: 'PaymentMethods', column: 'id', onDelete: 'SET NULL' },
      },
      ...timestamps,
      softDelete,
    ],
    indexes: [
      { name: 'idx_fixed_active', columns: ['fixed_day'], where: 'deleted_at IS NULL' },
      { name: 'idx_fixed_category', columns: ['category_id'], where: 'deleted_at IS NULL' },
      { name: 'idx_fixed_payment_method', columns: ['payment_method_id'], where: 'deleted_at IS NULL' },
      { name: 'idx_fixed_record_type', columns: ['record_type_id'], where: 'deleted_at IS NULL' },
    ],
  },
  People: {
    name: 'People',
    sqlName: 'people',
    entity: 'Person',
    columns: [
      { name: 'id', type: 'INTEGER', primaryKey: true, autoIncrement: true },
      { name: 'name', type: 'TEXT', notNull: true },
      { name: 'notes', type: 'TEXT' },
      {
        name: 'is_active',
        type: 'INTEGER',
        kind: 'boolean',
        notNull: true,
        defaultValue: 1,
      },
      ...timestamps,
      softDelete,
    ],
    indexes: [
      {
        name: 'idx_people_active',
        columns: ['is_active'],
        where: 'deleted_at IS NULL',
      },
    ],
  },
  Records: {
    name: 'Records',
    sqlName: 'records',
    entity: 'RecordEntry',
    columns: [
      { name: 'id', type: 'INTEGER', primaryKey: true, autoIncrement: true },
      { name: 'amount', type: 'INTEGER', kind: 'money', notNull: true },
      { name: 'own_amount_cents', type: 'INTEGER', kind: 'money' },
      { name: 'shared_amount_cents', type: 'INTEGER', kind: 'money' },
      { name: 'record_name', type: 'TEXT', notNull: true },
      { name: 'date', type: 'INTEGER', kind: 'timestamp', notNull: true },
      {
        name: 'record_type_id',
        type: 'INTEGER',
        references: { table: 'RecordTypes', column: 'id', onDelete: 'SET NULL' },
      },
      {
        name: 'group_id',
        type: 'INTEGER',
        references: { table: 'Groups', column: 'id', onDelete: 'CASCADE' },
      },
      {
        name: 'category_id',
        type: 'INTEGER',
        references: { table: 'Categories', column: 'id', onDelete: 'SET NULL' },
      },
      {
        name: 'payment_method_id',
        type: 'INTEGER',
        references: { table: 'PaymentMethods', column: 'id', onDelete: 'SET NULL' },
      },
      {
        name: 'fixed_id',
        type: 'INTEGER',
        references: { table: 'Fixed', column: 'id', onDelete: 'SET NULL' },
      },
      {
        name: 'paid_credit_id',
        type: 'INTEGER',
        references: { table: 'PaidCredits', column: 'id', onDelete: 'SET NULL' },
      },
      {
        name: 'saving_id',
        type: 'INTEGER',
        references: { table: 'Savings', column: 'id', onDelete: 'SET NULL' },
      },
      {
        name: 'paid_by_person_id',
        type: 'INTEGER',
        references: { table: 'People', column: 'id', onDelete: 'SET NULL' },
      },
      { name: 'paid_scope', type: 'TEXT', notNull: true, defaultValue: 'full' },
      ...timestamps,
      softDelete,
    ],
    indexes: [
      { name: 'idx_records_group_date', columns: ['group_id', 'date'], where: 'deleted_at IS NULL' },
      { name: 'idx_records_paid_by', columns: ['paid_by_person_id'], where: 'deleted_at IS NULL' },
      { name: 'idx_records_category', columns: ['category_id'], where: 'deleted_at IS NULL' },
      { name: 'idx_records_payment_method', columns: ['payment_method_id'], where: 'deleted_at IS NULL' },
      { name: 'idx_records_record_type', columns: ['record_type_id'], where: 'deleted_at IS NULL' },
      { name: 'idx_records_fixed', columns: ['fixed_id'], where: 'deleted_at IS NULL' },
      { name: 'idx_records_paid_credit', columns: ['paid_credit_id'], where: 'deleted_at IS NULL' },
    ],
  },
  RecordImages: {
    name: 'RecordImages',
    sqlName: 'record_images',
    entity: 'RecordImage',
    columns: [
      { name: 'id', type: 'INTEGER', primaryKey: true, autoIncrement: true },
      {
        name: 'record_id',
        type: 'INTEGER',
        notNull: true,
        references: { table: 'Records', column: 'id', onDelete: 'CASCADE' },
      },
      { name: 'file_name', type: 'TEXT', notNull: true },
      ...timestamps,
      softDelete,
    ],
    indexes: [
      {
        name: 'idx_record_images_record',
        columns: ['record_id'],
        where: 'deleted_at IS NULL',
      },
      {
        name: 'idx_record_images_file_unique',
        columns: ['file_name'],
        unique: true,
        where: 'deleted_at IS NULL',
      },
    ],
  },
  PaidCredits: {
    name: 'PaidCredits',
    sqlName: 'paid_credits',
    entity: 'PaidCredit',
    columns: [
      { name: 'id', type: 'INTEGER', primaryKey: true, autoIncrement: true },
      { name: 'amount', type: 'INTEGER', kind: 'money', notNull: true },
      { name: 'date', type: 'INTEGER', kind: 'timestamp', notNull: true },
      {
        name: 'group_id',
        type: 'INTEGER',
        references: { table: 'Groups', column: 'id', onDelete: 'CASCADE' },
      },
      {
        name: 'payment_method_id',
        type: 'INTEGER',
        references: { table: 'PaymentMethods', column: 'id', onDelete: 'SET NULL' },
      },
      ...timestamps,
      softDelete,
    ],
    indexes: [
      { name: 'idx_paid_credits_group', columns: ['group_id'], where: 'deleted_at IS NULL' },
      { name: 'idx_paid_credits_payment_method', columns: ['payment_method_id'], where: 'deleted_at IS NULL' },
      { name: 'idx_paid_credits_date', columns: ['date'], where: 'deleted_at IS NULL' },
    ],
  },
  Financings: {
    name: 'Financings',
    sqlName: 'financings',
    entity: 'Financing',
    columns: [
      { name: 'id', type: 'INTEGER', primaryKey: true, autoIncrement: true },
      { name: 'name', type: 'TEXT', notNull: true },
      { name: 'kind', type: 'TEXT', notNull: true },
      { name: 'lender', type: 'TEXT' },
      { name: 'principal_cents', type: 'INTEGER', kind: 'money', notNull: true, defaultValue: 0 },
      { name: 'down_payment_cents', type: 'INTEGER', kind: 'money', notNull: true, defaultValue: 0 },
      { name: 'financed_cents', type: 'INTEGER', kind: 'money', notNull: true, defaultValue: 0 },
      { name: 'payment_cents', type: 'INTEGER', kind: 'money' },
      { name: 'annual_rate_bps', type: 'INTEGER', notNull: true, defaultValue: 0 },
      { name: 'rate_type', type: 'TEXT', notNull: true, defaultValue: 'fixed' },
      { name: 'term_months', type: 'INTEGER', notNull: true, defaultValue: 1 },
      { name: 'start_date', type: 'INTEGER', kind: 'timestamp', notNull: true },
      { name: 'first_payment_date', type: 'INTEGER', kind: 'timestamp' },
      { name: 'payment_day', type: 'INTEGER' },
      {
        name: 'payment_method_id',
        type: 'INTEGER',
        references: { table: 'PaymentMethods', column: 'id', onDelete: 'SET NULL' },
      },
      {
        name: 'category_id',
        type: 'INTEGER',
        references: { table: 'Categories', column: 'id', onDelete: 'SET NULL' },
      },
      {
        name: 'record_type_id',
        type: 'INTEGER',
        references: { table: 'RecordTypes', column: 'id', onDelete: 'SET NULL' },
      },
      { name: 'paid_installments_before_app', type: 'INTEGER', notNull: true, defaultValue: 0 },
      { name: 'capital_paid_before_app_cents', type: 'INTEGER', kind: 'money', notNull: true, defaultValue: 0 },
      { name: 'is_shared', type: 'INTEGER', kind: 'boolean', notNull: true, defaultValue: 0 },
      { name: 'shared_percent', type: 'REAL' },
      { name: 'shared_counterparty', type: 'TEXT' },
      { name: 'status', type: 'TEXT', notNull: true, defaultValue: 'active' },
      { name: 'notes', type: 'TEXT' },
      ...timestamps,
      softDelete,
    ],
    indexes: [
      { name: 'idx_financings_status', columns: ['status', 'first_payment_date'], where: 'deleted_at IS NULL' },
      { name: 'idx_financings_payment_method', columns: ['payment_method_id'], where: 'deleted_at IS NULL' },
    ],
  },
  FinancingPayments: {
    name: 'FinancingPayments',
    sqlName: 'financing_payments',
    entity: 'FinancingPayment',
    columns: [
      { name: 'id', type: 'INTEGER', primaryKey: true, autoIncrement: true },
      {
        name: 'financing_id',
        type: 'INTEGER',
        references: { table: 'Financings', column: 'id', onDelete: 'CASCADE' },
        notNull: true,
      },
      { name: 'date', type: 'INTEGER', kind: 'timestamp', notNull: true },
      { name: 'amount_cents', type: 'INTEGER', kind: 'money', notNull: true },
      { name: 'principal_cents', type: 'INTEGER', kind: 'money', notNull: true, defaultValue: 0 },
      { name: 'interest_cents', type: 'INTEGER', kind: 'money', notNull: true, defaultValue: 0 },
      { name: 'insurance_cents', type: 'INTEGER', kind: 'money', notNull: true, defaultValue: 0 },
      { name: 'fees_cents', type: 'INTEGER', kind: 'money', notNull: true, defaultValue: 0 },
      { name: 'extra_principal_cents', type: 'INTEGER', kind: 'money', notNull: true, defaultValue: 0 },
      { name: 'extra_reduce_payment_cents', type: 'INTEGER', kind: 'money', notNull: true, defaultValue: 0 },
      { name: 'is_shared', type: 'INTEGER', kind: 'boolean', notNull: true, defaultValue: 0 },
      { name: 'shared_amount_cents', type: 'INTEGER', kind: 'money' },
      {
        name: 'group_id',
        type: 'INTEGER',
        references: { table: 'Groups', column: 'id', onDelete: 'SET NULL' },
      },
      {
        name: 'payment_method_id',
        type: 'INTEGER',
        references: { table: 'PaymentMethods', column: 'id', onDelete: 'SET NULL' },
      },
      { name: 'record_id', type: 'INTEGER' },
      { name: 'notes', type: 'TEXT' },
      ...timestamps,
      softDelete,
    ],
    indexes: [
      { name: 'idx_financing_payments_financing_date', columns: ['financing_id', 'date'], where: 'deleted_at IS NULL' },
      { name: 'idx_financing_payments_group', columns: ['group_id'], where: 'deleted_at IS NULL' },
    ],
  },
  FinancingAdjustments: {
    name: 'FinancingAdjustments',
    sqlName: 'financing_adjustments',
    entity: 'FinancingAdjustment',
    columns: [
      { name: 'id', type: 'INTEGER', primaryKey: true, autoIncrement: true },
      {
        name: 'financing_id',
        type: 'INTEGER',
        references: { table: 'Financings', column: 'id', onDelete: 'CASCADE' },
        notNull: true,
      },
      { name: 'date', type: 'INTEGER', kind: 'timestamp', notNull: true },
      { name: 'kind', type: 'TEXT', notNull: true },
      { name: 'new_annual_rate_bps', type: 'INTEGER' },
      { name: 'new_term_months', type: 'INTEGER' },
      { name: 'new_payment_cents', type: 'INTEGER', kind: 'money' },
      { name: 'capitalized_interest_cents', type: 'INTEGER', kind: 'money' },
      { name: 'fees_cents', type: 'INTEGER', kind: 'money' },
      { name: 'notes', type: 'TEXT' },
      ...timestamps,
      softDelete,
    ],
    indexes: [
      { name: 'idx_financing_adjustments_financing_date', columns: ['financing_id', 'date'], where: 'deleted_at IS NULL' },
    ],
  },
  PersonSettlements: {
    name: 'PersonSettlements',
    sqlName: 'person_settlements',
    entity: 'PersonSettlement',
    columns: [
      { name: 'id', type: 'INTEGER', primaryKey: true, autoIncrement: true },
      {
        name: 'person_id',
        type: 'INTEGER',
        references: { table: 'People', column: 'id', onDelete: 'CASCADE' },
        notNull: true,
      },
      {
        name: 'group_id',
        type: 'INTEGER',
        references: { table: 'Groups', column: 'id', onDelete: 'SET NULL' },
      },
      { name: 'date', type: 'INTEGER', kind: 'timestamp', notNull: true },
      { name: 'amount_cents', type: 'INTEGER', kind: 'money', notNull: true },
      { name: 'direction', type: 'TEXT', notNull: true },
      { name: 'notes', type: 'TEXT' },
      ...timestamps,
      softDelete,
    ],
    indexes: [
      {
        name: 'idx_person_settlements_person_date',
        columns: ['person_id', 'date'],
        where: 'deleted_at IS NULL',
      },
      {
        name: 'idx_person_settlements_group_date',
        columns: ['group_id', 'date'],
        where: 'deleted_at IS NULL',
      },
    ],
  },
  SharedExpenseParticipants: {
    name: 'SharedExpenseParticipants',
    sqlName: 'shared_expense_participants',
    entity: 'SharedExpenseParticipant',
    columns: [
      { name: 'id', type: 'INTEGER', primaryKey: true, autoIncrement: true },
      { name: 'owner_type', type: 'TEXT', notNull: true },
      { name: 'owner_id', type: 'INTEGER', notNull: true },
      {
        name: 'person_id',
        type: 'INTEGER',
        references: { table: 'People', column: 'id', onDelete: 'CASCADE' },
        notNull: true,
      },
      { name: 'share_percent', type: 'REAL', notNull: true },
      { name: 'share_mode', type: 'TEXT', notNull: true, defaultValue: 'percent' },
      { name: 'share_amount_cents', type: 'INTEGER', kind: 'money' },
      { name: 'notes', type: 'TEXT' },
      ...timestamps,
      softDelete,
    ],
    indexes: [
      {
        name: 'idx_shared_owner',
        columns: ['owner_type', 'owner_id'],
        where: 'deleted_at IS NULL',
      },
      {
        name: 'idx_shared_person',
        columns: ['person_id'],
        where: 'deleted_at IS NULL',
      },
    ],
  },
  SharedPaymentAllocations: {
    name: 'SharedPaymentAllocations',
    sqlName: 'shared_payment_allocations',
    entity: 'SharedPaymentAllocation',
    columns: [
      { name: 'id', type: 'INTEGER', primaryKey: true, autoIncrement: true },
      {
        name: 'person_id',
        type: 'INTEGER',
        references: { table: 'People', column: 'id', onDelete: 'CASCADE' },
        notNull: true,
      },
      { name: 'owner_type', type: 'TEXT', notNull: true },
      { name: 'owner_id', type: 'INTEGER', notNull: true },
      {
        name: 'record_id',
        type: 'INTEGER',
        references: { table: 'Records', column: 'id', onDelete: 'CASCADE' },
        notNull: true,
      },
      {
        name: 'financing_payment_id',
        type: 'INTEGER',
        references: {
          table: 'FinancingPayments',
          column: 'id',
          onDelete: 'SET NULL',
        },
      },
      { name: 'label', type: 'TEXT', notNull: true },
      { name: 'date', type: 'INTEGER', kind: 'timestamp', notNull: true },
      { name: 'amount_cents', type: 'INTEGER', kind: 'money', notNull: true },
      { name: 'share_percent', type: 'REAL', notNull: true },
      ...timestamps,
      softDelete,
    ],
    indexes: [
      {
        name: 'idx_shared_allocations_person_date',
        columns: ['person_id', 'date'],
        where: 'deleted_at IS NULL',
      },
      {
        name: 'idx_shared_allocations_record',
        columns: ['record_id'],
        where: 'deleted_at IS NULL',
      },
      {
        name: 'idx_shared_allocations_owner',
        columns: ['owner_type', 'owner_id'],
        where: 'deleted_at IS NULL',
      },
    ],
  },
  BudgetTemplates: {
    name: 'BudgetTemplates',
    sqlName: 'budget_templates',
    entity: 'BudgetTemplate',
    columns: [
      { name: 'id', type: 'INTEGER', primaryKey: true, autoIncrement: true },
      { name: 'template_name', type: 'TEXT', notNull: true, unique: true },
      { name: 'description', type: 'TEXT' },
      { name: 'is_default', type: 'INTEGER', kind: 'boolean', defaultValue: 0 },
      { name: 'notes', type: 'TEXT' },
      ...timestamps,
      softDelete,
    ],
  },
  BudgetTemplateItems: {
    name: 'BudgetTemplateItems',
    sqlName: 'budget_template_items',
    entity: 'BudgetTemplateItem',
    columns: [
      { name: 'id', type: 'INTEGER', primaryKey: true, autoIncrement: true },
      {
        name: 'budget_template_id',
        type: 'INTEGER',
        references: { table: 'BudgetTemplates', column: 'id', onDelete: 'CASCADE' },
        notNull: true,
      },
      { name: 'amount', type: 'INTEGER', kind: 'money', notNull: true },
      {
        name: 'record_type_id',
        type: 'INTEGER',
        references: { table: 'RecordTypes', column: 'id', onDelete: 'SET NULL' },
        notNull: true,
      },
      {
        name: 'category_id',
        type: 'INTEGER',
        references: { table: 'Categories', column: 'id', onDelete: 'SET NULL' },
        notNull: true,
      },
      {
        name: 'fixed_id',
        type: 'INTEGER',
        references: { table: 'Fixed', column: 'id', onDelete: 'SET NULL' },
      },
      { name: 'scope', type: 'TEXT', notNull: true, defaultValue: 'category' },
      { name: 'priority', type: 'INTEGER', notNull: true, defaultValue: 2 },
      { name: 'notes', type: 'TEXT' },
      { name: 'sort_order', type: 'INTEGER', notNull: true, defaultValue: 0 },
      ...timestamps,
      softDelete,
    ],
    indexes: [
      { name: 'idx_budget_template_items_template', columns: ['budget_template_id'], where: 'deleted_at IS NULL' },
      { name: 'idx_budget_template_items_category', columns: ['category_id'], where: 'deleted_at IS NULL' },
      { name: 'idx_budget_template_items_record_type', columns: ['record_type_id'], where: 'deleted_at IS NULL' },
      { name: 'idx_budget_template_items_fixed', columns: ['fixed_id'], where: 'deleted_at IS NULL' },
    ],
  },
  BudgetPlans: {
    name: 'BudgetPlans',
    sqlName: 'budget_plans',
    entity: 'BudgetPlan',
    columns: [
      { name: 'id', type: 'INTEGER', primaryKey: true, autoIncrement: true },
      {
        name: 'group_id',
        type: 'INTEGER',
        references: { table: 'Groups', column: 'id', onDelete: 'CASCADE' },
        notNull: true,
      },
      {
        name: 'template_id',
        type: 'INTEGER',
        references: { table: 'BudgetTemplates', column: 'id', onDelete: 'SET NULL' },
      },
      { name: 'plan_name', type: 'TEXT' },
      {
        name: 'alert_threshold_percent',
        type: 'INTEGER',
        notNull: true,
        defaultValue: 80,
      },
      { name: 'notes', type: 'TEXT' },
      { name: 'applied_template_at', type: 'INTEGER', kind: 'timestamp' },
      ...timestamps,
      softDelete,
    ],
    indexes: [
      {
        name: 'idx_budget_plans_group_active',
        columns: ['group_id'],
        unique: true,
        where: 'deleted_at IS NULL',
      },
      { name: 'idx_budget_plans_template', columns: ['template_id'], where: 'deleted_at IS NULL' },
    ],
  },
  BudgetLines: {
    name: 'BudgetLines',
    sqlName: 'budget_lines',
    entity: 'BudgetLine',
    columns: [
      { name: 'id', type: 'INTEGER', primaryKey: true, autoIncrement: true },
      {
        name: 'budget_plan_id',
        type: 'INTEGER',
        references: { table: 'BudgetPlans', column: 'id', onDelete: 'CASCADE' },
        notNull: true,
      },
      {
        name: 'category_id',
        type: 'INTEGER',
        references: { table: 'Categories', column: 'id', onDelete: 'SET NULL' },
      },
      {
        name: 'record_type_id',
        type: 'INTEGER',
        references: { table: 'RecordTypes', column: 'id', onDelete: 'SET NULL' },
      },
      {
        name: 'fixed_id',
        type: 'INTEGER',
        references: { table: 'Fixed', column: 'id', onDelete: 'SET NULL' },
      },
      { name: 'scope', type: 'TEXT', notNull: true, defaultValue: 'category' },
      { name: 'source', type: 'TEXT', notNull: true, defaultValue: 'manual' },
      {
        name: 'template_item_id',
        type: 'INTEGER',
        references: { table: 'BudgetTemplateItems', column: 'id', onDelete: 'SET NULL' },
      },
      { name: 'planned_amount', type: 'INTEGER', kind: 'money', notNull: true },
      { name: 'priority', type: 'INTEGER', notNull: true, defaultValue: 2 },
      { name: 'notes', type: 'TEXT' },
      { name: 'sort_order', type: 'INTEGER', notNull: true, defaultValue: 0 },
      ...timestamps,
      softDelete,
    ],
    indexes: [
      { name: 'idx_budget_lines_plan', columns: ['budget_plan_id'], where: 'deleted_at IS NULL' },
      { name: 'idx_budget_lines_category', columns: ['category_id'], where: 'deleted_at IS NULL' },
      { name: 'idx_budget_lines_record_type', columns: ['record_type_id'], where: 'deleted_at IS NULL' },
      { name: 'idx_budget_lines_fixed', columns: ['fixed_id'], where: 'deleted_at IS NULL' },
      {
        name: 'idx_budget_lines_category_unique',
        columns: ['budget_plan_id', 'category_id', 'record_type_id'],
        unique: true,
        where: "deleted_at IS NULL AND scope = 'category' AND category_id IS NOT NULL AND record_type_id IS NOT NULL",
      },
      {
        name: 'idx_budget_lines_fixed_unique',
        columns: ['budget_plan_id', 'fixed_id'],
        unique: true,
        where: "deleted_at IS NULL AND scope = 'fixed' AND fixed_id IS NOT NULL",
      },
    ],
  },
  Savings: {
    name: 'Savings',
    sqlName: 'savings',
    entity: 'Saving',
    columns: [
      { name: 'id', type: 'INTEGER', primaryKey: true, autoIncrement: true },
      { name: 'saving_name', type: 'TEXT', notNull: true },
      { name: 'amount', type: 'INTEGER', kind: 'money', notNull: true },
      { name: 'target_amount_cents', type: 'INTEGER', kind: 'money' },
      { name: 'target_date', type: 'INTEGER', kind: 'timestamp' },
      { name: 'status', type: 'TEXT', notNull: true, defaultValue: 'active' },
      { name: 'goal_reached_at', type: 'INTEGER', kind: 'timestamp' },
      { name: 'goal_alerted_at', type: 'INTEGER', kind: 'timestamp' },
      { name: 'archived_at', type: 'INTEGER', kind: 'timestamp' },
      { name: 'records_mode', type: 'TEXT', notNull: true, defaultValue: 'separate' },
      { name: 'contribution_rule', type: 'TEXT', notNull: true, defaultValue: 'none' },
      { name: 'contribution_percent_bps', type: 'INTEGER' },
      { name: 'contribution_amount_cents', type: 'INTEGER', kind: 'money' },
      { name: 'interest_rate_bps', type: 'INTEGER' },
      { name: 'icon', type: 'TEXT' },
      { name: 'color', type: 'TEXT' },
      { name: 'own_amount_cents', type: 'INTEGER', kind: 'money' },
      { name: 'shared_amount_cents', type: 'INTEGER', kind: 'money' },
      ...timestamps,
      softDelete,
    ],
    indexes: [
      { name: 'idx_savings_status', columns: ['status'], where: 'deleted_at IS NULL' },
    ],
  },
  SavingsHistory: {
    name: 'SavingsHistory',
    sqlName: 'savings_history',
    entity: 'SavingsHistoryEntry',
    columns: [
      { name: 'id', type: 'INTEGER', primaryKey: true, autoIncrement: true },
      {
        name: 'savings_id',
        type: 'INTEGER',
        references: { table: 'Savings', column: 'id', onDelete: 'CASCADE' },
      },
      {
        name: 'person_id',
        type: 'INTEGER',
        references: { table: 'People', column: 'id', onDelete: 'SET NULL' },
      },
      { name: 'kind', type: 'TEXT', notNull: true, defaultValue: 'adjustment' },
      { name: 'amount_cents', type: 'INTEGER', kind: 'money', notNull: true, defaultValue: 0 },
      { name: 'previous_amount', type: 'INTEGER', kind: 'money', notNull: true },
      { name: 'new_amount', type: 'INTEGER', kind: 'money', notNull: true },
      { name: 'change_date', type: 'INTEGER', kind: 'timestamp', notNull: true },
      { name: 'period_year', type: 'INTEGER', notNull: true, defaultValue: 0 },
      { name: 'period_month', type: 'INTEGER', notNull: true, defaultValue: 0 },
      { name: 'note', type: 'TEXT' },
      {
        name: 'record_id',
        type: 'INTEGER',
        references: { table: 'Records', column: 'id', onDelete: 'SET NULL' },
      },
      {
        name: 'group_id',
        type: 'INTEGER',
        references: { table: 'Groups', column: 'id', onDelete: 'SET NULL' },
      },
      {
        name: 'record_type_id',
        type: 'INTEGER',
        references: { table: 'RecordTypes', column: 'id', onDelete: 'SET NULL' },
      },
      ...timestamps,
      softDelete,
    ],
    indexes: [
      { name: 'idx_savings_history_saving', columns: ['savings_id'], where: 'deleted_at IS NULL' },
      { name: 'idx_savings_history_person', columns: ['person_id'], where: 'deleted_at IS NULL' },
      { name: 'idx_savings_history_period', columns: ['period_year', 'period_month'], where: 'deleted_at IS NULL' },
      { name: 'idx_savings_history_record', columns: ['record_id'], where: 'deleted_at IS NULL' },
    ],
  },
  SavingsSettings: {
    name: 'SavingsSettings',
    sqlName: 'savings_settings',
    entity: 'SavingsSetting',
    columns: [
      { name: 'id', type: 'INTEGER', primaryKey: true, autoIncrement: true },
      { name: 'setting_key', type: 'TEXT', notNull: true, unique: true },
      {
        name: 'record_type_id',
        type: 'INTEGER',
        references: { table: 'RecordTypes', column: 'id', onDelete: 'SET NULL' },
      },
      {
        name: 'payment_method_id',
        type: 'INTEGER',
        references: { table: 'PaymentMethods', column: 'id', onDelete: 'SET NULL' },
      },
      {
        name: 'category_id',
        type: 'INTEGER',
        references: { table: 'Categories', column: 'id', onDelete: 'SET NULL' },
      },
      { name: 'trophy_color', type: 'TEXT', defaultValue: '#C9A227' },
      ...timestamps,
      softDelete,
    ],
  },
  GroupClosings: {
    name: 'GroupClosings',
    sqlName: 'group_closings',
    entity: 'GroupClosing',
    columns: [
      { name: 'id', type: 'INTEGER', primaryKey: true, autoIncrement: true },
      {
        name: 'group_id',
        type: 'INTEGER',
        references: { table: 'Groups', column: 'id', onDelete: 'CASCADE' },
        notNull: true,
      },
      { name: 'close_name', type: 'TEXT', notNull: true },
      { name: 'close_date', type: 'INTEGER', kind: 'timestamp', notNull: true },
      { name: 'period_start', type: 'INTEGER', kind: 'timestamp', notNull: true },
      { name: 'period_end', type: 'INTEGER', kind: 'timestamp', notNull: true },
      { name: 'editable_until', type: 'INTEGER', kind: 'timestamp', notNull: true },
      { name: 'status', type: 'TEXT', notNull: true, defaultValue: 'draft' },
      { name: 'notes', type: 'TEXT' },
      { name: 'total_available_cents', type: 'INTEGER', kind: 'money', notNull: true, defaultValue: 0 },
      { name: 'total_reserve_cents', type: 'INTEGER', kind: 'money', notNull: true, defaultValue: 0 },
      { name: 'total_obligations_cents', type: 'INTEGER', kind: 'money', notNull: true, defaultValue: 0 },
      { name: 'result_cents', type: 'INTEGER', kind: 'money', notNull: true, defaultValue: 0 },
      { name: 'total_resolution_cents', type: 'INTEGER', kind: 'money', notNull: true, defaultValue: 0 },
      { name: 'remaining_cents', type: 'INTEGER', kind: 'money', notNull: true, defaultValue: 0 },
      ...timestamps,
      softDelete,
    ],
    indexes: [
      {
        name: 'idx_group_closings_group',
        columns: ['group_id', 'period_end'],
        where: 'deleted_at IS NULL',
      },
      {
        name: 'idx_group_closings_final',
        columns: ['group_id'],
        unique: true,
        where: "status = 'final' AND deleted_at IS NULL",
      },
    ],
  },
  GroupClosingLines: {
    name: 'GroupClosingLines',
    sqlName: 'group_closing_lines',
    entity: 'GroupClosingLine',
    columns: [
      { name: 'id', type: 'INTEGER', primaryKey: true, autoIncrement: true },
      {
        name: 'closing_id',
        type: 'INTEGER',
        references: { table: 'GroupClosings', column: 'id', onDelete: 'CASCADE' },
        notNull: true,
      },
      { name: 'section', type: 'TEXT', notNull: true, defaultValue: 'available' },
      { name: 'kind', type: 'TEXT', notNull: true, defaultValue: 'manual' },
      { name: 'label', type: 'TEXT', notNull: true },
      { name: 'operation', type: 'TEXT', notNull: true, defaultValue: 'add' },
      { name: 'direction', type: 'TEXT' },
      { name: 'amount_cents', type: 'INTEGER', kind: 'money', notNull: true, defaultValue: 0 },
      { name: 'reference_cents', type: 'INTEGER', kind: 'money' },
      { name: 'reason', type: 'TEXT' },
      {
        name: 'payment_method_id',
        type: 'INTEGER',
        references: { table: 'PaymentMethods', column: 'id', onDelete: 'SET NULL' },
      },
      {
        name: 'saving_id',
        type: 'INTEGER',
        references: { table: 'Savings', column: 'id', onDelete: 'SET NULL' },
      },
      {
        name: 'fixed_id',
        type: 'INTEGER',
        references: { table: 'Fixed', column: 'id', onDelete: 'SET NULL' },
      },
      {
        name: 'financing_id',
        type: 'INTEGER',
        references: { table: 'Financings', column: 'id', onDelete: 'SET NULL' },
      },
      {
        name: 'related_group_id',
        type: 'INTEGER',
        references: { table: 'Groups', column: 'id', onDelete: 'SET NULL' },
      },
      { name: 'notes', type: 'TEXT' },
      { name: 'sort_order', type: 'INTEGER', notNull: true, defaultValue: 0 },
      ...timestamps,
      softDelete,
    ],
    indexes: [
      {
        name: 'idx_group_closing_lines_closing',
        columns: ['closing_id', 'section', 'sort_order'],
        where: 'deleted_at IS NULL',
      },
      {
        name: 'idx_group_closing_lines_saving',
        columns: ['saving_id'],
        where: 'deleted_at IS NULL',
      },
      {
        name: 'idx_group_closing_lines_payment_method',
        columns: ['payment_method_id'],
        where: 'deleted_at IS NULL',
      },
      {
        name: 'idx_group_closing_lines_fixed',
        columns: ['fixed_id'],
        where: 'deleted_at IS NULL',
      },
      {
        name: 'idx_group_closing_lines_financing',
        columns: ['financing_id'],
        where: 'deleted_at IS NULL',
      },
      {
        name: 'idx_group_closing_lines_payment_unique',
        columns: ['closing_id', 'payment_method_id'],
        unique: true,
        where:
          "deleted_at IS NULL AND payment_method_id IS NOT NULL AND kind IN ('card', 'account')",
      },
      {
        name: 'idx_group_closing_lines_saving_unique',
        columns: ['closing_id', 'saving_id'],
        unique: true,
        where: 'deleted_at IS NULL AND saving_id IS NOT NULL',
      },
      {
        name: 'idx_group_closing_lines_fixed_unique',
        columns: ['closing_id', 'fixed_id'],
        unique: true,
        where: 'deleted_at IS NULL AND fixed_id IS NOT NULL',
      },
      {
        name: 'idx_group_closing_lines_financing_unique',
        columns: ['closing_id', 'financing_id'],
        unique: true,
        where: 'deleted_at IS NULL AND financing_id IS NOT NULL',
      },
    ],
  },
  ChartPreferences: {
    name: 'ChartPreferences',
    sqlName: 'chart_preferences',
    entity: 'ChartPreference',
    columns: [
      { name: 'id', type: 'INTEGER', primaryKey: true, autoIncrement: true },
      { name: 'chart_key', type: 'TEXT', notNull: true },
      { name: 'collapsed', type: 'INTEGER', kind: 'boolean', notNull: true, defaultValue: 0 },
      { name: 'mode', type: 'TEXT', defaultValue: null },
      { name: 'hidden_series', type: 'TEXT', defaultValue: null },
      { name: 'data_limit', type: 'INTEGER', defaultValue: null },
      { name: 'limit_from_end', type: 'INTEGER', kind: 'boolean', notNull: true, defaultValue: 1 },
      { name: 'zoom', type: 'REAL', defaultValue: null },
      ...timestamps,
      softDelete,
    ],
    indexes: [
      {
        name: 'idx_chart_preferences_key',
        columns: ['chart_key'],
        unique: true,
        where: 'deleted_at IS NULL',
      },
    ],
  },
  ShoppingLists: {
    name: 'ShoppingLists',
    sqlName: 'shopping_lists',
    entity: 'ShoppingList',
    columns: [
      { name: 'id', type: 'INTEGER', primaryKey: true, autoIncrement: true },
      { name: 'list_name', type: 'TEXT', notNull: true },
      { name: 'status', type: 'TEXT', notNull: true, defaultValue: 'open' },
      { name: 'closed_at', type: 'INTEGER', kind: 'timestamp' },
      { name: 'purchase_date', type: 'INTEGER', kind: 'timestamp' },
      {
        name: 'record_id',
        type: 'INTEGER',
        references: { table: 'Records', column: 'id', onDelete: 'SET NULL' },
      },
      { name: 'record_total_cents', type: 'INTEGER', kind: 'money' },
      ...timestamps,
      softDelete,
    ],
    indexes: [
      {
        name: 'idx_shopping_lists_status',
        columns: ['status'],
        where: 'deleted_at IS NULL',
      },
      {
        name: 'idx_shopping_lists_record',
        columns: ['record_id'],
        unique: true,
        where: 'deleted_at IS NULL AND record_id IS NOT NULL',
      },
    ],
  },
  ShoppingListItems: {
    name: 'ShoppingListItems',
    sqlName: 'shopping_list_items',
    entity: 'ShoppingListItem',
    columns: [
      { name: 'id', type: 'INTEGER', primaryKey: true, autoIncrement: true },
      {
        name: 'shopping_list_id',
        type: 'INTEGER',
        references: { table: 'ShoppingLists', column: 'id', onDelete: 'CASCADE' },
        notNull: true,
      },
      { name: 'item_name', type: 'TEXT', notNull: true },
      { name: 'price_cents', type: 'INTEGER', kind: 'money' },
      { name: 'quantity', type: 'REAL' },
      { name: 'unit', type: 'TEXT' },
      { name: 'is_checked', type: 'INTEGER', kind: 'boolean', notNull: true, defaultValue: 0 },
      { name: 'sort_order', type: 'INTEGER', notNull: true, defaultValue: 0 },
      ...timestamps,
      softDelete,
    ],
    indexes: [
      {
        name: 'idx_shopping_list_items_list',
        columns: ['shopping_list_id', 'sort_order'],
        where: 'deleted_at IS NULL',
      },
    ],
  },
  Bags: {
    name: 'Bags',
    sqlName: 'bags',
    entity: 'Bag',
    columns: [
      { name: 'id', type: 'INTEGER', primaryKey: true, autoIncrement: true },
      { name: 'bag_name', type: 'TEXT', notNull: true },
      ...timestamps,
      softDelete,
    ],
    indexes: [
      { name: 'idx_bags_active', columns: ['bag_name'], where: 'deleted_at IS NULL' },
    ],
  },
  BagItems: {
    name: 'BagItems',
    sqlName: 'bag_items',
    entity: 'BagItem',
    columns: [
      { name: 'id', type: 'INTEGER', primaryKey: true, autoIncrement: true },
      {
        name: 'bag_id',
        type: 'INTEGER',
        references: { table: 'Bags', column: 'id', onDelete: 'CASCADE' },
        notNull: true,
      },
      { name: 'item_name', type: 'TEXT', notNull: true },
      { name: 'description', type: 'TEXT' },
      { name: 'amount_cents', type: 'INTEGER', kind: 'money', notNull: true },
      { name: 'direction', type: 'TEXT', notNull: true, defaultValue: 'add' },
      { name: 'source_kind', type: 'TEXT', notNull: true, defaultValue: 'manual' },
      { name: 'source_id', type: 'INTEGER' },
      { name: 'source_name', type: 'TEXT' },
      { name: 'source_date', type: 'INTEGER', kind: 'timestamp' },
      ...timestamps,
      softDelete,
    ],
    indexes: [
      {
        name: 'idx_bag_items_bag',
        columns: ['bag_id', 'id'],
        where: 'deleted_at IS NULL',
      },
    ],
  },
  Migrations: {
    name: 'Migrations',
    sqlName: 'migrations',
    entity: 'Migration',
    columns: [
      { name: 'id', type: 'INTEGER', primaryKey: true, autoIncrement: true },
      { name: 'migration_name', type: 'TEXT', notNull: true, unique: true },
      { name: 'applied_at', type: 'INTEGER', kind: 'timestamp', notNull: true },
    ],
  },
  Vehicles: {
    name: 'Vehicles',
    sqlName: 'vehicles',
    entity: 'Vehicle',
    columns: [
      { name: 'id', type: 'INTEGER', primaryKey: true, autoIncrement: true },
      { name: 'name', type: 'TEXT', notNull: true },
      { name: 'make', type: 'TEXT' },
      { name: 'model', type: 'TEXT' },
      { name: 'year', type: 'INTEGER' },
      { name: 'plate', type: 'TEXT' },
      { name: 'color', type: 'TEXT' },
      { name: 'vehicle_type', type: 'TEXT', notNull: true, defaultValue: 'sedan' },
      { name: 'fuel_type', type: 'TEXT', notNull: true, defaultValue: 'gasoline' },
      { name: 'distance_unit', type: 'TEXT', notNull: true, defaultValue: 'mi' },
      { name: 'volume_unit', type: 'TEXT', notNull: true, defaultValue: 'gal' },
      { name: 'consumption_format', type: 'TEXT', notNull: true, defaultValue: 'mi_gal' },
      { name: 'tank_capacity', type: 'REAL' },
      { name: 'tank_capacity_unit', type: 'TEXT' },
      { name: 'is_default', type: 'INTEGER', kind: 'boolean', notNull: true, defaultValue: 0 },
      { name: 'notes', type: 'TEXT' },
      ...timestamps,
      softDelete,
    ],
    indexes: [
      {
        name: 'idx_vehicles_default',
        columns: ['is_default'],
        unique: true,
        where: 'is_default = 1 AND deleted_at IS NULL',
      },
    ],
  },
  VehicleFuelEntries: {
    name: 'VehicleFuelEntries',
    sqlName: 'vehicle_fuel_entries',
    entity: 'VehicleFuelEntry',
    columns: [
      { name: 'id', type: 'INTEGER', primaryKey: true, autoIncrement: true },
      {
        name: 'vehicle_id',
        type: 'INTEGER',
        references: { table: 'Vehicles', column: 'id', onDelete: 'CASCADE' },
        notNull: true,
      },
      { name: 'date', type: 'INTEGER', kind: 'timestamp', notNull: true },
      { name: 'odometer', type: 'REAL' },
      { name: 'odometer_source', type: 'TEXT' },
      { name: 'distance_unit', type: 'TEXT', notNull: true, defaultValue: 'mi' },
      { name: 'distance_traveled', type: 'REAL' },
      { name: 'distance_source', type: 'TEXT' },
      { name: 'volume', type: 'REAL' },
      { name: 'volume_unit', type: 'TEXT', notNull: true, defaultValue: 'gal' },
      { name: 'price_per_unit', type: 'INTEGER', kind: 'money' },
      { name: 'total_cost', type: 'INTEGER', kind: 'money' },
      { name: 'is_full_tank', type: 'INTEGER', kind: 'boolean', notNull: true, defaultValue: 1 },
      { name: 'is_baseline', type: 'INTEGER', kind: 'boolean', notNull: true, defaultValue: 0 },
      { name: 'station', type: 'TEXT' },
      { name: 'notes', type: 'TEXT' },
      ...timestamps,
      softDelete,
    ],
    indexes: [
      { name: 'idx_vehicle_fuel_vehicle_date', columns: ['vehicle_id', 'date'], where: 'deleted_at IS NULL' },
      { name: 'idx_vehicle_fuel_vehicle_odometer', columns: ['vehicle_id', 'odometer'], where: 'deleted_at IS NULL' },
    ],
  },
  VehicleMaintenance: {
    name: 'VehicleMaintenance',
    sqlName: 'vehicle_maintenance',
    entity: 'VehicleMaintenanceEntry',
    columns: [
      { name: 'id', type: 'INTEGER', primaryKey: true, autoIncrement: true },
      {
        name: 'vehicle_id',
        type: 'INTEGER',
        references: { table: 'Vehicles', column: 'id', onDelete: 'CASCADE' },
        notNull: true,
      },
      { name: 'date', type: 'INTEGER', kind: 'timestamp', notNull: true },
      { name: 'odometer', type: 'REAL' },
      { name: 'distance_unit', type: 'TEXT', notNull: true, defaultValue: 'mi' },
      { name: 'service_type', type: 'TEXT', notNull: true },
      { name: 'title', type: 'TEXT', notNull: true },
      { name: 'cost', type: 'INTEGER', kind: 'money', notNull: true, defaultValue: 0 },
      { name: 'vendor', type: 'TEXT' },
      { name: 'notes', type: 'TEXT' },
      ...timestamps,
      softDelete,
    ],
    indexes: [
      { name: 'idx_vehicle_maintenance_vehicle_date', columns: ['vehicle_id', 'date'], where: 'deleted_at IS NULL' },
      { name: 'idx_vehicle_maintenance_vehicle_type', columns: ['vehicle_id', 'service_type'], where: 'deleted_at IS NULL' },
    ],
  },
  VehicleMaintenanceItems: {
    name: 'VehicleMaintenanceItems',
    sqlName: 'vehicle_maintenance_items',
    entity: 'VehicleMaintenanceItem',
    columns: [
      { name: 'id', type: 'INTEGER', primaryKey: true, autoIncrement: true },
      {
        name: 'maintenance_id',
        type: 'INTEGER',
        references: { table: 'VehicleMaintenance', column: 'id', onDelete: 'CASCADE' },
        notNull: true,
      },
      { name: 'name', type: 'TEXT', notNull: true },
      { name: 'notes', type: 'TEXT' },
      { name: 'quantity', type: 'REAL' },
      { name: 'unit', type: 'TEXT' },
      { name: 'cost', type: 'INTEGER', kind: 'money' },
      ...timestamps,
      softDelete,
    ],
    indexes: [
      { name: 'idx_vehicle_maintenance_items_maintenance', columns: ['maintenance_id'], where: 'deleted_at IS NULL' },
    ],
  },
  VehicleReminders: {
    name: 'VehicleReminders',
    sqlName: 'vehicle_reminders',
    entity: 'VehicleReminder',
    columns: [
      { name: 'id', type: 'INTEGER', primaryKey: true, autoIncrement: true },
      {
        name: 'vehicle_id',
        type: 'INTEGER',
        references: { table: 'Vehicles', column: 'id', onDelete: 'CASCADE' },
        notNull: true,
      },
      { name: 'service_type', type: 'TEXT', notNull: true },
      { name: 'title', type: 'TEXT', notNull: true },
      { name: 'interval_distance', type: 'REAL' },
      { name: 'interval_distance_unit', type: 'TEXT' },
      { name: 'interval_months', type: 'INTEGER' },
      { name: 'last_service_date', type: 'INTEGER', kind: 'timestamp' },
      { name: 'last_service_odometer', type: 'REAL' },
      { name: 'odometer_unit', type: 'TEXT' },
      { name: 'next_due_date', type: 'INTEGER', kind: 'timestamp' },
      { name: 'next_due_odometer', type: 'REAL' },
      { name: 'is_active', type: 'INTEGER', kind: 'boolean', notNull: true, defaultValue: 1 },
      { name: 'notes', type: 'TEXT' },
      ...timestamps,
      softDelete,
    ],
    indexes: [
      { name: 'idx_vehicle_reminders_vehicle_active', columns: ['vehicle_id', 'is_active'], where: 'deleted_at IS NULL' },
    ],
  },
  VehicleSettings: {
    name: 'VehicleSettings',
    sqlName: 'vehicle_settings',
    entity: 'VehicleSetting',
    columns: [
      { name: 'id', type: 'INTEGER', primaryKey: true, autoIncrement: true },
      { name: 'setting_key', type: 'TEXT', notNull: true, unique: true },
      {
        name: 'category_id',
        type: 'INTEGER',
        references: { table: 'Categories', column: 'id', onDelete: 'SET NULL' },
      },
      {
        name: 'payment_method_id',
        type: 'INTEGER',
        references: { table: 'PaymentMethods', column: 'id', onDelete: 'SET NULL' },
      },
      {
        name: 'record_type_id',
        type: 'INTEGER',
        references: { table: 'RecordTypes', column: 'id', onDelete: 'SET NULL' },
      },
      ...timestamps,
    ],
  },
  VehicleExpenseLinks: {
    name: 'VehicleExpenseLinks',
    sqlName: 'vehicle_expense_links',
    entity: 'VehicleExpenseLink',
    columns: [
      { name: 'id', type: 'INTEGER', primaryKey: true, autoIncrement: true },
      {
        name: 'record_id',
        type: 'INTEGER',
        references: { table: 'Records', column: 'id', onDelete: 'CASCADE' },
        notNull: true,
      },
      {
        name: 'fuel_entry_id',
        type: 'INTEGER',
        references: { table: 'VehicleFuelEntries', column: 'id', onDelete: 'CASCADE' },
      },
      {
        name: 'maintenance_id',
        type: 'INTEGER',
        references: { table: 'VehicleMaintenance', column: 'id', onDelete: 'CASCADE' },
      },
      ...timestamps,
    ],
    indexes: [
      { name: 'idx_vehicle_expense_links_record', columns: ['record_id'], unique: true },
      {
        name: 'idx_vehicle_expense_links_fuel',
        columns: ['fuel_entry_id'],
        unique: true,
        where: 'fuel_entry_id IS NOT NULL',
      },
      {
        name: 'idx_vehicle_expense_links_maintenance',
        columns: ['maintenance_id'],
        unique: true,
        where: 'maintenance_id IS NOT NULL',
      },
    ],
  },
  Reminders: {
    name: 'Reminders',
    sqlName: 'reminders',
    entity: 'Reminder',
    columns: [
      { name: 'id', type: 'INTEGER', primaryKey: true, autoIncrement: true },
      { name: 'title', type: 'TEXT', notNull: true },
      { name: 'notes', type: 'TEXT' },
      { name: 'due_at', type: 'INTEGER', kind: 'timestamp', notNull: true },
      { name: 'completed_at', type: 'INTEGER', kind: 'timestamp' },
      ...timestamps,
      softDelete,
    ],
    indexes: [
      {
        name: 'idx_reminders_due',
        columns: ['due_at'],
        where: 'deleted_at IS NULL AND completed_at IS NULL',
      },
    ],
  },
};

export const TABLE_NAMES = Object.keys(APP_SCHEMA) as TableName[];

export const getTable = (name: TableName): TableDefinition => APP_SCHEMA[name];

export const getTableBySqlName = (sqlName: string): TableDefinition | undefined =>
  TABLE_NAMES.map((name) => APP_SCHEMA[name]).find((table) => table.sqlName === sqlName);

export type { TableDefinition, TableSchema };
