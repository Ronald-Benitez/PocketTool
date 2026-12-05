import React from 'react';

import type { PersonStatementSummary } from '@/src/domain/shared/statement';
import { useLanguage } from '@/src/lang/LanguageContext';
import { formatMoneyWithSymbol } from '@/src/utils';
import { FinanceValue } from '@/src/ui/data-display/FinanceValue';
import { MoneySourceProvider } from '@/src/ui/money';
import { Divider } from '@/src/ui/primitives/Divider';
import { AppText } from '@/src/ui/primitives/AppText';
import { Row, Stack } from '@/src/ui/primitives/Stack';
import { Surface } from '@/src/ui/primitives/Surface';

type Props = {
  summary: PersonStatementSummary;
  personName?: string | null;
};

const AmountRow = ({
  label,
  cents,
  personName,
}: {
  label: string;
  cents: number;
  personName?: string | null;
}) => (
  <Row justify='space-between'>
    <AppText color='muted'>{label}</AppText>
    <MoneySourceProvider
      source={{
        kind: 'person',
        name: personName ? `${label} - ${personName}` : label,
        scope: 'people',
      }}
    >
      <AppText weight='600'>{formatMoneyWithSymbol(cents)}</AppText>
    </MoneySourceProvider>
  </Row>
);

/** Separates purchases from settlements so the balance is easy to reconcile. */
export const PersonBalanceSummary = ({ summary, personName }: Props) => {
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
          personName={personName}
        />
        <AmountRow
          label={t('shared.purchasesPaidByThem')}
          cents={summary.purchasePaidByPersonCents}
          personName={personName}
        />
        {hasSettlements ? (
          <>
            <AmountRow
              label={t('shared.settlementsPaidByMe')}
              cents={summary.settlementsPaidByMeCents}
              personName={personName}
            />
            <AmountRow
              label={t('shared.settlementsPaidByThem')}
              cents={summary.settlementsPaidByPersonCents}
              personName={personName}
            />
          </>
        ) : null}
        <Divider />
        <Row justify='space-between' align='center'>
          <AppText weight='600'>{t('shared.balance')}</AppText>
          <MoneySourceProvider
            source={{
              kind: 'person',
              name: personName
                ? `${t('shared.balance')} - ${personName}`
                : t('shared.balance'),
              scope: 'people',
            }}
          >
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
          </MoneySourceProvider>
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
