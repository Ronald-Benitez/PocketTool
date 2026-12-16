import React, { useEffect, useState } from 'react';

import { useSavings } from '@/src/db';
import {
  hasCreditCardSavingConflict,
  type PaymentMethodLike,
} from '@/src/domain/credits/cards';
import type { Saving } from '@/src/interfaces/schema';
import { useFeature } from '@/src/features';
import { useLanguage } from '@/src/lang/LanguageContext';
import { formatMoneyWithSymbol } from '@/src/utils';
import { InlineMessage } from '@/src/ui/feedback/InlineMessage';
import { SelectField } from '@/src/ui/forms/SelectField';
import { AppText } from '@/src/ui/primitives/AppText';
import { Stack } from '@/src/ui/primitives/Stack';

/** Loads active savings for payment forms and refreshes when reopened. */
export const useSavingOptions = (visible = true) => {
  const repository = useSavings();
  const [savings, setSavings] = useState<Saving[]>([]);

  useEffect(() => {
    if (!visible) return;
    let active = true;
    repository
      .fetchSavings({ status: 'active' })
      .then((rows) => {
        if (active) setSavings(rows);
      })
      .catch(() => {
        if (active) setSavings([]);
      });
    return () => {
      active = false;
    };
  }, [visible]);

  return savings;
};

type SavingSourceFieldProps = {
  savings: Saving[];
  value: number | null;
  onChange: (value: number | null) => void;
  paymentMethod?: (PaymentMethodLike & { method_name?: string }) | null;
};

/**
 * "Pay with a saving" selector shared by fixed, financing, shopping and
 * maintenance payments. Mirrors the field in the general record form.
 */
export const SavingSourceField = ({
  savings,
  value,
  onChange,
  paymentMethod,
}: SavingSourceFieldProps) => {
  const { t } = useLanguage();
  const showSavings = useFeature('savings');
  if (!showSavings || savings.length === 0) return null;

  const selected = savings.find((saving) => saving.id === value) ?? null;
  const conflict = hasCreditCardSavingConflict({
    savingId: value,
    paymentMethod,
  });

  return (
    <Stack gap='xs'>
      <SelectField<number>
        label={t('savings.records.source')}
        value={value ?? 0}
        options={[
          { label: t('savings.records.sourceMonthly'), value: 0 },
          ...savings.flatMap((saving) =>
            saving.id == null
              ? []
              : [{ label: saving.saving_name, value: saving.id }]
          ),
        ]}
        onChange={(id) => onChange(id === 0 ? null : id)}
      />
      {selected ? (
        <AppText variant='caption' color='muted'>
          {t('savings.records.available')}:{' '}
          {formatMoneyWithSymbol(selected.amount)}
        </AppText>
      ) : null}
      {conflict ? (
        <InlineMessage
          variant='warning'
          message={t('savings.records.creditCardConflict')}
        />
      ) : null}
    </Stack>
  );
};
