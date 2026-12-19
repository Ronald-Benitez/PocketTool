import React, { useId } from 'react';
import { MaterialIcons } from '@expo/vector-icons';
import {
  ClipPath,
  Defs,
  G,
  Image as SvgImage,
  Rect,
  Text as SvgText,
} from 'react-native-svg';

import {
  isMaterialIconName,
  type CategoryIconSource,
} from '@/src/components/catalogs/categories/CategoryIcon';
import { categoryImageExists, categoryImagePath } from '@/src/db/categoryIcons';
import {
  resolveCategoryIcon,
  type CategoryIconKind,
} from '@/src/domain/categories/icons';
import { ellipsize } from '@/src/ui/charts/format';
import { useTheme } from '@/src/ui/theme/ThemeProvider';

export type CategoryXAxisLabelProps = {
  /** Category behind the X label; absent for "Others" or uncategorized rows. */
  category?: CategoryIconSource | null;
  /** X label already formatted by the chart frame. */
  text: string;
  x: number;
  y: number;
  /** Degrees the default text label would rotate; icons stay upright. */
  rotation: number;
};

const ICON_SIZE = 11;

/**
 * X axis label for the top-category chart. It mirrors the default text label
 * for "Others", uncategorized rows and invalid presets, and draws the resolved
 * category icon (emoji, MaterialIcons glyph or local image) otherwise.
 */
export const CategoryXAxisLabel = ({
  category,
  text,
  x,
  y,
  rotation,
}: CategoryXAxisLabelProps) => {
  const { colors } = useTheme();
  const rawId = useId();
  const clipId = `category-axis-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;

  const name = category?.category_name ?? '';
  const kind = (category?.icon_kind as CategoryIconKind) ?? 'none';
  const resolved = category
    ? resolveCategoryIcon(
        {
          kind,
          value: category.icon_value ?? null,
          color: category.icon_color ?? null,
          category_name: name,
        },
        categoryImageExists
      )
    : null;

  const defaultLabel = (
    <SvgText
      x={x}
      y={y}
      fill={colors.textMuted}
      fontSize={9}
      textAnchor={rotation ? 'end' : 'middle'}
      rotation={rotation}
      originX={x}
      originY={y}
    >
      {ellipsize(text, rotation ? 12 : 10)}
    </SvgText>
  );

  if (!category || !resolved) return defaultLabel;

  if (kind === 'preset') {
    if (resolved.kind !== 'preset' || !isMaterialIconName(resolved.name)) {
      return defaultLabel;
    }
    const glyph = MaterialIcons.glyphMap[resolved.name];
    return (
      <SvgText
        x={x}
        y={y}
        fill={resolved.color ?? colors.primary}
        fontSize={ICON_SIZE}
        textAnchor='middle'
        fontFamily={MaterialIcons.getFontFamily()}
      >
        {String.fromCodePoint(Number(glyph))}
      </SvgText>
    );
  }

  if (resolved.kind === 'emoji') {
    return (
      <SvgText x={x} y={y} fontSize={ICON_SIZE} textAnchor='middle'>
        {resolved.emoji}
      </SvgText>
    );
  }

  if (resolved.kind === 'image') {
    const left = x - ICON_SIZE / 2;
    const top = y - ICON_SIZE + 1;
    return (
      <G>
        <Defs>
          <ClipPath id={clipId}>
            <Rect
              x={left}
              y={top}
              width={ICON_SIZE}
              height={ICON_SIZE}
              rx={2.5}
            />
          </ClipPath>
        </Defs>
        <G clipPath={`url(#${clipId})`}>
          <SvgImage
            href={categoryImagePath(resolved.file)}
            x={left}
            y={top}
            width={ICON_SIZE}
            height={ICON_SIZE}
            preserveAspectRatio='xMidYMid slice'
          />
        </G>
      </G>
    );
  }

  if (resolved.kind === 'fallback') {
    return (
      <SvgText
        x={x}
        y={y}
        fill={colors.textMuted}
        fontSize={9}
        textAnchor='middle'
      >
        {resolved.label}
      </SvgText>
    );
  }

  return defaultLabel;
};
