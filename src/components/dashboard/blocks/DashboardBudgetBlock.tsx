import React from 'react';

import { useBudgetProjection } from '@/src/hooks/useBudgetProjection';
import { useSummaryMode } from '@/src/hooks/useSummaryMode';
import { useLanguage } from '@/src/lang/LanguageContext';
import useRecordsStore from '@/src/stores/RecordsStore';
import { LoadingState } from '@/src/ui/feedback/LoadingState';
import { AppText } from '@/src/ui/primitives/AppText';
import { Row, Stack } from '@/src/ui/primitives/Stack';
import { StatTile } from '@/src/ui/data-display/StatTile';
import { SummaryBlock } from '@/src/ui/data-display/SummaryBlock';
import { MoneySourceProvider } from '@/src/ui/money';
import { useTheme } from '@/src/ui/theme/ThemeProvider';

export const DashboardBudgetBlock = () => {
  const { t } = useLanguage();
  const { colors } = useTheme();
  const { group } = useRecordsStore();
  const { mode } = useSummaryMode();
  const { plan, consumptionBalance, loading } = useBudgetProjection(
    group?.id,
    mode
  );

  if (loading && !plan) return <LoadingState />;

  if (!plan) {
    return (
      <AppText variant='caption' color='muted'>
        {t('dashboard.noPlan')}
      </AppText>
    );
  }

  const expected =
    (consumptionBalance ?? plan.balance).expectedEndBalanceCents;

  return (
    <Stack gap='md'>
      <Row gap='md'>
        <MoneySourceProvider
          source={{
            kind: 'summary',
            name: t('budget.totals.plannedExpense'),
            scope: 'budget',
          }}
        >
          <StatTile
            label={t('budget.totals.plannedExpense')}
            cents={plan.totals.plannedExpenseCents}
            size='sm'
            style={{ flex: 1 }}
          />
        </MoneySourceProvider>
        <MoneySourceProvider
          source={{
            kind: 'summary',
            name: t('budget.totals.actualExpense'),
            scope: 'budget',
          }}
        >
          <StatTile
            label={t('budget.totals.actualExpense')}
            cents={plan.totals.actualExpenseCents}
            size='sm'
            style={{ flex: 1 }}
          />
        </MoneySourceProvider>
      </Row>
      <MoneySourceProvider
        source={{
          kind: 'summary',
          name: t('budget.expectedBalance'),
          scope: 'budget',
        }}
      >
        <SummaryBlock
          label={t('budget.expectedBalance')}
          cents={expected}
          size='md'
          valueColorOverride={expected >= 0 ? colors.success : colors.expense}
          accentColor={expected >= 0 ? colors.success : colors.expense}
        />
      </MoneySourceProvider>
    </Stack>
  );
};
