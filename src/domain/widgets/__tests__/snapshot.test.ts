import { buildWidgetSnapshot } from '../snapshot';
import type { WidgetLabels, WidgetPalette, WidgetSnapshotInput } from '@/src/widgets/types';
import { WIDGET_LINKS } from '@/src/widgets/types';

const palette: WidgetPalette = {
  background: '#FFFFFF',
  surface: '#FFFFFF',
  surfaceMuted: '#F9F9F9',
  text: '#1F2933',
  textMuted: '#6B7280',
  border: '#E5E7EB',
  primary: '#45ADBF',
  onPrimary: '#0F172A',
  success: '#2BC281',
  danger: '#D22626',
  chipBg: '#EFF5F5',
  chipText: '#1F2933',
};

const labels: WidgetLabels = {
  newRecord: 'Nuevo',
  shoppingOpen: 'Abierta',
  shoppingClosed: 'Cerrada',
  remindersOff: 'Notificaciones apagadas',
  metrics: {
    consumption: 'Balance de consumo',
    cash: 'Balance de caja',
    total: 'Total',
    shared: 'Compartido',
    paid: 'Propio bruto',
    expenses: 'Gastos del mes',
    income: 'Ingresos',
  },
};

const base = (overrides: Partial<WidgetSnapshotInput> = {}): WidgetSnapshotInput => ({
  now: new Date('2026-12-06T14:32:00').getTime(),
  language: 'es',
  hideAmounts: false,
  textScale: 'auto',
  palette,
  text: {
    updated: 'Actualizado',
    newRecord: 'Nuevo',
    newPurchase: 'Nueva compra',
    registerFuel: 'Registrar gasolina',
    income: 'Ingresos',
    expense: 'Gastos',
    budgetAvailable: 'Presupuesto disponible',
    noBudget: 'Sin presupuesto',
    limitConsumption: 'Consumo',
    limitCash: 'Caja',
    titles: {
      summary: 'Resumen',
      shopping: 'Compras',
      gas: 'Gasolina',
      reminders: 'Recordatorios',
      heatmap: 'Mapa de valor',
      calendar: 'Calendario',
    },
    states: {
      noGroupTitle: 'Elige un grupo',
      noGroupBody: 'Usa un grupo',
      moduleOffTitle: 'Apagado',
      moduleOffBody: 'Actívalo',
      noShoppingTitle: 'Sin compras',
      noShoppingBody: 'Crea una',
      noVehicleTitle: 'Sin vehículo',
      noVehicleBody: 'Agrega uno',
      noRemindersTitle: 'Sin avisos',
      noRemindersBody: 'Crea uno',
      emptyTitle: 'Abre PocketTool',
      emptyBody: 'Agrega un widget',
      stale: 'Abre PocketTool',
    },
    gas: {
      consumption: 'Consumo',
      distance: 'Distancia',
      gallons: 'Galones',
      liters: 'Litros',
      groupTotal: 'Total',
      averagePrice: 'Precio medio',
    },
    shopping: { itemsOne: '%d artículo', itemsOther: '%d artículos' },
    refresh: 'Recargar',
  },
  groupName: 'Casa',
  summaryMetrics: {
    consumption: 125000,
    cash: 98000,
    total: 210000,
    shared: 45000,
    paid: 160000,
    expenses: 86050,
    income: 210000,
  },
  summaryBreakdown: {
    consumption: { incomeCents: 72900, expenseCents: 64853 },
    cash: { incomeCents: 72900, expenseCents: 79794 },
    total: { incomeCents: 0, expenseCents: 210000 },
    shared: { incomeCents: 0, expenseCents: 45000 },
    paid: { incomeCents: 72900, expenseCents: 160000 },
    expenses: { incomeCents: 0, expenseCents: 79794 },
    income: { incomeCents: 72900, expenseCents: 0 },
  },
  chartsEnabled: true,
  heatmapRows: [{ label: 'Gastos', cents: 79794, color: '#D22626' }],
  calendar: {
    monthLabel: 'diciembre de 2026',
    startWeekday: 1,
    days: [{ day: 6, totalCents: 1000, color: '#D22626' }],
  },
  remindersEnabled: true,
  notificationsEnabled: true,
  reminders: [
    { date: new Date('2026-12-06T09:00:00').getTime(), title: 'Renta', source: 'fixed' },
  ],
  primaryMetric: 'consumption',
  secondaryMetric: 'expenses',
  summaryQuickAdd: 'form',
  summariesEnabled: true,
  budgetLimits: {
    consumptionCents: 34000,
    cashCents: 12000,
  },
  shoppingEnabled: true,
  shopping: {
    name: 'Súper La Despensa',
    status: 'closed',
    totalCents: 2490,
    itemCount: 4,
    checkedCount: 4,
    date: new Date('2026-12-05T18:00:00').getTime(),
  },
  vehicleEnabled: true,
  vehicle: {
    name: 'Corolla',
    consumption: 32.4,
    consumptionUnit: 'km/L',
    distance: 320.5,
    distanceUnit: 'km',
    volume: 10.2,
    volumeUnit: 'L',
    totalCostCents: 8600,
    averagePriceCents: 843,
  },
  ...overrides,
});

