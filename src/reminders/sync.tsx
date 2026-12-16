import { useCallback, useEffect, useMemo, useRef } from 'react';

import {
  useFinancingsRepository,
  useFixeds,
  usePaymentMethods,
  useRecords,
  useRemindersRepository,
  useVehiclesRepository,
  useVehicleRemindersRepository,
} from '@/src/db';
import { subscribeDataChanged } from '@/src/db/dataEvents';
import { mapDatabaseError } from '@/src/db/errors';
import { isCreditCardPaymentMethod } from '@/src/domain/credits/cards';
import { buildReminderPlan } from '@/src/domain/reminders/plan';
import {
  buildCardItems,
  buildFinancingItems,
  buildFixedItems,
  buildManualItems,
  buildVehicleItems,
  fixedPaidMonths,
  type ReminderLabels,
} from '@/src/domain/reminders/sources';
import type { ReminderItem } from '@/src/domain/reminders/types';
import { useFeatures } from '@/src/features';
import { useLanguage } from '@/src/lang/LanguageContext';
import { formatMoneyWithSymbol } from '@/src/utils';
import { useToast } from '@/src/ui/feedback/ToastProvider';
import {
  cancelScheduled,
  ensureChannels,
  getReminderPermission,
  scheduleReminder,
  subscribeAppActive,
  setupNotificationHandler,
} from './notifications';
import { planReminderReconcile, pruneScheduleMap } from './reconcile';
import { useReminderSettings } from './settings';
import { useReminderPlan } from './store';

const WINDOW_DAYS = 45;
const MAX_NOTIFICATIONS = 56;

