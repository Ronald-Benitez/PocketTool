import React, { useMemo, useState } from 'react';
import { View } from 'react-native';

import {
  ChoiceOption,
  ChoiceRow,
} from '@/src/components/common/ChoiceRow';
import { CatalogSummaryScreen } from '@/src/components/summaries/CatalogSummaryScreen';
import RecordTypeSummaryScreen from '@/src/components/summaries/RecordTypeSummaryScreen';
import { useLanguage } from '@/src/lang/LanguageContext';
import { useTheme } from '@/src/ui/theme/ThemeProvider';
import { spacing } from '@/src/ui/theme/tokens';

export type AnalysisVariant = 'summaries' | 'fixeds';

type AnalysisDimension = 'recordTypes' | 'categories' | 'payments' | 'types';

/**
 * Shared analysis tab for Summaries and Commitments. Every dimension reuses the
 * existing summary screens; only the dimension selector is new.
 */
export const AnalysisScreen = ({ variant }: { variant: AnalysisVariant }) => {
  const { t } = useLanguage();
  const { colors } = useTheme();
  const defaultDimension: AnalysisDimension =
    variant === 'fixeds' ? 'recordTypes' : 'categories';
  const [active, setActive] = useState<AnalysisDimension>(defaultDimension);

  const options = useMemo<ChoiceOption<AnalysisDimension>[]>(() => {
    const base: ChoiceOption<AnalysisDimension>[] = [];
    if (variant === 'fixeds') {
      base.push({
        value: 'recordTypes',
        label: t('resume.summaryByRecordType'),
      });
    }
    base.push(
      { value: 'categories', label: t('headers.byCategory') },
      { value: 'payments', label: t('headers.byPaymentMethod') },
      { value: 'types', label: t('headers.byPaymentType') }
    );
    return base;
  }, [t, variant]);

  const content = () => {
    if (active === 'recordTypes') {
      return <RecordTypeSummaryScreen />;
    }
    if (active === 'categories') {
      return (
        <CatalogSummaryScreen
          kind='categories'
          titleKey='resume.summaryByCategories'
          column='Records.category_id'
          fixed={variant === 'fixeds'}
          filterByRecordType={variant !== 'fixeds'}
        />
      );
    }
    if (active === 'payments') {
      return (
        <CatalogSummaryScreen
          kind='payments'
          titleKey='resume.summaryByPayments'
          column='Records.payment_method_id'
          fixed={variant === 'fixeds'}
          filterByRecordType={variant !== 'fixeds'}
        />
      );
    }
    return (
      <CatalogSummaryScreen
        kind='types'
        titleKey='resume.summaryByTypes'
        column={
          variant === 'fixeds'
            ? 'record_type_id'
            : 'PaymentMethods.payment_type_id'
        }
        fixed={variant === 'fixeds'}
        filterByRecordType={variant !== 'fixeds'}
      />
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <View
        style={{
          paddingHorizontal: spacing.lg,
          paddingTop: spacing.md,
          paddingBottom: spacing.sm,
        }}
      >
        <ChoiceRow options={options} value={active} onChange={setActive} />
      </View>
      <View style={{ flex: 1 }}>{content()}</View>
    </View>
  );
};
