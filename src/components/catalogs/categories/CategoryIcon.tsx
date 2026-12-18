import React, { useMemo } from 'react';
import {
  Image,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';

import { categoryImageExists, categoryImagePath } from '@/src/db/categoryIcons';
import {
  firstGrapheme,
  resolveCategoryIcon,
  type CategoryIconKind,
} from '@/src/domain/categories/icons';
import { AppText } from '@/src/ui/primitives/AppText';
import { withAlpha } from '@/src/ui/theme/color';
import { useTheme } from '@/src/ui/theme/ThemeProvider';

/** Any row that carries the icon columns, with or without the full Category shape. */
export type CategoryIconSource = {
  category_name?: string | null;
  icon_kind?: string | null;
  icon_value?: string | null;
  icon_color?: string | null;
};

export type CategoryIconSize = 'sm' | 'md' | 'lg';

export type CategoryIconProps = {
  category?: CategoryIconSource | null;
  size?: CategoryIconSize;
  /** Preview URI for an image that was picked but is not saved yet. */
  imageUri?: string;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
};

const SIZES = {
  sm: { box: 24, radius: 6, glyph: 14, emoji: 12, letter: 12 },
  md: { box: 32, radius: 8, glyph: 18, emoji: 14, letter: 14 },
  lg: { box: 44, radius: 12, glyph: 22, emoji: 20, letter: 18 },
} as const;

export const isMaterialIconName = (
  name: string
): name is keyof typeof MaterialIcons.glyphMap => name in MaterialIcons.glyphMap;

/**
 * Square badge with a tinted background and the category glyph at full color.
 * Presets are validated against the font glyph map; unknown presets, empty
 * emojis and missing image files fall back to the first letter of the name.
 */
export const CategoryIcon = ({
  category,
  size = 'md',
  imageUri,
  style,
  accessibilityLabel,
}: CategoryIconProps) => {
  const { colors } = useTheme();
  const dimensions = SIZES[size];
  const name = category?.category_name ?? '';
  const kind = (category?.icon_kind as CategoryIconKind) ?? 'none';

  const resolved = useMemo(() => {
    // A picked image is shown before it is copied to the icons directory, so
    // the on-disk existence check does not apply to it.
    if (kind === 'image' && imageUri) {
      return { kind: 'image', file: category?.icon_value ?? '' } as const;
    }
    return resolveCategoryIcon(
      {
        kind,
        value: category?.icon_value ?? null,
        color: category?.icon_color ?? null,
        category_name: name,
      },
      categoryImageExists
    );
  }, [kind, category?.icon_value, category?.icon_color, name, imageUri]);

  const presetName =
    resolved.kind === 'preset' && isMaterialIconName(resolved.name)
      ? resolved.name
      : null;
  const tint =
    resolved.kind === 'preset' || resolved.kind === 'emoji'
      ? resolved.color ?? colors.primary
      : colors.textMuted;
  const background =
    resolved.kind === 'preset' || resolved.kind === 'emoji'
      ? withAlpha(tint, 0.15)
      : colors.surfaceMuted;

  return (
    <View
      accessible={Boolean(accessibilityLabel)}
      accessibilityRole={accessibilityLabel ? 'image' : undefined}
      accessibilityLabel={accessibilityLabel}
      style={[
        styles.badge,
        {
          width: dimensions.box,
          height: dimensions.box,
          borderRadius: dimensions.radius,
          backgroundColor: background,
        },
        style,
      ]}
    >
      {resolved.kind === 'image' ? (
        <Image
          source={{ uri: imageUri ?? categoryImagePath(resolved.file) }}
          resizeMode='cover'
          style={styles.image}
        />
      ) : resolved.kind === 'emoji' ? (
        <AppText
          moneyCapture={false}
          numberOfLines={1}
          style={{
            fontSize: dimensions.emoji,
            lineHeight: dimensions.box,
            color: tint,
          }}
        >
          {resolved.emoji}
        </AppText>
      ) : presetName ? (
        <MaterialIcons
          name={presetName}
          size={dimensions.glyph}
          color={tint}
        />
      ) : (
        <AppText
          moneyCapture={false}
          weight='600'
          numberOfLines={1}
          style={{ fontSize: dimensions.letter, color: colors.textMuted }}
        >
          {resolved.kind === 'fallback' ? resolved.label : firstGrapheme(name)}
        </AppText>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  badge: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  image: {
    width: '100%',
    height: '100%',
  },
});
