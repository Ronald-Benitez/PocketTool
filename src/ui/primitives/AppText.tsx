import React, { useMemo } from 'react';
import { Text, type TextProps, type TextStyle } from 'react-native';

import type { ThemeColorTokens } from '@/src/interfaces/colors';
import { findMoneyMatches } from '@/src/utils/moneyText';
import { useTheme } from '../theme/ThemeProvider';
import { typography, type Typography } from '../theme/tokens';
import { useMoneyCapture } from '../money/MoneyCaptureContext';

const TEXT_COLORS = {
  default: 'text',
  muted: 'textMuted',
  disabled: 'textDisabled',
  inverse: 'textInverse',
  primary: 'primary',
  link: 'link',
  danger: 'danger',
  success: 'success',
  warning: 'warning',
  info: 'info',
  income: 'income',
  expense: 'expense',
  onPrimary: 'onPrimary',
} satisfies Record<string, keyof ThemeColorTokens>;

export type TextColor = keyof typeof TEXT_COLORS;

export type AppTextProps = TextProps & {
  variant?: Typography;
  color?: TextColor;
  align?: TextStyle['textAlign'];
  weight?: TextStyle['fontWeight'];
  /** Set to false to opt out of long-press money capture for this text. */
  moneyCapture?: boolean;
};

export const AppText = ({
  variant = 'body',
  color = 'default',
  align,
  weight,
  moneyCapture = true,
  style,
  children,
  onLongPress,
  ...rest
}: AppTextProps) => {
  const { colors } = useTheme();
  const { enabled, handler, source } = useMoneyCapture();
  const text = useMemo(() => {
    const flatten = (node: React.ReactNode): string => {
      if (typeof node === 'string' || typeof node === 'number') {
        return String(node);
      }
      if (Array.isArray(node)) return node.map(flatten).join('');
      return '';
    };
    return flatten(children);
  }, [children]);

  const matches = useMemo(() => {
    if (!enabled || !handler || !moneyCapture || onLongPress || !text) return [];
    return findMoneyMatches(text);
  }, [enabled, handler, moneyCapture, onLongPress, text]);

  const handleLongPress =
    matches.length > 0
      ? (event: Parameters<NonNullable<TextProps['onLongPress']>>[0]) => {
          event?.stopPropagation?.();
          handler?.(matches, source);
        }
      : onLongPress;

  return (
    <Text
      {...rest}
      onLongPress={handleLongPress}
      style={[
        typography[variant],
        { color: colors[TEXT_COLORS[color]] },
        align ? { textAlign: align } : null,
        weight ? { fontWeight: weight } : null,
        style,
      ]}
    >
      {children}
    </Text>
  );
};
