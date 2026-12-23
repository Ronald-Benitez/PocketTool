import React from 'react';

import type {
  BudgetCashView,
  BudgetObligationsView,
} from '@/src/domain/budgets/types';
import { useLanguage } from '@/src/lang/LanguageContext';
import { FinanceValue } from '@/src/ui/data-display/FinanceValue';
import { SectionCard } from '@/src/ui/data-display/SectionCard';
import { InlineMessage } from '@/src/ui/feedback/InlineMessage';
import { MoneySourceProvider } from '@/src/ui/money';
import { AppText } from '@/src/ui/primitives/AppText';
import { Row, Stack } from '@/src/ui/primitives/Stack';
import { useTheme } from '@/src/ui/theme/ThemeProvider';

type BudgetCashCardProps = {
  cash: BudgetCashView;
  obligations: BudgetObligationsView;
};

export const BudgetCashCard = ({ cash, obligations }: BudgetCashCardProps) => {
  const { t } = useLanguage();
  const { colors } = useTheme();
  const positive = cash.expectedEndCashCents >= 0;

  return (
    <MoneySourceProvider
      source={{
        kind: 'summary',
        name: t('budget.cashExpected'),
        scope: 'budget',
      }}
    >
    <SectionCard
      title={t('budget.cashExpected')}
      collapsible
      tooltip={{
        title: t('budget.cashExpected'),
        body: t('budget.cashHint'),
      }}
    >
      <Stack gap='md'>
        <FinanceValue
          cents={cash.expectedEndCashCents}
          size='xl'
          color={positive ? colors.success : colors.expense}
        />

        <Stack gap='xs'>
          <Row justify='space-between' align='center'>
            <AppText color='muted'>{t('budget.currentCash')}</AppText>
            <FinanceValue cents={cash.currentCashCents} size='sm' />
          </Row>
          <Row justify='space-between' align='center'>
            <AppText color='muted'>{t('budget.remainingIncome')}</AppText>
            <FinanceValue cents={cash.remainingIncomeCents} size='sm' />
          </Row>
          <Row justify='space-between' align='center'>
            <AppText color='muted'>{t('budget.remainingExpense')}</AppText>
            <FinanceValue cents={cash.remainingExpenseCents} size='sm' />
          </Row>
          <Row justify='space-between' align='center'>
            <AppText color='muted'>{t('budget.obligations')}</AppText>
            <FinanceValue cents={obligations.totalCashCents} size='sm' />
          </Row>
        </Stack>

        {cash.expectedEndCashCents < 0 ? (
          <InlineMessage
            variant='warning'
            message={t('budget.cashNegativeWarning')}
          />
        ) : null}
      </Stack>
    </SectionCard>
    </MoneySourceProvider>
  );
};
