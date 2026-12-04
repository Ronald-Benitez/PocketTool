/* eslint-disable @typescript-eslint/no-require-imports */
import * as React from 'react';
import { StyleSheet, View } from 'react-native';
import renderer, { act } from 'react-test-renderer';

import { Surface } from '../primitives/Surface';
import { AppText } from '../primitives/AppText';

jest.mock('../theme/ThemeProvider', () => {
  const { brightBase, buildColorScheme } = require('../theme/colors');
  return {
    useTheme: () => ({
      colors: buildColorScheme(brightBase),
      resolvedMode: 'light',
    }),
  };
});

describe('Surface', () => {
  it('renders an opaque outlined surface with a border and keeps children', () => {
    let tree: renderer.ReactTestRenderer;

    act(() => {
      tree = renderer.create(
        <Surface variant='outlined'>
          <AppText>Outlined content</AppText>
        </Surface>
      );
    });

    const view = tree!.root.findAllByType(View)[0];
    const style = StyleSheet.flatten(view.props.style);

    expect(style.borderWidth).toBe(1);
    expect(style.backgroundColor).toMatch(/^#[0-9A-F]{6}$/);
    expect(JSON.stringify(tree!.toJSON())).toContain('Outlined content');
  });

  it('keeps the flat surface opaque and borderless', () => {
    let tree: renderer.ReactTestRenderer;

    act(() => {
      tree = renderer.create(
        <Surface>
          <AppText>Flat content</AppText>
        </Surface>
      );
    });

    const view = tree!.root.findAllByType(View)[0];
    const style = StyleSheet.flatten(view.props.style);

    expect(style.borderWidth).toBe(0);
    expect(style.backgroundColor).toMatch(/^#[0-9A-F]{6}$/);
    expect(JSON.stringify(tree!.toJSON())).toContain('Flat content');
  });
});
