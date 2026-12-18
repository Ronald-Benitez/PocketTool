import React from 'react';
import {
  Pressable,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { useTheme } from '../theme/ThemeProvider';
import { spacing } from '../theme/tokens';
import { AppText } from '../primitives/AppText';
import { Row, Stack } from '../primitives/Stack';
import { Surface } from '../primitives/Surface';
import { FinanceValue } from './FinanceValue';
import { MoneySourceProvider, type MoneySource } from '../money';

export type SummaryGroupItem = {
  key: string | number;
  label: string;
  cents: number;
  color?: string | null;
  /** Informational rows (transfers) keep their amount but do not add up. */
  muted?: boolean;
  onPress?: () => void;
  source?: MoneySource | null;
};

export type SummaryGroupProps = {
  title: string;
  totalCents: number;
  items: SummaryGroupItem[];
  /** Optional badge rendered before the title, for example a category icon. */
  leading?: React.ReactNode;
  /** Explains a total that does not include informational rows. */
  note?: string;
  onPress?: () => void;
  source?: MoneySource | null;
  style?: StyleProp<ViewStyle>;
};

export const SummaryGroup = ({
  title,
  totalCents,
  items,
  leading,
  note,
  onPress,
  source,
  style,
}: SummaryGroupProps) => {
  const { colors } = useTheme();

  const value = (
    cents: number,
    itemSource?: MoneySource | null,
    muted = false
  ) => {
    const resolved = itemSource ?? source;
    const finance = (
      <FinanceValue
        cents={cents}
        size='md'
        color={muted ? colors.textMuted : colors.text}
      />
    );
    return resolved ? (
      <MoneySourceProvider source={resolved}>{finance}</MoneySourceProvider>
    ) : (
      finance
    );
  };

  return (
    <Surface variant='outlined' padding='md' style={style}>
      <Pressable
        onPress={onPress}
        disabled={!onPress}
        accessibilityRole={onPress ? 'button' : undefined}
        accessibilityLabel={title}
      >
        <Row
          justify='space-between'
          align='center'
          style={[styles.header, { borderBottomColor: colors.border }]}
        >
          {leading ? <View style={styles.leading}>{leading}</View> : null}
          <AppText variant='label' numberOfLines={2} style={{ flex: 1 }}>
            {title}
          </AppText>
          {value(totalCents)}
        </Row>
      </Pressable>

      {note ? (
        <AppText variant='caption' color='muted' style={styles.note}>
          {note}
        </AppText>
      ) : null}

      {items.length > 0 ? (
        <Stack gap='xs' style={styles.items}>
          {items.map((item) => (
            <Pressable
              key={item.key}
              onPress={item.onPress}
              disabled={!item.onPress}
              accessibilityRole={item.onPress ? 'button' : undefined}
              accessibilityLabel={item.label}
            >
              <Row justify='space-between' align='center' style={styles.itemRow}>
                <Row gap='sm' align='center' style={styles.itemLabel}>
                  <View
                    style={[
                      styles.dot,
                      { backgroundColor: item.color || colors.primary },
                    ]}
                  />
                  <AppText variant='body' numberOfLines={2} style={styles.itemText}>
                    {item.label}
                  </AppText>
                </Row>
                {value(item.cents, item.source, item.muted)}
              </Row>
            </Pressable>
          ))}
        </Stack>
      ) : null}
    </Surface>
  );
};

const styles = StyleSheet.create({
  header: {
    paddingBottom: spacing.sm,
    borderBottomWidth: 1,
    gap: spacing.sm,
  },
  items: {
    marginTop: spacing.sm,
  },
  leading: {
    flexShrink: 0,
  },
  note: {
    marginTop: spacing.xs,
  },
  itemRow: {
    minHeight: 36,
    gap: spacing.sm,
  },
  itemLabel: {
    flex: 1,
    minWidth: 0,
  },
  itemText: {
    flex: 1,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
});
