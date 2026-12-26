import { formatDate } from '@/src/utils/date';

import type {
  CalendarWidgetData,
  GasWidgetData,
  HeatmapWidgetData,
  RemindersWidgetData,
  ShoppingWidgetData,
  SummaryWidgetData,
  WidgetLabels,
  WidgetPalette,
  WidgetSnapshot,
  WidgetSnapshotInput,
} from '@/src/widgets/types';
import { WIDGET_LINKS } from '@/src/widgets/types';

const timeLabel = (value: number, language: string) =>
  new Date(value).toLocaleTimeString(language, {
    hour: '2-digit',
    minute: '2-digit',
  });

const shortDate = (value: number, language: string) =>
  formatDate(value, language, { day: 'numeric', month: 'short' });

const palette = (colors: WidgetPalette): WidgetPalette => ({ ...colors });

export const buildWidgetSnapshot = (
  input: WidgetSnapshotInput,
  labels: WidgetLabels
): WidgetSnapshot => {
  const updated = timeLabel(input.now, input.language);
  const hide = input.hideAmounts;
  const groupName = input.groupName;
  const money = (cents: number, hidden: boolean) => {
    if (hidden) return '••••';
    const [whole, decimals] = (cents / 100).toFixed(2).split('.');
    const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return `$${grouped}.${decimals}`;
  };

  const metricValue = (metric: keyof typeof input.summaryMetrics) =>
    money(input.summaryMetrics[metric] ?? 0, hide);

  const summary: SummaryWidgetData = {
    state: !input.summariesEnabled
      ? 'module_off'
      : !groupName
        ? 'no_group'
        : 'ready',
    groupName,
    primaryLabel: labels.metrics[input.primaryMetric],
    primaryValue: metricValue(input.primaryMetric),
    primaryIncome: money(
      input.summaryBreakdown[input.primaryMetric].incomeCents,
      hide
    ),
    primaryExpense: money(
      input.summaryBreakdown[input.primaryMetric].expenseCents,
      hide
    ),
    secondaryLabel: labels.metrics[input.secondaryMetric],
    secondaryValue: metricValue(input.secondaryMetric),
    secondaryIncome: money(
      input.summaryBreakdown[input.secondaryMetric].incomeCents,
      hide
    ),
    secondaryExpense: money(
      input.summaryBreakdown[input.secondaryMetric].expenseCents,
      hide
    ),
    limitConsumption: input.budgetLimits
      ? money(input.budgetLimits.consumptionCents, hide)
      : null,
    limitCash:
      input.budgetLimits?.cashCents != null
        ? money(input.budgetLimits.cashCents, hide)
        : null,
    newRecordLabel: labels.newRecord,
    updated,
    links: {
      home: WIDGET_LINKS.home,
      summary: WIDGET_LINKS.summary,
      newRecord:
        input.summaryQuickAdd === 'capture'
          ? WIDGET_LINKS.newRecordCapture
          : WIDGET_LINKS.newRecord,
      settings: WIDGET_LINKS.settings,
      refresh: WIDGET_LINKS.refresh,
    },
  };

  const shopping: ShoppingWidgetData = {
    state: !input.shoppingEnabled
      ? 'module_off'
      : !input.shopping
        ? 'no_shopping'
        : 'ready',
    name: input.shopping?.name ?? null,
    status: input.shopping?.status ?? null,
    statusLabel: input.shopping
      ? input.shopping.status === 'open'
        ? labels.shoppingOpen
        : labels.shoppingClosed
      : null,
    total: input.shopping ? money(input.shopping.totalCents, hide) : null,
    itemCount: input.shopping?.itemCount ?? 0,
    checkedCount: input.shopping?.checkedCount ?? 0,
    date: input.shopping?.date
      ? shortDate(input.shopping.date, input.language)
      : null,
    updated,
    links: {
      shopping: WIDGET_LINKS.shopping,
      new: WIDGET_LINKS.shoppingNew,
      refresh: WIDGET_LINKS.refresh,
      home: WIDGET_LINKS.home,
      settings: WIDGET_LINKS.settings,
    },
  };

  const gas: GasWidgetData = {
    state: !input.vehicleEnabled
      ? 'module_off'
      : !groupName
        ? 'no_group'
        : !input.vehicle
          ? 'no_vehicle'
          : 'ready',
    vehicleName: input.vehicle?.name ?? null,
    consumption:
      input.vehicle?.consumption != null
        ? input.vehicle.consumption.toFixed(1)
        : null,
    consumptionUnit: input.vehicle?.consumptionUnit ?? null,
    distance:
      input.vehicle?.distance != null
        ? `${input.vehicle.distance.toFixed(1)} ${input.vehicle.distanceUnit}`
        : null,
    volume:
      input.vehicle?.volume != null
        ? `${input.vehicle.volume.toFixed(1)} ${input.vehicle.volumeUnit}`
        : null,
    volumeUnit: input.vehicle?.volumeUnit ?? null,
    total: input.vehicle ? money(input.vehicle.totalCostCents, hide) : null,
    averagePrice:
      input.vehicle?.averagePriceCents != null
        ? `${money(input.vehicle.averagePriceCents, hide)}/${input.vehicle.volumeUnit}`
        : null,
    updated,
    links: {
      fuel: WIDGET_LINKS.fuel,
      register: WIDGET_LINKS.quickFuel,
      refresh: WIDGET_LINKS.refresh,
      home: WIDGET_LINKS.home,
      settings: WIDGET_LINKS.settings,
    },
  };

  const reminders: RemindersWidgetData = {
    state: !input.remindersEnabled
      ? 'module_off'
      : input.reminders.length === 0
        ? 'empty'
        : 'ready',
    items: input.reminders.slice(0, 3).map((item) => ({
      date: shortDate(item.date, input.language),
      title: item.title,
      source: item.source,
    })),
    notificationsEnabled: input.notificationsEnabled,
    footer: input.notificationsEnabled
      ? null
      : labels.remindersOff,
    updated,
    links: {
      reminders: WIDGET_LINKS.reminders,
      home: WIDGET_LINKS.home,
      refresh: WIDGET_LINKS.refresh,
      settings: WIDGET_LINKS.settings,
    },
  };


  const heatmapMax = Math.max(
    1,
    ...input.heatmapRows.map((row) => Math.abs(row.cents))
  );
  const heatmap: HeatmapWidgetData = {
    state: !input.chartsEnabled
      ? 'module_off'
      : !groupName
        ? 'no_group'
        : input.heatmapRows.length === 0
          ? 'empty'
          : 'ready',
    groupName,
    rows: input.heatmapRows.slice(0, 5).map((row) => ({
      label: row.label,
      value: money(row.cents, hide),
      color: row.color,
      ratio: Math.max(0, Math.min(1, Math.abs(row.cents) / heatmapMax)),
    })),
    updated,
    links: {
      evolution: WIDGET_LINKS.evolution,
      home: WIDGET_LINKS.home,
      refresh: WIDGET_LINKS.refresh,
      settings: WIDGET_LINKS.settings,
    },
  };

  const calendarMax = Math.max(
    1,
    ...(input.calendar?.days ?? []).map((day) => day.totalCents)
  );
  const weekdays =
    input.language === 'es'
      ? ['L', 'M', 'M', 'J', 'V', 'S', 'D']
      : ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
  const calendar: CalendarWidgetData = {
    state: !input.chartsEnabled
      ? 'module_off'
      : !groupName
        ? 'no_group'
        : !input.calendar
          ? 'empty'
          : 'ready',
    groupName,
    monthLabel: input.calendar?.monthLabel ?? '',
    weekdays,
    startWeekday: input.calendar?.startWeekday ?? 0,
    days: (input.calendar?.days ?? []).map((day) => ({
      day: day.day,
      color: day.color,
      hasRecords: day.totalCents > 0,
      ratio: Math.max(0, Math.min(1, day.totalCents / calendarMax)),
    })),
    updated,
    links: {
      evolution: WIDGET_LINKS.evolution,
      home: WIDGET_LINKS.home,
      refresh: WIDGET_LINKS.refresh,
      settings: WIDGET_LINKS.settings,
    },
  };

  return {
    version: 1,
    generatedAt: input.now,
    locale: input.language,
    hideAmounts: hide,
    textScale: input.textScale,
    theme: {
      light: palette(input.palette),
      dark: palette(input.palette),
    },
    text: input.text,
    widgets: {
      summary,
      shopping,
      gas,
      reminders,
      heatmap,
      calendar,
    },
  };
};
