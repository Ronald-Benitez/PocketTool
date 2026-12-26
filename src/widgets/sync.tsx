import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { create } from 'zustand';

import { useFixeds, useShoppingListsRepository, useVehicleFuelRepository } from '@/src/db';
import { subscribeDataChanged } from '@/src/db/dataEvents';
import type { ShoppingListView } from '@/src/db/repositories/shoppingLists';
import { buildFuelHistory } from '@/src/domain/vehicle/history';
import {
  consumptionUnits,
  convertVolume,
  distanceUnitOf,
  fromKm,
  selectConsumption,
  volumeUnitOf,
} from '@/src/domain/vehicle/units';
import { useBalanceMode } from '@/src/hooks/useBalanceMode';
import { useConfigs } from '@/src/hooks/useConfigs';
import { useGroupRefresh } from '@/src/hooks/useGroupRefresh';
import { pickSummaryAmount, useSummaryMode } from '@/src/hooks/useSummaryMode';
import { useBudgetProjection } from '@/src/hooks/useBudgetProjection';
import { useVehicle } from '@/src/hooks/useVehicle';
import { useFeatures } from '@/src/features';
import { useLanguage } from '@/src/lang/LanguageContext';
import { useDataStore } from '@/src/stores';
import useRecordsStore from '@/src/stores/RecordsStore';
import { useResumesStore } from '@/src/stores/ResumesStore';
import { useTheme } from '@/src/ui/theme/ThemeProvider';
import { buildWidgetSnapshot } from '@/src/domain/widgets/snapshot';
import type { WidgetPalette } from './types';
import { updateNativeWidgets } from './native';
import { saveWidgetSnapshot } from './snapshotStore';
import { useWidgetSettings } from './settings';
import { useReminderPlan } from '@/src/reminders/store';
import { useReminderSettings } from '@/src/reminders/settings';

type RefreshState = {
  key: number;
  refresh: () => void;
};

export const useWidgetRefresh = create<RefreshState>((set) => ({
  key: 0,
  refresh: () => set((state) => ({ key: state.key + 1 })),
}));

export const refreshWidgets = () => useWidgetRefresh.getState().refresh();

