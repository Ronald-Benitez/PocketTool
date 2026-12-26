/* eslint-disable @typescript-eslint/no-require-imports */
import AsyncStorage from '@react-native-async-storage/async-storage';

import { useWidgetSettings } from '../settings';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

const resetStore = () => {
  useWidgetSettings.setState({
    hideAmounts: false,
    primaryMetric: 'consumption',
    secondaryMetric: 'expenses',
    summaryQuickAdd: 'form',
    shoppingFilter: 'all',
    textScale: 'auto',
    loaded: false,
  });
};

describe('widget settings store', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    resetStore();
  });

  it('defaults the summary New action to the base form', async () => {
    await useWidgetSettings.getState().load();
    expect(useWidgetSettings.getState().summaryQuickAdd).toBe('form');
  });

  it('persists and reloads the summary quick capture choice', async () => {
    await useWidgetSettings.getState().setSummaryQuickAdd('capture');
    expect(await AsyncStorage.getItem('widgetsSummaryQuickAdd')).toBe('capture');

    resetStore();
    await useWidgetSettings.getState().load();
    expect(useWidgetSettings.getState().summaryQuickAdd).toBe('capture');
  });

  it('ignores invalid stored summary quick add values', async () => {
    await AsyncStorage.setItem('widgetsSummaryQuickAdd', 'unknown');
    await useWidgetSettings.getState().load();
    expect(useWidgetSettings.getState().summaryQuickAdd).toBe('form');
  });
});
