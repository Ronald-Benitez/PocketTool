import React from 'react';
import {
  Pressable,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';

import { AppText } from '@/src/ui/primitives/AppText';
import { withAlpha } from '@/src/ui/theme/color';
import { useTheme } from '@/src/ui/theme/ThemeProvider';
import { radii, spacing } from '@/src/ui/theme/tokens';

export type CaptureChipProps = {
  label: string;
  value: string;
  onPress: () => void;
  icon?: React.ComponentProps<typeof MaterialIcons>['name'];
  warning?: boolean;
  placeholder?: boolean;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
};

export const CaptureChip = ({
  label,
  value,
  onPress,
  icon = 'expand-more',
  warning = false,
  placeholder = false,
  accessibilityLabel,
  style,
}: CaptureChipProps) => {
  const { colors } = useTheme();
  const valueColor = warning
    ? colors.warning
    : placeholder
      ? colors.textMuted
      : colors.text;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole='button'
      accessibilityLabel={accessibilityLabel ?? `${label}: ${value}`}
      style={({ pressed }) => [
        styles.chip,
        {
          backgroundColor: warning
            ? withAlpha(colors.warning, 0.08)
            : colors.surface,
          borderColor: warning ? colors.warning : colors.border,
          opacity: pressed ? 0.75 : 1,
        },
        style,
      ]}
    >
      <AppText variant='caption' color='muted' numberOfLines={1}>
        {label}
      </AppText>
      <View style={styles.valueRow}>
        <AppText
          variant='label'
          numberOfLines={1}
          style={[styles.value, { color: valueColor }]}
        >
          {value}
        </AppText>
        <MaterialIcons
          name={icon}
          size={16}
          color={warning ? colors.warning : colors.textMuted}
        />
      </View>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  chip: {
    flexGrow: 1,
    flexBasis: '47%',
    minWidth: 130,
    minHeight: 56,
    borderWidth: 1,
    borderRadius: radii.lg,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: spacing.sm,
    gap: 2,
  },
  valueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  value: {
    flex: 1,
  },
});