export const ReminderSync = () => {
  const { t } = useLanguage();
  const { showToast } = useToast();
  const enabled = useFeatures((state) => state.enabled);
  const settings = useReminderSettings((state) => state.settings);
  const loaded = useReminderSettings((state) => state.loaded);
  const loadSettings = useReminderSettings((state) => state.load);
  const setItems = useReminderPlan((state) => state.setItems);
  const setPermission = useReminderPlan((state) => state.setPermission);
  const setSyncing = useReminderPlan((state) => state.setSyncing);
  const markSynced = useReminderPlan((state) => state.markSynced);
  const loadSchedule = useReminderPlan((state) => state.loadSchedule);
  const saveSchedule = useReminderPlan((state) => state.saveSchedule);

  const { fetchFixeds } = useFixeds();
  const recordsRepository = useRecords();
  const financingsRepository = useFinancingsRepository();
  const paymentMethodsRepository = usePaymentMethods();
  const vehiclesRepository = useVehiclesRepository();
  const vehicleRemindersRepository = useVehicleRemindersRepository();
  const manualRepository = useRemindersRepository();

  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const running = useRef(false);

  const labels = useMemo<ReminderLabels>(
    () => ({
      money: (cents) => formatMoneyWithSymbol(cents),
      dueToday: t('reminders.notifications.dueToday'),
      dueInDays: (days) => t('reminders.notifications.dueInDays', { days }),
      overdue: t('reminders.notifications.overdue'),
      manualToday: (time) => t('reminders.notifications.manualToday', { time }),
      manualTomorrow: (time) =>
        t('reminders.notifications.manualTomorrow', { time }),
      cardCut: t('reminders.notifications.cardCut'),
      cardPayment: t('reminders.notifications.cardPayment'),
    }),
    [t]
  );

  const buildItems = useCallback(async (): Promise<ReminderItem[]> => {
    const options = {
      now: Date.now(),
      hour: settings.hour,
      minute: settings.minute,
      windowDays: WINDOW_DAYS,
      daysBefore: 0,
      showAmounts: settings.showAmounts,
    };
    const items: ReminderItem[] = [];
    if (!enabled.reminders) return items;

    if (enabled.fixeds && settings.sources.fixed.enabled) {
      const fixeds = (await fetchFixeds()) ?? [];
      const ids = fixeds.flatMap((row) => (typeof row.id === 'number' ? [row.id] : []));
      const records = ids.length
        ? await recordsRepository.fetchFixedRecords(ids)
        : [];
      items.push(
        ...buildFixedItems(
          fixeds.flatMap((row) =>
            typeof row.id === 'number'
              ? [
                  {
                    id: row.id,
                    name: row.fixed_name,
                    amountCents: row.fixed_amount,
                    day: row.fixed_day,
                    paidMonths: fixedPaidMonths(records, row.id),
                  },
                ]
              : []
          ),
          { ...options, daysBefore: settings.sources.fixed.daysBefore },
          labels
        )
      );
    }

    if (enabled.financings && settings.sources.financing.enabled) {
      const financings = await financingsRepository.fetchFinancings();
      items.push(
        ...buildFinancingItems(
          financings.flatMap((row) =>
            typeof row.id === 'number'
              ? [
                  {
                    id: row.id,
                    name: row.name,
                    paymentCents: row.payment_cents ?? null,
                    paymentDay: row.payment_day ?? null,
                    firstPaymentDate: row.first_payment_date ?? null,
                    paidInstallments:
                      (row.paid_installments_before_app ?? 0) +
                      (row.FinancingPayments?.length ?? 0),
                    active: row.status !== 'closed' && row.status !== 'finished',
                  },
                ]
              : []
          ),
          { ...options, daysBefore: settings.sources.financing.daysBefore },
          labels
        )
      );
    }

    if (
      enabled.credits &&
      (settings.sources.cardCut.enabled || settings.sources.cardPayment.enabled)
    ) {
      const methods = await paymentMethodsRepository.fetchPaymentMethods();
      const cards = methods
        .filter(isCreditCardPaymentMethod)
        .flatMap((method) =>
          typeof method.id === 'number'
            ? [
                {
                  id: method.id,
                  name: method.method_name,
                  closingDay: method.closing_date ?? null,
                  paymentDay: method.payment_date ?? null,
                },
              ]
            : []
        );
      if (settings.sources.cardCut.enabled) {
        items.push(
          ...buildCardItems(
            cards,
            'cut',
            { ...options, daysBefore: settings.sources.cardCut.daysBefore },
            labels
          )
        );
      }
      if (settings.sources.cardPayment.enabled) {
        items.push(
          ...buildCardItems(
            cards,
            'payment',
            { ...options, daysBefore: settings.sources.cardPayment.daysBefore },
            labels
          )
        );
      }
    }

    if (enabled.vehicle && settings.sources.vehicle.enabled) {
      const [reminders, vehicles] = await Promise.all([
        vehicleRemindersRepository.fetchReminders(),
        vehiclesRepository.fetchVehicles(),
      ]);
      const names = new Map(
        vehicles.flatMap((vehicle) =>
          typeof vehicle.id === 'number' ? [[vehicle.id, vehicle.name] as const] : []
        )
      );
      items.push(
        ...buildVehicleItems(
          reminders.flatMap((row) =>
            typeof row.id === 'number'
              ? [
                  {
                    id: row.id,
                    title: row.title,
                    vehicleName: names.get(row.vehicle_id) ?? null,
                    dueDate: row.next_due_date ?? null,
                    active: Boolean(row.is_active),
                  },
                ]
              : []
          ),
          { ...options, daysBefore: settings.sources.vehicle.daysBefore },
          labels
        )
      );
    }

    if (settings.sources.manual.enabled) {
      const reminders = await manualRepository.fetchPending();
      items.push(
        ...buildManualItems(
          reminders.flatMap((row) =>
            typeof row.id === 'number'
              ? [{ id: row.id, title: row.title, notes: row.notes ?? null, dueAt: row.due_at }]
              : []
          ),
          options,
          labels
        )
      );
    }

    const now = options.now;
    return buildReminderPlan(
      items,
      {
        start: now,
        end: now + WINDOW_DAYS * 24 * 60 * 60 * 1000,
        maxCount: MAX_NOTIFICATIONS,
      },
      (item) => item.key.includes(':primary:')
    );
  }, [
    enabled.credits,
    enabled.fixeds,
    enabled.financings,
    enabled.reminders,
    enabled.vehicle,
    fetchFixeds,
    financingsRepository,
    labels,
    manualRepository,
    paymentMethodsRepository,
    recordsRepository,
    settings,
    vehicleRemindersRepository,
    vehiclesRepository,
  ]);

  const sync = useCallback(async () => {
    if (running.current) return;
    running.current = true;
    setSyncing(true);
    try {
      const permission = await getReminderPermission();
      setPermission(permission);
      await ensureChannels();
      const previous = await loadSchedule();

      if (!settings.enabled || permission !== 'granted' || !enabled.reminders) {
        setItems([]);
        for (const scheduled of Object.values(previous)) {
          await cancelScheduled(scheduled.id);
        }
        await saveSchedule({});
        markSynced();
        return;
      }

      const desired = await buildItems();
      setItems(desired);
      const plan = planReminderReconcile({ desired, previous });

      for (const scheduled of plan.cancel) {
        await cancelScheduled(scheduled.id);
      }
      const next: typeof previous = plan.next;
      for (const item of plan.schedule) {
        const id = await scheduleReminder(item);
        if (id) {
          next[item.key] = {
            id,
            signature: [
              item.date,
              item.title,
              item.body,
              item.url,
              item.channelId,
              item.source,
            ].join('|'),
          };
        }
      }

      await saveSchedule(
        pruneScheduleMap(next, desired) as unknown as typeof previous
      );
      markSynced();
    } catch (cause) {
      if (__DEV__) console.warn('[reminders] sync failed', cause);
      const mapped = mapDatabaseError(cause, t('toast.error'));
      showToast({ message: t(`dbErrors.${mapped.code}` as never), type: 'error' });
    } finally {
      running.current = false;
      setSyncing(false);
    }
  }, [
    buildItems,
    enabled.reminders,
    loadSchedule,
    markSynced,
    saveSchedule,
    setItems,
    setPermission,
    setSyncing,
    settings,
    showToast,
    t,
  ]);

  useEffect(() => {
    setupNotificationHandler();
    void loadSettings();
  }, [loadSettings]);

  useEffect(() => {
    if (!loaded) return;
    const schedule = () => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => void sync(), 400);
    };
    schedule();
    const unsubscribe = subscribeDataChanged(schedule);
    const unsubscribeActive = subscribeAppActive(schedule);
    return () => {
      if (timer.current) clearTimeout(timer.current);
      unsubscribe();
      unsubscribeActive();
    };
  }, [loaded, settings, sync]);

  return null;
};

export default ReminderSync;
