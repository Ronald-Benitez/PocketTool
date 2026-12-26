import React, { useCallback, useEffect, useState } from 'react';
import { Platform } from 'react-native';
import { useRouter } from 'expo-router';

import { useLanguage } from '@/src/lang/LanguageContext';
import { Button } from '@/src/ui/actions/Button';
import { LinkButton } from '@/src/ui/actions/LinkButton';
import { SelectField } from '@/src/ui/forms/SelectField';
import { SwitchField } from '@/src/ui/forms/SwitchField';
import { AppText } from '@/src/ui/primitives/AppText';
import { Screen } from '@/src/ui/primitives/Screen';
import { Stack } from '@/src/ui/primitives/Stack';
import { Surface } from '@/src/ui/primitives/Surface';
import { formatDateTime } from '@/src/utils/date';
import { refreshWidgets } from '@/src/widgets/sync';
import { refreshNativeWidgets } from '@/src/widgets/native';
import { useWidgetSettings } from '@/src/widgets/settings';
import { loadWidgetSnapshot } from '@/src/widgets/snapshotStore';
import type {
  ShoppingWidgetFilter,
  WidgetSummaryMetric,
  WidgetSummaryQuickAdd,
  WidgetTextScale,
} from '@/src/widgets/types';

const WidgetsSettingsScreen = () => {
  const { t, language } = useLanguage();
  const router = useRouter();
  const {
    hideAmounts,
    primaryMetric,
    secondaryMetric,
    summaryQuickAdd,
    shoppingFilter,
    textScale,
    load,
    setHideAmounts,
    setPrimaryMetric,
    setSecondaryMetric,
    setSummaryQuickAdd,
    setShoppingFilter,
    setTextScale,
  } = useWidgetSettings();
  const [updatedAt, setUpdatedAt] = useState<number | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const readStatus = useCallback(async () => {
    const snapshot = await loadWidgetSnapshot();
    setUpdatedAt(snapshot?.generatedAt ?? null);
  }, []);

  useEffect(() => {
    void load();
    void readStatus();
  }, [load, readStatus]);

  const refresh = useCallback(() => {
    setRefreshing(true);
    refreshWidgets();
    setTimeout(() => {
      refreshNativeWidgets();
      void readStatus().finally(() => setRefreshing(false));
    }, 900);
  }, [readStatus]);

  const updatePrivacy = useCallback(
    (value: boolean) => {
      void setHideAmounts(value).then(() => refreshWidgets());
    },
    [setHideAmounts]
  );

  const updateMetric = useCallback(
    (which: 'primary' | 'secondary', value: WidgetSummaryMetric) => {
      const setter = which === 'primary' ? setPrimaryMetric : setSecondaryMetric;
      void setter(value).then(() => refreshWidgets());
    },
    [setPrimaryMetric, setSecondaryMetric]
  );

  const updateSummaryQuickAdd = useCallback(
    (value: WidgetSummaryQuickAdd) => {
      void setSummaryQuickAdd(value).then(() => refreshWidgets());
    },
    [setSummaryQuickAdd]
  );

  const updateShoppingFilter = useCallback(
    (value: ShoppingWidgetFilter) => {
      void setShoppingFilter(value).then(() => refreshWidgets());
    },
    [setShoppingFilter]
  );

  const updateTextScale = useCallback(
    (value: WidgetTextScale) => {
      void setTextScale(value).then(() => refreshWidgets());
    },
    [setTextScale]
  );

  const metricOptions: { label: string; value: WidgetSummaryMetric }[] = [
    { value: 'consumption', label: t('resume.consumptionBalance') },
    { value: 'cash', label: t('resume.cashBalance') },
    { value: 'total', label: t('resume.total') },
    { value: 'shared', label: t('resume.shared') },
    { value: 'paid', label: t('resume.paid') },
    { value: 'expenses', label: t('resume.expenses') },
    { value: 'income', label: t('resume.incomes') },
  ];

  const shoppingOptions: { label: string; value: ShoppingWidgetFilter }[] = [
    { value: 'all', label: t('widgets.shopping.filterAll') },
    { value: 'open', label: t('widgets.shopping.filterOpen') },
    { value: 'closed', label: t('widgets.shopping.filterClosed') },
  ];

  const textScaleOptions: { label: string; value: WidgetTextScale }[] = [
    { value: 'auto', label: t('widgets.textScaleAuto') },
    { value: 'normal', label: t('widgets.textScaleNormal') },
    { value: 'large', label: t('widgets.textScaleLarge') },
  ];

  if (Platform.OS !== 'android') {
    return (
      <Screen scroll>
        <Stack gap='lg'>
          <Surface variant='outlined' padding='lg' radius='xl'>
            <Stack gap='sm'>
              <AppText variant='subtitle'>{t('widgets.androidOnlyTitle')}</AppText>
              <AppText color='muted'>{t('widgets.androidOnlyBody')}</AppText>
            </Stack>
          </Surface>
        </Stack>
      </Screen>
    );
  }

  return (
    <Screen scroll>
      <Stack gap='lg'>
        <AppText variant='subtitle'>{t('widgets.settingsSubtitle')}</AppText>

        <Surface variant='outlined' padding='lg' radius='xl'>
          <Stack gap='md'>
            <AppText variant='label'>{t('widgets.status')}</AppText>
            <AppText color='muted'>
              {updatedAt
                ? t('widgets.updatedAt', {
                    date: formatDateTime(updatedAt, language, {
                      day: '2-digit',
                      month: '2-digit',
                      hour: '2-digit',
                      minute: '2-digit',
                    }),
                  })
                : t('widgets.states.emptyTitle')}
            </AppText>
            <Button
              label={t('widgets.refresh')}
              variant='outline'
              loading={refreshing}
              onPress={refresh}
            />
          </Stack>
        </Surface>

        <Surface variant='outlined' padding='lg' radius='xl'>
          <Stack gap='md'>
            <AppText variant='label'>{t('widgets.summaryTitle')}</AppText>
            <AppText color='muted'>{t('widgets.summaryDescription')}</AppText>
            <SelectField
              label={t('widgets.summaryPrimary')}
              value={primaryMetric}
              options={metricOptions}
              onChange={(value) => updateMetric('primary', value)}
            />
            <SelectField
              label={t('widgets.summarySecondary')}
              value={secondaryMetric}
              options={metricOptions}
              onChange={(value) => updateMetric('secondary', value)}
            />
            <SelectField
              label={t('widgets.summaryQuickAdd')}
              hint={t('widgets.summaryQuickAddHint')}
              value={summaryQuickAdd}
              options={[
                {
                  value: 'form',
                  label: t('widgets.summaryQuickAddForm'),
                },
                {
                  value: 'capture',
                  label: t('widgets.summaryQuickAddCapture'),
                },
              ]}
              onChange={updateSummaryQuickAdd}
            />
          </Stack>
        </Surface>

        <Surface variant='outlined' padding='lg' radius='xl'>
          <Stack gap='md'>
            <AppText variant='label'>{t('widgets.shopping.filterTitle')}</AppText>
            <AppText color='muted'>
              {t('widgets.shopping.filterDescription')}
            </AppText>
            <SelectField
              label={t('widgets.shopping.filter')}
              value={shoppingFilter}
              options={shoppingOptions}
              onChange={updateShoppingFilter}
            />
          </Stack>
        </Surface>

        <Surface variant='outlined' padding='lg' radius='xl'>
          <Stack gap='md'>
            <AppText variant='label'>{t('widgets.textScaleTitle')}</AppText>            <AppText color='muted'>
              {t('widgets.textScaleDescription')}
            </AppText>
            <SelectField
              label={t('widgets.textScale')}
              value={textScale}
              options={textScaleOptions}
              onChange={updateTextScale}
            />
          </Stack>
        </Surface>

        <Surface variant='outlined' padding='lg' radius='xl'>
          <Stack gap='sm'>
            <AppText variant='label'>{t('widgets.heatmapTitle')}</AppText>
            <AppText color='muted'>{t('widgets.heatmapDescription')}</AppText>
          </Stack>
        </Surface>

        <Surface variant='outlined' padding='lg' radius='xl'>
          <Stack gap='sm'>
            <AppText variant='label'>{t('widgets.calendarTitle')}</AppText>
            <AppText color='muted'>{t('widgets.calendarDescription')}</AppText>
          </Stack>
        </Surface>

        <Surface variant='outlined' padding='lg' radius='xl'>
          <Stack gap='sm'>
            <AppText variant='label'>{t('widgets.remindersTitle')}</AppText>
            <AppText color='muted'>{t('widgets.sectionDescription')}</AppText>
            <AppText variant='caption' color='muted'>
              {t('widgets.remindersEmpty')}
            </AppText>
          </Stack>
        </Surface>

        <Surface variant='outlined' padding='lg' radius='xl'>
          <SwitchField
            label={t('widgets.privacy')}
            description={t('widgets.privacyDescription')}
            value={!hideAmounts}
            onChange={(value) => updatePrivacy(!value)}
          />
        </Surface>

        <Surface variant='outlined' padding='lg' radius='xl'>
          <Stack gap='sm'>
            <AppText variant='label'>{t('widgets.howTitle')}</AppText>
            <AppText color='muted'>{t('widgets.how1')}</AppText>
            <AppText color='muted'>{t('widgets.how2')}</AppText>
            <AppText color='muted'>{t('widgets.how3')}</AppText>
          </Stack>
        </Surface>

        <Surface variant='muted' padding='lg' radius='xl'>
          <Stack gap='xs'>
            <AppText variant='label'>{t('widgets.androidOnlyTitle')}</AppText>
            <AppText color='muted'>{t('widgets.androidOnlyBody')}</AppText>
          </Stack>
        </Surface>

        <LinkButton
          label={t('widgets.helpLink')}
          rightIcon={<AppText color='muted'>›</AppText>}
          onPress={() => router.push('/(help)' as never)}
        />
      </Stack>
    </Screen>
  );
};

export default WidgetsSettingsScreen;