export const WidgetSync = () => {
  const { t, language } = useLanguage();
  const { colors } = useTheme();
  const enabled = useFeatures((state) => state.enabled);
  const { group, records } = useRecordsStore();
  const {
    balance,
    cashBalance,
    totalPurchasesCents,
    sharedBalance,
    paidBalanceCents,
    cashIncomeCents,
    cashPaidCents,
    grossPaidCents,
    settlementsPaidCents,
    settlementsReceivedCents,
    balanceByRecordType,
  } = useResumesStore();
  const { refreshGroupData } = useGroupRefresh();
  const { fetchFixeds } = useFixeds();
  const { setFixeds, RecordTypes } = useDataStore();
  const { configs } = useConfigs();
  const { mode: summaryMode } = useSummaryMode();
  const { mode: balanceMode } = useBalanceMode();
  const { vehicle, refresh: refreshVehicle } = useVehicle();
  const fuelRepository = useVehicleFuelRepository();
  const shoppingRepository = useShoppingListsRepository();
  const budgetProjection = useBudgetProjection(
    enabled.budget ? group?.id : undefined
  );
  const hideAmounts = useWidgetSettings((state) => state.hideAmounts);
  const primaryMetric = useWidgetSettings((state) => state.primaryMetric);
  const secondaryMetric = useWidgetSettings((state) => state.secondaryMetric);
  const summaryQuickAdd = useWidgetSettings((state) => state.summaryQuickAdd);
  const shoppingFilter = useWidgetSettings((state) => state.shoppingFilter);
  const textScale = useWidgetSettings((state) => state.textScale);
  const reminderItems = useReminderPlan((state) => state.items);
  const remindersEnabledInSettings = useReminderSettings(
    (state) => state.settings.enabled
  );
  const loadSettings = useWidgetSettings((state) => state.load);
  const refreshKey = useWidgetRefresh((state) => state.key);
  const [fuelEntries, setFuelEntries] = useState<
    Awaited<ReturnType<typeof fuelRepository.fetchFuelEntries>>
  >([]);
  const [latestShopping, setLatestShopping] = useState<ShoppingListView | null>(
    null
  );
  const groupId = group?.id;
  const effectiveBalanceMode = enabled.savings ? balanceMode : 'consumption';
  const lastPublished = useRef<string | null>(null);
  const fuelRepositoryRef = useRef(fuelRepository);
  const shoppingRepositoryRef = useRef(shoppingRepository);
  const fetchFixedsRef = useRef(fetchFixeds);
  const setFixedsRef = useRef(setFixeds);
  const refreshVehicleRef = useRef(refreshVehicle);
  const budgetRefreshRef = useRef(budgetProjection.refresh);
  const refreshTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  fuelRepositoryRef.current = fuelRepository;
  shoppingRepositoryRef.current = shoppingRepository;
  fetchFixedsRef.current = fetchFixeds;
  setFixedsRef.current = setFixeds;
  refreshVehicleRef.current = refreshVehicle;
  budgetRefreshRef.current = budgetProjection.refresh;

  useEffect(() => {
    void loadSettings();
  }, [loadSettings]);

  useEffect(
    () =>
      subscribeDataChanged(() => {
        if (refreshTimer.current) clearTimeout(refreshTimer.current);
        refreshTimer.current = setTimeout(() => refreshWidgets(), 300);
      }),
    []
  );

  useEffect(
    () => () => {
      if (refreshTimer.current) clearTimeout(refreshTimer.current);
    },
    []
  );

  useEffect(() => {
    // Let the write transaction release the database before reloading.
    const timer = setTimeout(() => {
      void loadSettings();
      if (groupId) refreshGroupData(groupId).catch(() => undefined);
      void refreshVehicleRef.current();
      fetchFixedsRef.current()
        .then((rows) => setFixedsRef.current(rows ?? []))
        .catch(() => undefined);
    }, 250);
    return () => clearTimeout(timer);
  }, [groupId, loadSettings, refreshGroupData, refreshKey]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void budgetRefreshRef.current().catch(() => undefined);
    }, 250);
    return () => clearTimeout(timer);
  }, [refreshKey]);

  useEffect(() => {
    if (!vehicle?.id) {
      setFuelEntries([]);
      return;
    }
    let active = true;
    const timer = setTimeout(() => {
      fuelRepositoryRef.current
        .fetchFuelEntries(vehicle.id)
        .then((rows) => {
          if (active) setFuelEntries(rows);
        })
        .catch(() => {
          if (active) setFuelEntries([]);
        });
    }, 250);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [refreshKey, vehicle?.id]);

  useEffect(() => {
    if (!enabled.shopping) {
      setLatestShopping(null);
      return;
    }
    let active = true;
    const timer = setTimeout(() => {
      shoppingRepositoryRef.current
        .fetchLatest(shoppingFilter)
        .then((row) => {
          if (active) setLatestShopping(row);
        })
        .catch(() => {
          if (active) setLatestShopping(null);
        });
    }, 250);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [enabled.shopping, refreshKey, shoppingFilter]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') refreshWidgets();
    });
    return () => subscription.remove();
  }, []);

  const summaryBreakdown = useMemo(() => {
    const sumByEffect = (
      effect: '+' | '-',
      field: 'own' | 'total' | 'shared' | 'paid' | 'cash'
    ) =>
      balanceByRecordType
        .filter((type) => type.effect === effect)
        .reduce((total, type) => total + (type[field] ?? 0), 0);

    const ownIncomeCents = sumByEffect('+', 'own');
    const ownExpenseCents = sumByEffect('-', 'own');
    const totalIncomeCents = sumByEffect('+', 'total');
    const totalExpenseCents = sumByEffect('-', 'total');
    const sharedIncomeCents = sumByEffect('+', 'shared');
    const sharedExpenseCents = sumByEffect('-', 'shared');

    return {
      consumption: {
        incomeCents: ownIncomeCents,
        expenseCents: ownExpenseCents,
      },
      cash: {
        incomeCents: cashIncomeCents + settlementsReceivedCents,
        expenseCents: cashPaidCents + settlementsPaidCents,
      },
      total: {
        incomeCents: 0,
        expenseCents: totalPurchasesCents,
      },
      shared: {
        incomeCents: sharedIncomeCents,
        expenseCents: sharedExpenseCents,
      },
      paid: {
        incomeCents: cashIncomeCents,
        expenseCents: grossPaidCents,
      },
      expenses: {
        incomeCents: 0,
        expenseCents: totalExpenseCents,
      },
      income: {
        incomeCents: totalIncomeCents,
        expenseCents: 0,
      },
    };
  }, [
    balanceByRecordType,
    cashIncomeCents,
    cashPaidCents,
    grossPaidCents,
    settlementsPaidCents,
    settlementsReceivedCents,
    totalPurchasesCents,
  ]);

  const budgetLimitConsumptionCents = budgetProjection.plan
    ? (budgetProjection.consumptionBalance ?? budgetProjection.plan.balance)
        .remainingPlanExpenseCents
    : null;
  const budgetLimitCashCents = budgetProjection.cashBalance
    ? budgetProjection.cashBalance.currentCashCents +
      budgetProjection.cashBalance.remainingIncomeCents -
      budgetProjection.cashBalance.obligationsCashCents
    : null;

  const budgetLimits = useMemo(
    () =>
      enabled.budget && budgetLimitConsumptionCents != null
        ? {
            consumptionCents: budgetLimitConsumptionCents,
            cashCents: budgetLimitCashCents,
          }
        : null,
    [budgetLimitCashCents, budgetLimitConsumptionCents, enabled.budget]
  );

  const shopping = useMemo(() => {
    if (!latestShopping) return null;
    return {
      name: latestShopping.list_name,
      status:
        latestShopping.status === 'open'
          ? ('open' as const)
          : ('closed' as const),
      totalCents: latestShopping.recordAmount ?? latestShopping.totalCents,
      itemCount: latestShopping.itemCount,
      checkedCount: latestShopping.checkedCount,
      date:
        latestShopping.purchase_date ??
        latestShopping.closed_at ??
        latestShopping.created_at ??
        null,
    };
  }, [latestShopping]);

  const fuel = useMemo(() => {
    if (!vehicle) return null;
    const format = (vehicle.consumption_format ?? 'km_l') as Parameters<
      typeof selectConsumption
    >[1];
    const summary =
      group != null
        ? buildFuelHistory(
            fuelEntries,
            'group',
            [group],
            '',
            'en'
          ).find((item) => item.key === `group-${group.id}`)
        : undefined;
    const consumption = selectConsumption(
      summary?.averageMetrics ?? null,
      format
    );
    const distanceUnit = distanceUnitOf(vehicle.distance_unit);
    const volumeUnit = volumeUnitOf(vehicle.volume_unit);
    const distance =
      summary && summary.distanceKm > 0
        ? fromKm(summary.distanceKm, distanceUnit)
        : null;
    const volume =
      summary && summary.totalVolumeL > 0
        ? convertVolume(summary.totalVolumeL, 'L', volumeUnit)
        : null;
    return {
      name: vehicle.name,
      consumption,
      consumptionUnit: consumptionUnits(format),
      distance,
      distanceUnit,
      volume,
      volumeUnit,
      totalCostCents: summary?.totalCostCents ?? 0,
      averagePriceCents:
        volume != null && volume > 0
          ? Math.round((summary?.totalCostCents ?? 0) / volume)
          : null,
    };
  }, [fuelEntries, group, vehicle]);

  const palette: WidgetPalette = useMemo(
    () => ({
      background: colors.background,
      surface: colors.surface,
      surfaceMuted: colors.surfaceMuted,
      text: colors.text,
      textMuted: colors.textMuted,
      border: colors.border,
      primary: colors.primary,
      onPrimary: colors.onPrimary,
      success: colors.income,
      danger: colors.expense,
      chipBg: colors.chipBg,
      chipText: colors.chipText,
    }),
    [
      colors.background,
      colors.surface,
      colors.surfaceMuted,
      colors.text,
      colors.textMuted,
      colors.border,
      colors.primary,
      colors.onPrimary,
      colors.income,
      colors.expense,
      colors.chipBg,
      colors.chipText,
    ]
  );

  const labels = useMemo(
    () => ({
      newRecord: t('widgets.labels.newRecord'),
      shoppingOpen: t('widgets.shopping.open'),
      shoppingClosed: t('widgets.shopping.closed'),
      remindersOff: t('widgets.remindersOff'),
      metrics: {
        consumption: t('resume.consumptionBalance'),
        cash: t('resume.cashBalance'),
        total: t('resume.total'),
        shared: t('resume.shared'),
        paid: t('resume.paid'),
        expenses: t('resume.expenses'),
        income: t('resume.incomes'),
      },
    }),
    [t]
  );

  const widgetText = useMemo(
    () => ({
      updated: t('widgets.updated'),
      newRecord: t('widgets.labels.newRecord'),
      newPurchase: t('widgets.shopping.newPurchase'),
      registerFuel: t('widgets.gas.register'),
      income: t('widgets.labels.income'),
      expense: t('widgets.labels.expense'),
      budgetAvailable: t('widgets.labels.budgetAvailable'),
      noBudget: t('widgets.labels.noBudget'),
      limitConsumption: t('widgets.labels.limitConsumption'),
      limitCash: t('widgets.labels.limitCash'),
      titles: {
        summary: t('widgets.summaryTitle'),
        shopping: t('widgets.shopping.title'),
        gas: t('widgets.gas.title'),
        reminders: t('widgets.remindersTitle'),
        heatmap: t('widgets.heatmapTitle'),
        calendar: t('widgets.calendarTitle'),
      },
      states: {
        noGroupTitle: t('widgets.states.noGroupTitle'),
        noGroupBody: t('widgets.states.noGroupBody'),
        moduleOffTitle: t('widgets.states.moduleOffTitle'),
        moduleOffBody: t('widgets.states.moduleOffBody'),
        noShoppingTitle: t('widgets.states.noShoppingTitle'),
        noShoppingBody: t('widgets.states.noShoppingBody'),
        noVehicleTitle: t('widgets.states.noVehicleTitle'),
        noVehicleBody: t('widgets.states.noVehicleBody'),
        noRemindersTitle: t('widgets.states.noRemindersTitle'),
        noRemindersBody: t('widgets.states.noRemindersBody'),
        emptyTitle: t('widgets.states.emptyTitle'),
        emptyBody: t('widgets.states.emptyBody'),
        stale: t('widgets.states.stale'),
      },
      gas: {
        consumption: t('widgets.gas.consumptionLabel'),
        distance: t('widgets.gas.distance'),
        gallons: t('widgets.gas.gallons'),
        liters: t('widgets.gas.liters'),
        groupTotal: t('widgets.gas.groupTotal'),
        averagePrice: t('widgets.gas.averagePrice'),
      },
      shopping: {
        itemsOne: t('widgets.labels.itemsOne'),
        itemsOther: t('widgets.labels.itemsOther'),
      },
      refresh: t('widgets.refreshLabel'),
    }),
    [t]
  );


  const heatmapRows = useMemo(() => {
    const allowed = new Set(configs?.recordTypes ?? []);
    return balanceByRecordType
      .filter(
        (item) =>
          item.id !== undefined &&
          allowed.has(item.id) &&
          (item.effect === '+' || item.effect === '-')
      )
      .map((item) => ({
        label: item.type_name,
        cents:
          effectiveBalanceMode === 'cash'
            ? item.cash
            : pickSummaryAmount(summaryMode, item),
        color: item.record_color ?? colors.primary,
      }))
      .filter((item) => item.cents !== 0)
      .sort((left, right) => Math.abs(right.cents) - Math.abs(left.cents))
      .slice(0, 5);
  }, [
    balanceByRecordType,
    colors.primary,
    configs?.recordTypes,
    effectiveBalanceMode,
    summaryMode,
  ]);

  const calendarData = useMemo(() => {
    if (!group) return null;
    const base = group.period_start
      ? new Date(group.period_start)
      : new Date();
    const year = base.getFullYear();
    const month = base.getMonth();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const typesById = new Map(
      (RecordTypes ?? []).flatMap((type) =>
        type.id === undefined
          ? []
          : [[type.id, type] as const]
      )
    );
    const days = Array.from({ length: daysInMonth }, (_, index) => {
      const day = index + 1;
      const dayRecords = records.filter((record) => {
        const date = new Date(record.date);
        return (
          date.getFullYear() === year &&
          date.getMonth() === month &&
          date.getDate() === day
        );
      });
      const totalsByType = new Map<number, number>();
      let totalCents = 0;
      for (const record of dayRecords) {
        const amount = Math.abs(record.amount ?? 0);
        totalCents += amount;
        if (record.record_type_id == null) continue;
        totalsByType.set(
          record.record_type_id,
          (totalsByType.get(record.record_type_id) ?? 0) + amount
        );
      }
      const dominant = [...totalsByType.entries()].sort(
        (left, right) => right[1] - left[1]
      )[0]?.[0];
      const type = dominant != null ? typesById.get(dominant) : null;
      return {
        day,
        totalCents,
        color: type?.record_color ?? colors.primary,
      };
    });
    return {
      monthLabel: base.toLocaleDateString(language, {
        month: 'long',
        year: 'numeric',
      }),
      startWeekday: (new Date(year, month, 1).getDay() + 6) % 7,
      days,
    };
  }, [RecordTypes, colors.primary, group, language, records]);

  const publish = useCallback(() => {
    const snapshot = buildWidgetSnapshot(
      {
        now: Date.now(),
        language,
        hideAmounts,
        textScale,
        palette,
        text: widgetText,
        groupName: group?.group_name ?? null,
        summaryMetrics: {
          consumption: balance,
          cash: cashBalance,
          total: totalPurchasesCents,
          shared: sharedBalance,
          paid: paidBalanceCents,
          expenses: summaryBreakdown.expenses.expenseCents,
          income: summaryBreakdown.income.incomeCents,
        },
        summaryBreakdown,
        primaryMetric,
        secondaryMetric,
        summaryQuickAdd,
        summariesEnabled: enabled.summaries,
        budgetLimits,
        shoppingEnabled: enabled.shopping,
        shopping,
        chartsEnabled: enabled.charts,
        heatmapRows,
        calendar: calendarData,
        vehicleEnabled: enabled.vehicle,
        vehicle: fuel,
        remindersEnabled: enabled.reminders,
        notificationsEnabled: remindersEnabledInSettings,
        reminders: reminderItems.map((item) => ({
          date: item.date,
          title: item.title,
          source: item.source,
        })),
      },
      labels
    );
    const serialized = JSON.stringify(snapshot);
    if (lastPublished.current === serialized) return;
    lastPublished.current = serialized;
    // The native widget reads the stored snapshot, so publish only after the
    // write finishes; otherwise it can render the previous payload.
    saveWidgetSnapshot(snapshot)
      .then(() => updateNativeWidgets(snapshot))
      .catch(() => updateNativeWidgets(snapshot));
  }, [
    balance,
    budgetLimits,
    cashBalance,
    enabled.charts,
    enabled.shopping,
    enabled.summaries,
    enabled.vehicle,
    heatmapRows,
    calendarData,
    fuel,
    group?.group_name,
    hideAmounts,
    labels,
    language,
    paidBalanceCents,
    palette,
    primaryMetric,
    secondaryMetric,
    summaryQuickAdd,
    sharedBalance,
    enabled.reminders,
    shopping,
    summaryBreakdown,
    textScale,
    totalPurchasesCents,
    widgetText,
    reminderItems,
    remindersEnabledInSettings,
  ]);

  useEffect(() => {
    publish();
  }, [publish, refreshKey, records.length]);

  return null;
};
