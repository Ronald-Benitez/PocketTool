import React from 'react';

import { Button } from '@/src/ui/actions/Button';
import { Row } from '@/src/ui/primitives/Stack';

export type ChoiceOption<T extends string> = {
  value: T;
  label: string;
};

type ChoiceRowProps<T extends string> = {
  options: ChoiceOption<T>[];
  value: T;
  onChange: (value: T) => void;
  disabled?: boolean;
};

/** Compact chip row used to switch between sibling views inside a tab. */
export const ChoiceRow = <T extends string>({
  options,
  value,
  onChange,
  disabled = false,
}: ChoiceRowProps<T>) => (
  <Row gap='xs' wrap>
    {options.map((option) => (
      <Button
        key={option.value}
        label={option.label}
        size='sm'
        variant={value === option.value ? 'primary' : 'outline'}
        disabled={disabled}
        onPress={() => onChange(option.value)}
      />
    ))}
  </Row>
);
