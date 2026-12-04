import React, { useMemo } from 'react';

import type { FinancingWithRelations } from '@/src/interfaces/schema';
import type { FinancingSummary } from '@/src/domain/credits/summary';
import {
  buildBalanceChart,
  buildPaymentCompositionChart,
} from '@/src/domain/credits/charts';
import { FeatureGate } from '@/src/features';
import { useLanguage } from '@/src/lang/LanguageContext';
import { useFormatDate } from '@/src/hooks/useFormatDate';
import { formatMoneyWithSymbol } from '@/src/utils';
import { ChartCard } from '@/src/ui/charts';
import { ListItem } from '@/src/ui/data-display/ListItem';
import { AppText } from '@/src/ui/primitives/AppText';
import { Stack } from '@/src/ui/primitives/Stack';
import { Surface } from '@/src/ui/primitives/Surface';
import { Modal } from '@/src/ui/overlays/Modal';

type FinancingScheduleModalProps = {
  visible: boolean;
  financing: FinancingWithRelations | null;
  summary: FinancingSummary | null;
  onClose: () => void;
};

export const FinancingScheduleModal = ({
  visible,
  financing,
  summary,
  onClose,
}: FinancingScheduleModalProps) => {
  const { t } = useLanguage();
  const { formatDate } = useFormatDate();
  const rows = summary?.schedule.rows ?? [];
  const balanceChart = useMemo(
    () => (summary ? buildBalanceChart(summary, t('financings.balanceChart')) : null),
    [summary, t]
  );
  const compositionChart = useMemo(
    () =>
      summary
        ? buildPaymentCompositionChart(
            financing?.FinancingPayments ?? [],
            summary,
            t('financings.paymentCompositionChart'),
            {
              principal: t('financings.principalLabel'),
              interest: t('financings.interest'),
              insurance: t('financings.insurance'),
            }
          )
        : null,
    [financing, summary, t]
  );

  return (
    <Modal
      visible={visible}
      onClose={onClose}
      title={t('financings.schedule')}
      closeLabel={t('close')}
      scrollable
    >
      <Stack gap='sm'>
        <AppText weight='600'>{financing?.name ?? ''}</AppText>
        {rows.length === 0 ? (
          <AppText color='muted'>{t('financings.scheduleEmpty')}</AppText>
        ) : (
          rows.map((row) => (
            <ListItem
              key={row.number}
              title={`#${row.number} · ${formatDate(row.date)}`}
              subtitle={`${t('financings.interest')}: ${formatMoneyWithSymbol(
                row.interestCents
              )} · ${t('financings.principalLabel')}: ${formatMoneyWithSymbol(
                row.principalCents
              )}`}
              trailing={
                <AppText weight='600'>
                  {formatMoneyWithSymbol(row.paymentCents)}
                </AppText>
              }
            />
          ))
        )}
        {summary ? (
          <Surface variant='muted' padding='md'>
            <Stack gap='xxs'>
              <AppText>
                {t('financings.agreedPayment')}:{' '}
                {formatMoneyWithSymbol(summary.monthlyPaymentCents)}
              </AppText>
              {summary.scheduledPaymentCents !==
              summary.monthlyPaymentCents ? (
                <AppText>
                  {t('financings.expectedPayment')}:{' '}
                  {formatMoneyWithSymbol(summary.scheduledPaymentCents)}
                </AppText>
              ) : null}
              <AppText>
                {t('financings.balance')}:{' '}
                {formatMoneyWithSymbol(summary.balanceCents)}
              </AppText>
              <AppText>
                {t('financings.interest')}:{' '}
                {formatMoneyWithSymbol(summary.totalInterestCents)}
              </AppText>
              <AppText>
                {t('financings.paidPrincipal')}:{' '}
                {formatMoneyWithSymbol(summary.paidPrincipalCents)}
              </AppText>
              <AppText>
                {t('financings.paidInterest')}:{' '}
                {formatMoneyWithSymbol(summary.paidInterestCents)}
              </AppText>
              <AppText>
                {t('financings.paidCharges')}:{' '}
                {formatMoneyWithSymbol(
                  summary.paidInsuranceCents + summary.paidFeesCents
                )}
              </AppText>
              {summary.payoffDate ? (
                <AppText>
                  {t('financings.payoffDate')}:{' '}
                  {formatDate(summary.payoffDate)}
                </AppText>
              ) : null}
            </Stack>
          </Surface>
        ) : null}
        <FeatureGate feature='charts'>
          {balanceChart ? (
            <ChartCard
              chartKey='credits.schedule.balance'
              title={t('financings.balanceChart')}
              spec={balanceChart}
              height={220}
              empty={<AppText color='muted'>{t('financings.chartNoData')}</AppText>}
            />
          ) : null}
          {compositionChart ? (
            <ChartCard
              chartKey='credits.schedule.composition'
              title={t('financings.paymentCompositionChart')}
              spec={compositionChart}
              height={240}
              empty={<AppText color='muted'>{t('financings.chartNoData')}</AppText>}
            />
          ) : null}
        </FeatureGate>
      </Stack>
    </Modal>
  );
};
