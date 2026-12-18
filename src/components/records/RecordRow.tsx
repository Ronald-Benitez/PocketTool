import React from 'react';
import { StyleSheet, View } from 'react-native';

import {
  CategoryIcon,
  type CategoryIconSource,
} from '@/src/components/catalogs/categories/CategoryIcon';
import useDate from '@/src/hooks/useDate';
import { useLanguage } from '@/src/lang/LanguageContext';
import { formatDate, formatMoneyWithSymbol } from '@/src/utils';
import { FinanceValue } from '@/src/ui/data-display/FinanceValue';
import { AppText } from '@/src/ui/primitives/AppText';
import { useTheme } from '@/src/ui/theme/ThemeProvider';
import { spacing } from '@/src/ui/theme/tokens';

export type RecordRowProps = {
  date?: number;
  /** Replaces the full date with a compact label, for example a fixed day. */
  dayLabel?: string;
  title: string;
  /** Amount shown on the right; normally the user's share. */
  ownCents: number;
  /** Full amount when it differs from `ownCents`. */
  totalCents?: number | null;
  sharedCents?: number | null;
  paidByName?: string | null;
  savingName?: string | null;
  /** Category badge shown between the date and the content. */
  category?: CategoryIconSource | null;
  recordTypeColor?: string | null;
  recordTypeLabel?: string | null;
  paymentColor?: string | null;
  paymentLabel?: string | null;
  showOwnLabel?: boolean;
};

type IndicatorChipProps = {
  color?: string | null;
  label?: string | null;
  /** Translated name of the dimension, used when there is no label. */
  indicator: string;
  /** Higher values give up width first. */
  shrink?: number;
};

const IndicatorChip = ({
  color,
  label,
  indicator,
  shrink = 1,
}: IndicatorChipProps) => {
  const { colors } = useTheme();

  if (!color && !label) return null;

  return (
    <View style={[styles.chip, { flexShrink: shrink }]}>
      <View
        accessible={!label}
        accessibilityRole={label ? undefined : 'text'}
        accessibilityLabel={label ? undefined : indicator}
        style={[styles.dot, { backgroundColor: color ?? colors.primary }]}
      />
      {label ? (
        <AppText
          variant='caption'
          color='muted'
          numberOfLines={1}
          style={styles.chipText}
        >
          {label}
        </AppText>
      ) : null}
    </View>
  );
};

/**
 * Shared row used by records, fixeds, credits and pending financings.
 *
 * Alternative A from the design: no colored borders. The row is a muted
 * surface with the date, the category badge, a flexible content column and the
 * amount. Record and payment colors move to labeled dots so they stay readable
 * without overflowing and do not depend on color alone.
 */
export const RecordRow = ({
  date,
  dayLabel,
  title,
  ownCents,
  totalCents,
  sharedCents,
  paidByName,
  savingName,
  category,
  recordTypeColor,
  recordTypeLabel,
  paymentColor,
  paymentLabel,
  showOwnLabel,
}: RecordRowProps) => {
  const dateh = useDate();
  const { language, t } = useLanguage();
  const { colors } = useTheme();
  const shared = sharedCents ?? 0;
  const total = totalCents ?? ownCents + shared;
  const showOwn = showOwnLabel ?? shared > 0;
  const hasMeta = Boolean(
    recordTypeColor || recordTypeLabel || paymentColor || paymentLabel
  );
  const month = date
    ? formatDate(date, language, { month: 'short' })
    : '';
  const monthLabel = month
    ? month.charAt(0).toUpperCase() + month.slice(1)
    : '';

  return (
    <View style={[styles.row, { backgroundColor: colors.surfaceMuted }]}>
      <View style={styles.dateColumn}>
        {dayLabel ? (
          <AppText variant='subtitle' align='center' numberOfLines={1}>
            {dayLabel}
          </AppText>
        ) : date ? (
          <>
            <AppText
              variant='body'
              weight='600'
              align='center'
              numberOfLines={1}
            >
              {dateh.getDay(String(date))}
            </AppText>
            <AppText
              variant='caption'
              color='muted'
              align='center'
              numberOfLines={1}
            >
              {monthLabel}
            </AppText>
          </>
        ) : null}
      </View>

      <CategoryIcon
        category={category ?? { category_name: title }}
        size='sm'
        style={styles.categoryIcon}
      />

      <View style={styles.content}>
        <AppText variant='body' weight='600' numberOfLines={1}>
          {title}
        </AppText>
        {hasMeta ? (
          <View style={styles.metaRow}>
            <IndicatorChip
              color={recordTypeColor}
              label={recordTypeLabel}
              indicator={t('records.typeIndicator')}
            />
            <IndicatorChip
              color={paymentColor}
              label={paymentLabel}
              indicator={t('records.paymentIndicator')}
              shrink={2}
            />
          </View>
        ) : null}
        {shared > 0 ? (
          <AppText variant='caption' color='muted' numberOfLines={2}>
            {t('shared.total')}: {formatMoneyWithSymbol(total)} ·{' '}
            {t('shared.totalShared')}: {formatMoneyWithSymbol(shared)}
          </AppText>
        ) : null}
        {paidByName ? (
          <AppText variant='caption' color='muted' numberOfLines={1}>
            {t('shared.paidByName', { name: paidByName })}
          </AppText>
        ) : null}
        {savingName ? (
          <AppText variant='caption' color='muted' numberOfLines={1}>
            {t('savings.records.paidWith')}: {savingName}
          </AppText>
        ) : null}
      </View>

      <View style={styles.amountColumn}>
        <FinanceValue cents={ownCents} size='md' color={colors.text} />
        {showOwn ? (
          <AppText variant='caption' color='muted' align='right'>
            {t('shared.own')}
          </AppText>
        ) : null}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  row: {
    width: '100%',
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: 8,
  },
  dateColumn: {
    width: 52,
    flexShrink: 0,
  },
  categoryIcon: {
    width: 28,
    height: 28,
    borderRadius: 8,
    flexShrink: 0,
  },
  content: {
    flex: 1,
    minWidth: 0,
    gap: spacing.xxs,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minWidth: 0,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minWidth: 0,
  },
  chipText: {
    flexShrink: 1,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    flexShrink: 0,
  },
  amountColumn: {
    alignItems: 'flex-end',
    flexShrink: 0,
  },
});
