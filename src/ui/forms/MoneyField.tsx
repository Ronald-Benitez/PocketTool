import React, { useEffect, useState } from 'react';
import type { TextInputProps } from 'react-native';

import { centsToInput, parseMoneyToCents } from '@/src/utils';
import { AppText } from '../primitives/AppText';
import { TextField, type TextFieldProps } from './TextField';

export type MoneyFieldProps = Omit<
  TextFieldProps,
  'value' | 'onChangeText' | 'keyboardType'
> & {
  /** Valor en centavos. */
  value: number;
  onChangeCents: (cents: number) => void;
  allowNegative?: boolean;
};

export const MoneyField = ({
  value,
  onChangeCents,
  allowNegative = false,
  placeholder = '0.00',
  disabled = false,
  editable,
  leftIcon,
  inputStyle,
  onFocus,
  onBlur,
  ...rest
}: MoneyFieldProps) => {
  const readOnly = disabled || editable === false;
  const showEmptyForZero = !readOnly && value === 0;
  const [text, setText] = useState(() =>
    showEmptyForZero ? '' : centsToInput(value)
  );
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!focused) {
      setText(value === 0 && !readOnly ? '' : centsToInput(value));
    }
  }, [value, focused, readOnly]);

  const handleChange = (next: string) => {
    const allowed = allowNegative ? /[^0-9.,-]/g : /[^0-9.,]/g;
    const sanitized = next.replace(allowed, '');
    setText(sanitized);
    onChangeCents(parseMoneyToCents(sanitized));
  };

  const handleBlur: NonNullable<TextInputProps['onBlur']> = (event) => {
    const cents = parseMoneyToCents(text);
    setFocused(false);
    setText(cents === 0 && !readOnly ? '' : centsToInput(cents));
    onChangeCents(cents);
    onBlur?.(event);
  };

  return (
    <TextField
      {...rest}
      value={text}
      onChangeText={handleChange}
      keyboardType='decimal-pad'
      placeholder={placeholder}
      selectTextOnFocus={value !== 0}
      disabled={disabled}
      editable={editable}
      leftIcon={leftIcon ?? <AppText color='muted'>$</AppText>}
      inputStyle={[{ textAlign: 'right' }, inputStyle]}
      onFocus={(event) => {
        setFocused(true);
        onFocus?.(event);
      }}
      onBlur={handleBlur}
    />
  );
};
