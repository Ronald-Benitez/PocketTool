/* eslint-disable @typescript-eslint/no-require-imports */
import * as React from 'react';
import { TextInput } from 'react-native';
import renderer, { act } from 'react-test-renderer';

import { MoneyField } from '../forms/MoneyField';

jest.mock('@/src/lang/LanguageContext', () => ({
  useLanguage: () => ({
    language: 'en',
    t: (key: string) => key,
  }),
}));

jest.mock('../theme/ThemeProvider', () => {
  const { brightBase, buildColorScheme } = require('../theme/colors');
  return {
    useTheme: () => ({
      colors: buildColorScheme(brightBase),
      resolvedMode: 'light',
    }),
  };
});

const getInput = (tree: renderer.ReactTestRenderer) =>
  tree.root.findByType(TextInput);

describe('MoneyField', () => {
  it('starts empty for zero and shows the expected placeholder', () => {
    let tree: renderer.ReactTestRenderer;

    act(() => {
      tree = renderer.create(<MoneyField value={0} onChangeCents={() => {}} />);
    });

    const input = getInput(tree!);
    expect(input.props.value).toBe('');
    expect(input.props.placeholder).toBe('0.00');
    expect(input.props.selectTextOnFocus).toBe(false);
  });

  it('shows and selects an existing amount when it is not zero', () => {
    let tree: renderer.ReactTestRenderer;

    act(() => {
      tree = renderer.create(
        <MoneyField value={1250} onChangeCents={() => {}} />
      );
    });

    const input = getInput(tree!);
    expect(input.props.value).toBe('12.50');
    expect(input.props.selectTextOnFocus).toBe(true);
  });

  it('keeps 0.00 visible for a disabled field', () => {
    let tree: renderer.ReactTestRenderer;

    act(() => {
      tree = renderer.create(
        <MoneyField value={0} onChangeCents={() => {}} disabled />
      );
    });

    expect(getInput(tree!).props.value).toBe('0.00');
  });

  it('formats the amount on blur and clears zero again', () => {
    const Harness = () => {
      const [cents, setCents] = React.useState(0);
      return <MoneyField value={cents} onChangeCents={setCents} />;
    };

    let tree: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(<Harness />);
    });

    act(() => {
      getInput(tree!).props.onFocus({});
      getInput(tree!).props.onChangeText('1');
    });
    expect(getInput(tree!).props.value).toBe('1');

    act(() => {
      getInput(tree!).props.onBlur({});
    });
    expect(getInput(tree!).props.value).toBe('1.00');

    act(() => {
      getInput(tree!).props.onFocus({});
      getInput(tree!).props.onChangeText('');
    });
    act(() => {
      getInput(tree!).props.onBlur({});
    });
    expect(getInput(tree!).props.value).toBe('');
  });
});
