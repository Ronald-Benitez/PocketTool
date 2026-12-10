/* eslint-disable @typescript-eslint/no-require-imports */
import AsyncStorage from '@react-native-async-storage/async-storage';

import { createDefaultEnabled } from '@/src/features/normalize';

import {
  DRAWER_HOME_ITEM,
  DRAWER_SECTIONS,
  DRAWER_SYSTEM_ITEMS,
  getDrawerSectionForRoute,
  getVisibleDrawerSections,
} from '../drawer-sections';
import {
  DRAWER_PREFERENCES_KEY,
  useDrawerPreferences,
} from '../drawer-preferences';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

const resetPreferences = () => {
  useDrawerPreferences.setState({
    ready: false,
    defaultSection: 'daily',
    hiddenSections: [],
  });
};

describe('drawer sections', () => {
  it('places every drawer route in exactly one place', () => {
    const routes = [
      DRAWER_HOME_ITEM.route,
      ...DRAWER_SECTIONS.flatMap((section) =>
        section.items.map((item) => item.route)
      ),
      ...DRAWER_SYSTEM_ITEMS.map((item) => item.route),
    ];
    expect(new Set(routes).size).toBe(routes.length);
  });

  it('maps routes to their section', () => {
    expect(getDrawerSectionForRoute('(financials)')).toBe('daily');
    expect(getDrawerSectionForRoute('(budget)')).toBe('planning');
    expect(getDrawerSectionForRoute('(vehicle)')).toBe('modules');
    expect(getDrawerSectionForRoute('(settings)/index')).toBeNull();
    expect(getDrawerSectionForRoute(undefined)).toBeNull();
  });

  it('hides items and whole sections disabled by features', () => {
    const enabled = createDefaultEnabled('essential');
    const sections = getVisibleDrawerSections(enabled, []);
    const ids = sections.map((section) => section.id);

    expect(ids).toContain('daily');
    expect(ids).not.toContain('modules');

    const daily = sections.find((section) => section.id === 'daily');
    expect(daily?.items.map((item) => item.route)).not.toContain('(fixeds)');
  });

  it('removes sections hidden from settings', () => {
    const enabled = createDefaultEnabled('complete');
    const sections = getVisibleDrawerSections(enabled, ['daily']);
    expect(sections.map((section) => section.id)).toEqual([
      'planning',
      'modules',
    ]);
  });
});

describe('drawer preferences store', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    resetPreferences();
  });

  it('starts with daily activity open and everything visible', async () => {
    await useDrawerPreferences.getState().load(true);
    expect(useDrawerPreferences.getState().defaultSection).toBe('daily');
    expect(useDrawerPreferences.getState().hiddenSections).toEqual([]);
  });

  it('persists the default section and un-hides it', async () => {
    await useDrawerPreferences.getState().setSectionHidden('planning', true);
    await useDrawerPreferences.getState().setDefaultSection('planning');

    expect(useDrawerPreferences.getState().defaultSection).toBe('planning');
    expect(useDrawerPreferences.getState().hiddenSections).toEqual([]);

    const stored = JSON.parse(
      (await AsyncStorage.getItem(DRAWER_PREFERENCES_KEY)) ?? '{}'
    );
    expect(stored).toEqual({
      version: 1,
      defaultSection: 'planning',
      hiddenSections: [],
    });
  });

  it('clears the default section when it is hidden', async () => {
    await useDrawerPreferences.getState().setSectionHidden('daily', true);
    expect(useDrawerPreferences.getState().defaultSection).toBeNull();
    expect(useDrawerPreferences.getState().hiddenSections).toEqual(['daily']);
  });

  it('falls back to safe defaults when storage is invalid', async () => {
    await AsyncStorage.setItem(
      DRAWER_PREFERENCES_KEY,
      JSON.stringify({ version: 99, defaultSection: 'nope' })
    );
    await useDrawerPreferences.getState().load(true);
    expect(useDrawerPreferences.getState().defaultSection).toBe('daily');
    expect(useDrawerPreferences.getState().hiddenSections).toEqual([]);
  });
});