describe('buildWidgetSnapshot', () => {
  it('formats the ready summary and shopping data', () => {
    const snapshot = buildWidgetSnapshot(base(), labels);
    expect(snapshot.version).toBe(1);
    expect(snapshot.textScale).toBe('auto');
    expect(snapshot.widgets.summary.state).toBe('ready');
    expect(snapshot.widgets.summary.primaryLabel).toBe('Balance de consumo');
    expect(snapshot.widgets.summary.primaryValue).toBe('$1,250.00');
    expect(snapshot.widgets.summary.secondaryLabel).toBe('Gastos del mes');
    expect(snapshot.widgets.summary.secondaryValue).toBe('$860.50');
    expect(snapshot.widgets.summary.newRecordLabel).toBe('Nuevo');
    expect(snapshot.widgets.summary.primaryIncome).toBe('$729.00');
    expect(snapshot.widgets.summary.primaryExpense).toBe('$648.53');
    expect(snapshot.widgets.summary.secondaryIncome).toBe('$0.00');
    expect(snapshot.widgets.summary.secondaryExpense).toBe('$797.94');
    expect(snapshot.widgets.summary.limitConsumption).toBe('$340.00');
    expect(snapshot.widgets.summary.limitCash).toBe('$120.00');
    expect(snapshot.widgets.shopping.state).toBe('ready');
    expect(snapshot.widgets.shopping.name).toBe('Súper La Despensa');
    expect(snapshot.widgets.shopping.statusLabel).toBe('Cerrada');
    expect(snapshot.widgets.shopping.total).toBe('$24.90');
    expect(snapshot.widgets.shopping.itemCount).toBe(4);
    expect(snapshot.widgets.shopping.date).toBe('5 dic');
    expect(snapshot.widgets.gas.distance).toBe('320.5 km');
    expect(snapshot.widgets.gas.volume).toBe('10.2 L');
    expect(snapshot.widgets.gas.total).toBe('$86.00');
    expect(snapshot.widgets.gas.averagePrice).toBe('$8.43/L');
    expect(snapshot.widgets.summary.links.newRecord).toBe(
      WIDGET_LINKS.newRecord
    );
  });

  it('points the summary New shortcut to quick capture or the base form', () => {
    const formSnapshot = buildWidgetSnapshot(
      base({ summaryQuickAdd: 'form' }),
      labels
    );
    const captureSnapshot = buildWidgetSnapshot(
      base({ summaryQuickAdd: 'capture' }),
      labels
    );

    expect(formSnapshot.widgets.summary.links.newRecord).toBe(
      'pockettool:///quick-record'
    );
    expect(captureSnapshot.widgets.summary.links.newRecord).toBe(
      'pockettool:///quick-record?capture=1'
    );
    expect(captureSnapshot.widgets.summary.newRecordLabel).toBe('Nuevo');
  });

  it('uses the selected primary and secondary metrics', () => {
    const snapshot = buildWidgetSnapshot(
      base({ primaryMetric: 'cash', secondaryMetric: 'total' }),
      labels
    );
    expect(snapshot.widgets.summary.primaryLabel).toBe('Balance de caja');
    expect(snapshot.widgets.summary.primaryValue).toBe('$980.00');
    expect(snapshot.widgets.summary.primaryIncome).toBe('$729.00');
    expect(snapshot.widgets.summary.primaryExpense).toBe('$797.94');
    expect(snapshot.widgets.summary.secondaryLabel).toBe('Total');
    expect(snapshot.widgets.summary.secondaryValue).toBe('$2,100.00');
    expect(snapshot.widgets.summary.secondaryIncome).toBe('$0.00');
    expect(snapshot.widgets.summary.secondaryExpense).toBe('$2,100.00');
  });

  it('labels open purchases', () => {
    const snapshot = buildWidgetSnapshot(
      base({
        shopping: {
          name: 'Mercado semanal',
          status: 'open',
          totalCents: 1200,
          itemCount: 3,
          checkedCount: 1,
          date: new Date('2026-12-06T09:00:00').getTime(),
        },
      }),
      labels
    );
    expect(snapshot.widgets.shopping.status).toBe('open');
    expect(snapshot.widgets.shopping.statusLabel).toBe('Abierta');
  });

  it('builds the heatmap and calendar widgets', () => {
    const snapshot = buildWidgetSnapshot(base(), labels);
    expect(snapshot.widgets.heatmap.state).toBe('ready');
    expect(snapshot.widgets.heatmap.rows[0]).toMatchObject({
      label: 'Gastos',
      value: '$797.94',
      ratio: 1,
    });
    expect(snapshot.widgets.calendar.state).toBe('ready');
    expect(snapshot.widgets.calendar.monthLabel).toBe('diciembre de 2026');
    expect(snapshot.widgets.calendar.days[0]).toMatchObject({
      day: 6,
      hasRecords: true,
      ratio: 1,
    });
    expect(snapshot.widgets.calendar.links.evolution).toContain('EvolutionScreen');
  });

  it('marks the heatmap and calendar off when charts are off', () => {
    const snapshot = buildWidgetSnapshot(base({ chartsEnabled: false }), labels);
    expect(snapshot.widgets.heatmap.state).toBe('module_off');
    expect(snapshot.widgets.calendar.state).toBe('module_off');
  });

  it('hides amounts without hiding labels', () => {
    const snapshot = buildWidgetSnapshot(
      base({ hideAmounts: true }),
      labels
    );
    expect(snapshot.widgets.summary.primaryValue).toBe('••••');
    expect(snapshot.widgets.summary.primaryIncome).toBe('••••');
    expect(snapshot.widgets.summary.primaryExpense).toBe('••••');
    expect(snapshot.widgets.summary.limitConsumption).toBe('••••');
    expect(snapshot.widgets.summary.limitCash).toBe('••••');
    expect(snapshot.widgets.summary.primaryLabel).toBe('Balance de consumo');
    expect(snapshot.widgets.shopping.total).toBe('••••');
    expect(snapshot.widgets.gas.averagePrice).toBe('••••/L');
  });

  it('keeps limits empty without a budget plan', () => {
    const snapshot = buildWidgetSnapshot(
      base({ budgetLimits: null }),
      labels
    );
    expect(snapshot.widgets.summary.limitConsumption).toBeNull();
    expect(snapshot.widgets.summary.limitCash).toBeNull();
  });

  it('marks missing groups and modules', () => {
    const snapshot = buildWidgetSnapshot(
      base({ groupName: null, shoppingEnabled: false, vehicleEnabled: false }),
      labels
    );
    expect(snapshot.widgets.summary.state).toBe('no_group');
    expect(snapshot.widgets.shopping.state).toBe('module_off');
    expect(snapshot.widgets.gas.state).toBe('module_off');
  });

  it('marks empty shopping and vehicle states', () => {
    const snapshot = buildWidgetSnapshot(
      base({ shopping: null, vehicle: null }),
      labels
    );
    expect(snapshot.widgets.shopping.state).toBe('no_shopping');
    expect(snapshot.widgets.shopping.total).toBeNull();
    expect(snapshot.widgets.gas.state).toBe('no_vehicle');
  });
});

describe('reminders widget snapshot', () => {
  it('includes localized labels and the next reminders', () => {
    const snapshot = buildWidgetSnapshot(base(), labels);
    expect(snapshot.text.titles.reminders).toBe('Recordatorios');
    expect(snapshot.text.refresh).toBe('Recargar');
    expect(snapshot.widgets.reminders.state).toBe('ready');
    expect(snapshot.widgets.reminders.items).toHaveLength(1);
    expect(snapshot.widgets.reminders.items[0].title).toBe('Renta');
  });

  it('marks the widget as empty without reminders', () => {
    const snapshot = buildWidgetSnapshot(base({ reminders: [] }), labels);
    expect(snapshot.widgets.reminders.state).toBe('empty');
  });

  it('honors the notifications-off footer', () => {
    const snapshot = buildWidgetSnapshot(
      base({ notificationsEnabled: false }),
      labels
    );
    expect(snapshot.widgets.reminders.footer).toBe('Notificaciones apagadas');
  });
});
