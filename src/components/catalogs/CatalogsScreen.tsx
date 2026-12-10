import React, { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';

import CategoriesScreen from '@/src/components/catalogs/CategoriesScreen';
import PaymentMethodsScreen from '@/src/components/catalogs/PaymentMethodsScreen';
import PaymentTypesScreen from '@/src/components/catalogs/PaymentTypesScreen';
import RecordTypesScreen from '@/src/components/catalogs/RecordTypesScreen';
import {
  ChoiceOption,
  ChoiceRow,
} from '@/src/components/common/ChoiceRow';
import { useFeature } from '@/src/features';
import { useLanguage } from '@/src/lang/LanguageContext';
import { useTheme } from '@/src/ui/theme/ThemeProvider';
import { spacing } from '@/src/ui/theme/tokens';

type CatalogTab = 'payments' | 'categories' | 'paymentTypes' | 'recordTypes';

/**
 * Groups the four low-frequency catalogs behind one Financials tab instead of
 * keeping four permanent tab icons that overflowed the bar.
 */
const CATALOG_TABS: CatalogTab[] = [
  'payments',
  'categories',
  'paymentTypes',
  'recordTypes',
];

export const CatalogsScreen = () => {
  const { t } = useLanguage();
  const { colors } = useTheme();
  const advancedCatalogs = useFeature('advancedCatalogs');
  const params = useLocalSearchParams<{ tab?: string }>();
  const requestedTab = CATALOG_TABS.includes(params.tab as CatalogTab)
    ? (params.tab as CatalogTab)
    : 'payments';
  const [active, setActive] = useState<CatalogTab>(requestedTab);

  useEffect(() => {
    setActive(requestedTab);
  }, [requestedTab]);

  const options = useMemo<ChoiceOption<CatalogTab>[]>(() => {
    const base: ChoiceOption<CatalogTab>[] = [
      { value: 'payments', label: t('headers.payments') },
      { value: 'categories', label: t('headers.categories') },
    ];
    if (advancedCatalogs) {
      base.push(
        { value: 'paymentTypes', label: t('headers.paymentTypes') },
        { value: 'recordTypes', label: t('headers.recordTypes') }
      );
    }
    return base;
  }, [advancedCatalogs, t]);

  useEffect(() => {
    if (!options.some((option) => option.value === active)) {
      setActive('payments');
    }
  }, [active, options]);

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
      <View style={{ flex: 1 }}>
        {active === 'payments' ? <PaymentMethodsScreen /> : null}
        {active === 'categories' ? <CategoriesScreen /> : null}
        {active === 'paymentTypes' ? <PaymentTypesScreen /> : null}
        {active === 'recordTypes' ? <RecordTypesScreen /> : null}
      </View>
    </View>
  );
};
