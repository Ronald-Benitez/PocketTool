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

export type WidgetTextBundle = {
  updated: string;
  newRecord: string;
  newPurchase: string;
  registerFuel: string;
  income: string;
  expense: string;
  budgetAvailable: string;
  noBudget: string;
  limitConsumption: string;
  limitCash: string;
  titles: {
    summary: string;
    shopping: string;
    gas: string;
    reminders: string;
    heatmap: string;
    calendar: string;
  };
  states: {
    noGroupTitle: string;
    noGroupBody: string;
    moduleOffTitle: string;
    moduleOffBody: string;
    noShoppingTitle: string;
    noShoppingBody: string;
    noVehicleTitle: string;
    noVehicleBody: string;
    noRemindersTitle: string;
    noRemindersBody: string;
    emptyTitle: string;
    emptyBody: string;
    stale: string;
  };
  gas: {
    consumption: string;
    distance: string;
    gallons: string;
    liters: string;
    groupTotal: string;
    averagePrice: string;
  };
  shopping: {
    itemsOne: string;
    itemsOther: string;
  };
  refresh: string;
};

export type ReminderWidgetState =
  | 'ready'
  | 'module_off'
  | 'empty'
  | 'stale';

export type ReminderWidgetItem = {
  date: string;
  title: string;
  source:
    | 'fixed'
    | 'financing'
    | 'cardCut'
    | 'cardPayment'
    | 'vehicle'
    | 'manual';
};

export type RemindersWidgetData = {
  state: ReminderWidgetState;
  items: ReminderWidgetItem[];
  notificationsEnabled: boolean;
  footer: string | null;
  updated: string;
  links: WidgetLinks;
};

export type HeatmapWidgetRow = {
  label: string;
  value: string;
  color: string;
  ratio: number;
};

export type HeatmapWidgetData = {
  state: 'ready' | 'module_off' | 'no_group' | 'empty';
  groupName: string | null;
  rows: HeatmapWidgetRow[];
  updated: string;
  links: WidgetLinks;
};

export type CalendarWidgetDay = {
  day: number;
  ratio: number;
  color: string;
  hasRecords: boolean;
};

export type CalendarWidgetData = {
  state: 'ready' | 'module_off' | 'no_group' | 'empty';
  groupName: string | null;
  monthLabel: string;
  weekdays: string[];
  startWeekday: number;
  days: CalendarWidgetDay[];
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
  text: WidgetTextBundle;
  widgets: {
    summary: SummaryWidgetData;
    shopping: ShoppingWidgetData;
    gas: GasWidgetData;
    reminders: RemindersWidgetData;
    heatmap: HeatmapWidgetData;
    calendar: CalendarWidgetData;
  };
};

export type WidgetLabels = {
  newRecord: string;
  shoppingOpen: string;
  shoppingClosed: string;
  remindersOff: string;
  metrics: Record<WidgetSummaryMetric, string>;
};

export type WidgetSummaryQuickAdd = 'form' | 'capture';

export type WidgetSnapshotInput = {
  now: number;
  language: string;
  hideAmounts: boolean;
  textScale: WidgetTextScale;
  palette: WidgetPalette;
  text: WidgetTextBundle;
  groupName: string | null;
  summaryMetrics: Record<WidgetSummaryMetric, number>;
  summaryBreakdown: Record<
    WidgetSummaryMetric,
    { incomeCents: number; expenseCents: number }
  >;
  primaryMetric: WidgetSummaryMetric;
  secondaryMetric: WidgetSummaryMetric;
  summaryQuickAdd: WidgetSummaryQuickAdd;
  summariesEnabled: boolean;  budgetLimits: {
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
  chartsEnabled: boolean;
  heatmapRows: { label: string; cents: number; color: string }[];
  calendar: {
    monthLabel: string;
    startWeekday: number;
    days: { day: number; totalCents: number; color: string }[];
  } | null;
  remindersEnabled: boolean;
  notificationsEnabled: boolean;
  reminders: {
    date: number;
    title: string;
    source: ReminderWidgetItem['source'];
  }[];
};

export const WIDGET_LINKS = {
  home: 'pockettool:///',
  summary: 'pockettool:///',
  newRecord: 'pockettool:///quick-record',
  newRecordCapture: 'pockettool:///quick-record?capture=1',
  shopping: 'pockettool:///shopping',
  shoppingNew: 'pockettool:///shopping?new=1',
  fuel: 'pockettool:///fuel',
  settings: 'pockettool:///widgets',
  quickFuel: 'pockettool:///fuel?new=1',
  reminders: 'pockettool:///reminders',
  evolution: 'pockettool:///EvolutionScreen',
  refresh: 'pockettool:///widgets?refresh=1',
} as const;
