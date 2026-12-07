export type WidgetState =
  | 'ready'
  | 'no_group'
  | 'module_off'
  | 'no_vehicle'
  | 'no_shopping'
  | 'error';

export type WidgetPalette = {
  background: string;
  surface: string;
  surfaceMuted: string;
  text: string;
  textMuted: string;
  border: string;
  primary: string;
  onPrimary: string;
  success: string;
  danger: string;
  chipBg: string;
  chipText: string;
};

export type WidgetLinks = Record<string, string>;

export type WidgetSummaryMetric =
  | 'consumption'
  | 'cash'
  | 'total'
  | 'shared'
  | 'paid'
  | 'expenses'
  | 'income';

export type WidgetTextScale = 'auto' | 'normal' | 'large';

export type SummaryWidgetData = {
  state: WidgetState;
  groupName: string | null;
  primaryLabel: string;
  primaryValue: string;
  primaryIncome: string;
  primaryExpense: string;
  secondaryLabel: string;
  secondaryValue: string;
  secondaryIncome: string;
  secondaryExpense: string;
  limitConsumption: string | null;
  limitCash: string | null;
  newRecordLabel: string;
  updated: string;
  links: WidgetLinks;
};

export type ShoppingWidgetFilter = 'all' | 'open' | 'closed';

export type ShoppingWidgetData = {
  state: WidgetState;
  name: string | null;
  status: 'open' | 'closed' | null;
  statusLabel: string | null;
  total: string | null;
  itemCount: number;
  checkedCount: number;
  date: string | null;
  updated: string;
  links: WidgetLinks;
};

export type GasWidgetData = {
  state: WidgetState;
  vehicleName: string | null;
  consumption: string | null;
  consumptionUnit: string | null;
  distance: string | null;
  volume: string | null;
  volumeUnit: string | null;
  total: string | null;
  averagePrice: string | null;
  updated: string;
  links: WidgetLinks;
};

export type WidgetSnapshot = {
  version: 1;
  generatedAt: number;
  locale: string;
  hideAmounts: boolean;
  textScale: WidgetTextScale;
  theme: {
    light: WidgetPalette;
    dark: WidgetPalette;
  };
  widgets: {
    summary: SummaryWidgetData;
    shopping: ShoppingWidgetData;
    gas: GasWidgetData;
  };
};

export type WidgetLabels = {
  newRecord: string;
  shoppingOpen: string;
  shoppingClosed: string;
  metrics: Record<WidgetSummaryMetric, string>;
};

export type WidgetSnapshotInput = {
  now: number;
  language: string;
  hideAmounts: boolean;
  textScale: WidgetTextScale;
  palette: WidgetPalette;
  groupName: string | null;
  summaryMetrics: Record<WidgetSummaryMetric, number>;
  summaryBreakdown: Record<
    WidgetSummaryMetric,
    { incomeCents: number; expenseCents: number }
  >;
  primaryMetric: WidgetSummaryMetric;
  secondaryMetric: WidgetSummaryMetric;
  summariesEnabled: boolean;
  budgetLimits: {
    consumptionCents: number;
    cashCents: number | null;
  } | null;
  shoppingEnabled: boolean;
  shopping: {
    name: string;
    status: 'open' | 'closed';
    totalCents: number;
    itemCount: number;
    checkedCount: number;
    date: number | null;
  } | null;
  vehicleEnabled: boolean;
  vehicle: {
    name: string;
    consumption: number | null;
    consumptionUnit: string | null;
    distance: number | null;
    distanceUnit: string;
    volume: number | null;
    volumeUnit: string;
    totalCostCents: number;
    averagePriceCents: number | null;
  } | null;
};

export const WIDGET_LINKS = {
  home: 'pockettool:///',
  summary: 'pockettool:///',
  newRecord: 'pockettool:///quick-record',
  shopping: 'pockettool:///shopping',
  shoppingNew: 'pockettool:///shopping?new=1',
  fuel: 'pockettool:///fuel',
  settings: 'pockettool:///widgets',
  quickFuel: 'pockettool:///fuel?new=1',
} as const;
