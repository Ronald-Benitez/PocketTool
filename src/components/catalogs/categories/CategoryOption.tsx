import React from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/src/ui/primitives/AppText';
import { spacing } from '@/src/ui/theme/tokens';

import { CategoryIcon, type CategoryIconSource } from './CategoryIcon';

export type CategoryOptionProps = {
  label: string;
  category?: CategoryIconSource | null;
  size?: 'sm' | 'md';
};

/**
 * Shared `SelectField.renderValue` / `renderOption` renderer for category
 * selectors: the category badge plus its name.
 */
export const CategoryOption = ({
  label,
  category,
  size = 'sm',
}: CategoryOptionProps) => (
  <View style={styles.row}>
    {category ? <CategoryIcon category={category} size={size} /> : null}
    <AppText numberOfLines={1} style={styles.label}>
      {label}
    </AppText>
  </View>
);

/** Index category rows by id so option renderers can resolve icon data. */
export const indexCategories = <T extends { id?: number }>(
  categories: readonly T[]
): Map<number, T> =>
  new Map(
    categories.flatMap((category) =>
      typeof category.id === 'number'
        ? [[category.id, category] as const]
        : []
    )
  );

const styles = StyleSheet.create({
  row: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  label: {
    flex: 1,
  },
});
