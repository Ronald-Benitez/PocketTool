import type { TableName } from '@/src/db/schema/tables';
import type { FeatureId } from '@/src/features/types';

/** Stable identifiers of the 13 exchangeable blocks. */
export type AiBlockId =
  | 'catalogs'
  | 'groups'
  | 'people'
  | 'budgets'
  | 'shopping'
  | 'fixeds'
  | 'financings'
  | 'savings'
  | 'vehicle'
  | 'bags'
  | 'records'
  | 'shared'
  | 'closings';

export type AiKind = 'data' | 'template' | 'agent';

export type AiLocale = 'en' | 'es';

export type AiErrorCode =
  | 'AI_FORMAT_INVALID'
  | 'AI_VERSION_UNSUPPORTED'
  | 'AI_BLOCK_UNKNOWN'
  | 'AI_REF_MISSING'
  | 'AI_REF_DUPLICATE'
  | 'AI_LINK_SKIPPED'
  | 'AI_FORMAT_NORMALIZED'
  | 'AI_REQUIRED'
  | 'AI_AMOUNT_INVALID'
  | 'AI_DATE_INVALID'
  | 'AI_LIMIT_EXCEEDED'
  | 'AI_DUPLICATE_WARNING'
  | 'AI_IMPORT_FAILED';

export type AiIssueSeverity = 'error' | 'warning';

export type AiIssue = {
  code: AiErrorCode;
  message: string;
  path?: string;
  block?: AiBlockId;
  severity?: AiIssueSeverity;
};

export type AiContextGroup = {
  ref: string;
  name: string;
  year: number;
  /** 1-based month, matching the exchange contract. */
  month: number;
  periodStart: string;
  periodEnd: string;
};

export type AiContextRecordType = {
  name: string;
  effect: string;
};

export type AiContextPaymentMethod = {
  name: string;
  type: string | null;
};

export type AiContextPerson = {
  ref: string;
  name: string;
  active: boolean;
};

export type AiContextFixed = {
  ref: string;
  name: string;
  amount: string;
  recordType: string | null;
  category: string | null;
  paymentMethod: string | null;
  day: number;
};

export type AiContextEntity = {
  ref: string;
  name: string;
};

export type AiContextSaving = AiContextEntity & {
  status?: string | null;
};

export type AiContextShoppingList = AiContextEntity & {
  status?: string | null;
};

export type AiContextFinancing = AiContextEntity & {
  kind?: string | null;
  lender?: string | null;
  status?: string | null;
};

export type AiContextVehicle = AiContextEntity & {
  plate?: string | null;
};

export type AiContextCatalogs = {
  recordTypes: AiContextRecordType[];
  categories: string[];
  paymentMethods: AiContextPaymentMethod[];
  paymentTypes: string[];
};

export type AiContext = {
  groups: AiContextGroup[];
  catalogs: AiContextCatalogs;
  people: AiContextPerson[];
  fixeds: AiContextFixed[];
  /** Named entities that make cross-block relationships easier for the AI. */
  savings?: AiContextSaving[];
  shoppingLists?: AiContextShoppingList[];
  financings?: AiContextFinancing[];
  vehicles?: AiContextVehicle[];
  bags?: AiContextEntity[];
};

export type AiDataRow = Record<string, unknown>;
export type AiData = Record<string, AiDataRow[]>;

export type AiScope = {
  /** Group refs such as `Groups:12`. Empty means every group. */
  groups: string[];
  includeNotes: boolean;
};

export type AiEnvelope = {
  format: string;
  formatVersion: number;
  kind: AiKind;
  createdAt: string;
  appVersion: string;
  schemaVersion: number;
  locale: AiLocale;
  currency: string;
  promptToken: string;
  blocks: AiBlockId[];
  scope: AiScope;
  context: AiContext;
  data: AiData;
  template?: AiData;
};

export type AiExportOptions = {
  blocks?: AiBlockId[];
  groups?: string[];
  /** Optional entity refs; empty means every entity of that type. */
  savings?: string[];
  people?: string[];
  shoppingLists?: string[];
  fixeds?: string[];
  financings?: string[];
  vehicles?: string[];
  bags?: string[];
  includeNotes?: boolean;
  includeContext?: boolean;
  kind?: AiKind;
};

export type AiBlockCategory = 'essential' | 'planning' | 'movements' | 'tools';

export type AiBlockTable = {
  table: TableName;
  /** Collection key used inside `data` (for example `budgetPlans`). */
  collection: string;
};

export type AiBlockDefinition = {
  id: AiBlockId;
  /** `null` means a core block that is always available. */
  feature: FeatureId | null;
  category: AiBlockCategory;
  tables: AiBlockTable[];
  dependsOn: AiBlockId[];
  exports: boolean;
  imports: boolean;
};

export type AiTaskId =
  | 'budget'
  | 'budgetFromActuals'
  | 'shoppingFromInvoice'
  | 'recordsFromInvoice'
  | 'savingsPlan'
  | 'commitmentDecision'
  | 'debtPlan'
  | 'vehicleDecision'
  | 'vehicleFromInvoice'
  | 'catalogs'
  | 'closingReview'
  | 'peopleReconcile';

export type AiExportStats = Record<AiBlockId, number>;
