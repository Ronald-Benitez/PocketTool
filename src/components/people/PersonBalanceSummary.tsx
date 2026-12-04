import React from 'react';

import type { PersonStatementSummary } from '@/src/domain/shared/statement';
import { useLanguage } from '@/src/lang/LanguageContext';
import { formatMoneyWithSymbol } from '@/src/utils';
import { FinanceValue } from '@/src/ui/data-display/FinanceValue';
import { Divider } from '@/src/ui/primitives/Divider';
import { AppText } from '@/src/ui/primitives/AppText';
import { Row, Stack } from '@/src/ui/primitives/Stack';
import { Surface } from '@/src/ui/primitives/Surface';

type Props = {
  summary: PersonStatementSummary;
};

const AmountRow = ({ label, cents }: { label: string; cents: number }) => (
  <Row justify='space-between'>
    <AppText color='muted'>{label}</AppText>
    <AppText weight='600'>{formatMoneyWithSymbol(cents)}</AppText>
  </Row>
);

/** Separates purchases from settlements so the balance is easy to reconcile. */
export const PersonBalanceSummary = ({ summary }: Props) => {
  const { t } = useLanguage();
  const hasSettlements =
    summary.settlementsPaidByMeCents > 0 ||
    summary.settlementsPaidByPersonCents > 0;

  return (
    <Surface variant='muted' padding='md'>
      <Stack gap='xs'>
        <AmountRow
          label={t('shared.purchasesPaidByMe')}
          cents={summary.purchasePaidByMeCents}
        />
        <AmountRow
          label={t('shared.purchasesPaidByThem')}
          cents={summary.purchasePaidByPersonCents}
        />
        {hasSettlements ? (
          <>
            <AmountRow
              label={t('shared.settlementsPaidByMe')}
              cents={summary.settlementsPaidByMeCents}
            />
            <AmountRow
              label={t('shared.settlementsPaidByThem')}
              cents={summary.settlementsPaidByPersonCents}
            />
          </>
        ) : null}
        <Divider />
        <Row justify='space-between' align='center'>
          <AppText weight='600'>{t('shared.balance')}</AppText>
          <FinanceValue
            cents={summary.balanceCents}
            size='md'
            tone={
              summary.balanceCents > 0
                ? 'income'
                : summary.balanceCents < 0
                  ? 'expense'
                  : 'neutral'
            }
          />
        </Row>
        <AppText variant='caption' color='muted'>
          {summary.balanceCents > 0
            ? t('shared.balanceInYourFavor')
            : summary.balanceCents < 0
              ? t('shared.balanceInTheirFavor')
              : t('shared.settled')}
        </AppText>
        {hasSettlements ? (
          <AppText variant='caption' color='muted'>
            {t('shared.balanceIncludesPayments')}
          </AppText>
        ) : null}
      </Stack>
    </Surface>
  );
};
