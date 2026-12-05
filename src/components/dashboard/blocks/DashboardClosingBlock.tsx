import React from 'react';

import { useClosings } from '@/src/hooks/useClosings';
import { useLanguage } from '@/src/lang/LanguageContext';
import { useFormatDate } from '@/src/hooks/useFormatDate';
import { LoadingState } from '@/src/ui/feedback/LoadingState';
import { StatTile } from '@/src/ui/data-display/StatTile';
import { MoneySourceProvider } from '@/src/ui/money';
import { AppText } from '@/src/ui/primitives/AppText';
import { Row, Stack } from '@/src/ui/primitives/Stack';

export const DashboardClosingBlock = () => {
  const { t } = useLanguage();
  const { formatDate } = useFormatDate();
  const { closings, loading } = useClosings();

  if (loading && closings.length === 0) return <LoadingState />;

  const latest = [...closings].sort(
    (left, right) => right.close_date - left.close_date
  )[0];

  if (!latest) {
    return (
      <AppText variant='caption' color='muted'>
        {t('closing.empty')}
      </AppText>
    );
  }

  const statusLabel =
    latest.status === 'draft'
      ? t('closing.status.draft')
      : latest.status === 'expired'
        ? t('closing.status.expired')
        : t('closing.status.final');

  return (
    <Stack gap='md'>
      <Row gap='md'>
        <MoneySourceProvider
          source={{
            kind: 'summary',
            name: t('closing.sections.result'),
            scope: 'closing',
          }}
        >
          <StatTile
            label={t('closing.sections.result')}
            cents={latest.result_cents}
            size='sm'
            style={{ flex: 1 }}
          />
        </MoneySourceProvider>
        <MoneySourceProvider
          source={{
            kind: 'summary',
            name: t('closing.sections.available'),
            scope: 'closing',
          }}
        >
          <StatTile
            label={t('closing.sections.available')}
            cents={latest.total_available_cents}
            size='sm'
            style={{ flex: 1 }}
          />
        </MoneySourceProvider>
      </Row>
      <AppText variant='caption' color='muted'>
        {statusLabel} · {formatDate(latest.close_date)}
      </AppText>
    </Stack>
  );
};
