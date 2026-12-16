import React, { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'expo-router';

import { useLanguage } from '@/src/lang/LanguageContext';
import {
  getReminderPermission,
  openNotificationSettings,
  requestReminderPermission,
  scheduleTestNotification,
  type ReminderPermissionState,
} from '@/src/reminders/notifications';
import { useReminderSettings, type ReminderSettings } from '@/src/reminders/settings';
import { REMINDER_SOURCE_IDS } from '@/src/reminders/normalize';
import { useReminderPlan } from '@/src/reminders/store';
import type { ReminderSourceId } from '@/src/domain/reminders/types';
import { Button } from '@/src/ui/actions/Button';
import { LinkButton } from '@/src/ui/actions/LinkButton';
import { SelectField } from '@/src/ui/forms/SelectField';
import { SwitchField } from '@/src/ui/forms/SwitchField';
import { AppText } from '@/src/ui/primitives/AppText';
import { Row, Stack } from '@/src/ui/primitives/Stack';
import { Screen } from '@/src/ui/primitives/Screen';
import { Surface } from '@/src/ui/primitives/Surface';
import { useToast } from '@/src/ui/feedback/ToastProvider';
import { formatDateTime } from '@/src/utils/date';

const TIME_OPTIONS = Array.from({ length: 48 }, (_, index) => {
  const minutes = index * 30;
  const value = `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(
    minutes % 60
  ).padStart(2, '0')}`;
  return { label: value, value: minutes };
});

const sourceLabelKey: Record<ReminderSourceId, string> = {
  fixed: 'reminders.notifications.sourceFixed',
  financing: 'reminders.notifications.sourceFinancing',
  cardCut: 'reminders.notifications.sourceCardCut',
  cardPayment: 'reminders.notifications.sourceCardPayment',
  vehicle: 'reminders.notifications.sourceVehicle',
  manual: 'reminders.notifications.sourceManual',
};

const sourceHintKey: Record<ReminderSourceId, string> = {
  fixed: 'reminders.notifications.sourceFixedHint',
  financing: 'reminders.notifications.sourceFinancingHint',
  cardCut: 'reminders.notifications.sourceCardCutHint',
  cardPayment: 'reminders.notifications.sourceCardPaymentHint',
  vehicle: 'reminders.notifications.sourceVehicleHint',
  manual: 'reminders.notifications.sourceManualHint',
};

const ReminderSettingsScreen = () => {
  const { t, language } = useLanguage();
  const { showToast } = useToast();
  const router = useRouter();
  const settings = useReminderSettings((state) => state.settings);
  const load = useReminderSettings((state) => state.load);
  const patch = useReminderSettings((state) => state.patch);
  const setSource = useReminderSettings((state) => state.setSource);
  const items = useReminderPlan((state) => state.items);
  const [permission, setPermission] = useState<ReminderPermissionState>('undetermined');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void load();
    void getReminderPermission().then(setPermission);
  }, [load]);

  const update = useCallback(
    (partial: Partial<ReminderSettings>) => {
      void patch(partial);
    },
    [patch]
  );

  const ask = useCallback(async () => {
    setBusy(true);
    const next = await requestReminderPermission();
    setPermission(next);
    setBusy(false);
    if (next === 'granted') {
      void patch({ enabled: true });
    }
  }, [patch]);

  const permissionLabel =
    permission === 'granted'
      ? t('reminders.notifications.granted')
      : permission === 'denied'
        ? t('reminders.notifications.denied')
        : t('reminders.notifications.notRequested');

  const preview = items.slice(0, 3);
  const hourValue =
    settings.hour * 60 + settings.minute >= 0
      ? settings.hour * 60 + settings.minute
      : 9 * 60;

  return (
    <Screen scroll>
      <Stack gap='lg'>
        <AppText color='muted'>{t('reminders.notifications.intro')}</AppText>

        <Surface variant='outlined' padding='lg' radius='xl'>
          <Stack gap='sm'>
            <AppText variant='label'>{t('reminders.notifications.permission')}</AppText>
            <AppText color='muted'>{permissionLabel}</AppText>
            {permission !== 'granted' ? (
              <Button
                label={
                  permission === 'denied'
                    ? t('reminders.notifications.openSettings')
                    : t('reminders.notifications.allow')
                }
                variant='outline'
                loading={busy}
                onPress={() =>
                  permission === 'denied' ? void openNotificationSettings() : void ask()
                }
              />
            ) : (
              <Button
                label={t('reminders.notifications.test')}
                variant='outline'
                onPress={() =>
                  void scheduleTestNotification(
                    t('reminders.notifications.testTitle'),
                    t('reminders.notifications.testBody')
                  ).then((id) =>
                    showToast({
                      message: id
                        ? t('reminders.notifications.testHint')
                        : t('toast.error'),
                      type: id ? 'success' : 'error',
                    })
                  )
                }
              />
            )}
            <AppText variant='caption' color='muted'>
              {permission === 'denied'
                ? t('reminders.notifications.deniedHint')
                : t('reminders.notifications.requestHint')}
            </AppText>
            <SwitchField
              label={t('reminders.notifications.master')}
              description={
                settings.enabled
                  ? undefined
                  : t('reminders.notifications.masterHint')
              }
              value={settings.enabled}
              onChange={(value) => update({ enabled: value })}
              disabled={permission !== 'granted' && !settings.enabled}
            />
          </Stack>
        </Surface>

        <Surface variant='outlined' padding='lg' radius='xl'>
          <Stack gap='md'>
            <AppText variant='label'>{t('reminders.notifications.schedule')}</AppText>
            <AppText color='muted'>{t('reminders.notifications.scheduleHint')}</AppText>
            <SelectField<number>
              label={t('reminders.notifications.hourTitle')}
              value={hourValue}
              options={TIME_OPTIONS}
              onChange={(minutes) =>
                update({ hour: Math.floor(minutes / 60), minute: minutes % 60 })
              }
              closeLabel={t('cancel')}
            />
            <AppText variant='caption' color='muted'>
              {t('reminders.notifications.hourNote')}
            </AppText>
          </Stack>
        </Surface>

        <Surface variant='outlined' padding='lg' radius='xl'>
          <Stack gap='md'>
            <AppText variant='label'>{t('reminders.notifications.sources')}</AppText>
            {REMINDER_SOURCE_IDS.map((id) => (
              <Stack key={id} gap='sm'>
                <SwitchField
                  label={t(sourceLabelKey[id] as never)}
                  description={t(sourceHintKey[id] as never)}
                  value={settings.sources[id].enabled}
                  onChange={(value) => void setSource(id, { enabled: value })}
                />
                {settings.sources[id].enabled && id !== 'manual' ? (
                  <SelectField<number>
                    label={t('reminders.notifications.daysBefore')}
                    value={settings.sources[id].daysBefore}
                    options={[0, 1, 2, 3, 7].map((days) => ({
                      label:
                        days === 0
                          ? t('reminders.notifications.daysSame')
                          : t('reminders.notifications.daysBeforeValue', { days }),
                      value: days,
                    }))}
                    onChange={(days) => void setSource(id, { daysBefore: days })}
                    closeLabel={t('cancel')}
                  />
                ) : null}
              </Stack>
            ))}
          </Stack>
        </Surface>

        <Surface variant='outlined' padding='lg' radius='xl'>
          <SwitchField
            label={t('reminders.notifications.showAmounts')}
            description={t('reminders.notifications.showAmountsHint')}
            value={settings.showAmounts}
            onChange={(value) => update({ showAmounts: value })}
          />
        </Surface>

        <Surface variant='outlined' padding='lg' radius='xl'>
          <Stack gap='sm'>
            <AppText variant='label'>{t('reminders.notifications.next')}</AppText>
            <AppText color='muted'>{t('reminders.notifications.nextHint')}</AppText>
            {preview.length === 0 ? (
              <AppText color='muted'>
                {settings.enabled
                  ? t('reminders.emptyTitle')
                  : t('reminders.notifications.nextEmpty')}
              </AppText>
            ) : (
              preview.map((item) => (
                <Row
                  key={item.key}
                  gap='md'
                  justify='space-between'
                  align='center'
                >
                  <AppText numberOfLines={1} style={{ flex: 1 }}>
                    {item.title}
                  </AppText>
                  <AppText variant='caption' color='muted'>
                    {formatDateTime(item.date, language, {
                      day: '2-digit',
                      month: 'short',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </AppText>
                </Row>
              ))
            )}
          </Stack>
        </Surface>

        <LinkButton
          label={t('reminders.helpLink')}
          rightIcon={<AppText color='muted'>›</AppText>}
          onPress={() => router.push('/(help)' as never)}
        />

      </Stack>
    </Screen>
  );
};

export default ReminderSettingsScreen;
