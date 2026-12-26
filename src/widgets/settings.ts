import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';

import type {
  ShoppingWidgetFilter,
  WidgetSummaryMetric,
  WidgetSummaryQuickAdd,
  WidgetTextScale,
} from './types';

const HIDE_AMOUNTS_KEY = 'widgetsHideAmounts';
const PRIMARY_METRIC_KEY = 'widgetsSummaryPrimary';
const SECONDARY_METRIC_KEY = 'widgetsSummarySecondary';
const SUMMARY_QUICK_ADD_KEY = 'widgetsSummaryQuickAdd';
const SHOPPING_FILTER_KEY = 'widgetsShoppingFilter';
const TEXT_SCALE_KEY = 'widgetsTextScale';

export const DEFAULT_PRIMARY_METRIC: WidgetSummaryMetric = 'consumption';
export const DEFAULT_SECONDARY_METRIC: WidgetSummaryMetric = 'expenses';
export const DEFAULT_SUMMARY_QUICK_ADD: WidgetSummaryQuickAdd = 'form';
export const DEFAULT_SHOPPING_FILTER: ShoppingWidgetFilter = 'all';
export const DEFAULT_TEXT_SCALE: WidgetTextScale = 'auto';

const METRICS: WidgetSummaryMetric[] = [
  'consumption',
  'cash',
  'total',
  'shared',
  'paid',
  'expenses',
  'income',
];

const SHOPPING_FILTERS: ShoppingWidgetFilter[] = ['all', 'open', 'closed'];
const TEXT_SCALES: WidgetTextScale[] = ['auto', 'normal', 'large'];

const isMetric = (value: unknown): value is WidgetSummaryMetric =>
  typeof value === 'string' && METRICS.includes(value as WidgetSummaryMetric);

const isSummaryQuickAdd = (value: unknown): value is WidgetSummaryQuickAdd =>
  value === 'form' || value === 'capture';

const isShoppingFilter = (value: unknown): value is ShoppingWidgetFilter =>
  typeof value === 'string' &&
  SHOPPING_FILTERS.includes(value as ShoppingWidgetFilter);

const isTextScale = (value: unknown): value is WidgetTextScale =>
  typeof value === 'string' && TEXT_SCALES.includes(value as WidgetTextScale);

type WidgetSettingsState = {
  hideAmounts: boolean;
  primaryMetric: WidgetSummaryMetric;
  secondaryMetric: WidgetSummaryMetric;
  summaryQuickAdd: WidgetSummaryQuickAdd;
  shoppingFilter: ShoppingWidgetFilter;
  textScale: WidgetTextScale;
  loaded: boolean;
  load: () => Promise<void>;
  setHideAmounts: (value: boolean) => Promise<void>;
  setPrimaryMetric: (value: WidgetSummaryMetric) => Promise<void>;
  setSecondaryMetric: (value: WidgetSummaryMetric) => Promise<void>;
  setSummaryQuickAdd: (value: WidgetSummaryQuickAdd) => Promise<void>;
  setShoppingFilter: (value: ShoppingWidgetFilter) => Promise<void>;
  setTextScale: (value: WidgetTextScale) => Promise<void>;
};

export const useWidgetSettings = create<WidgetSettingsState>((set) => ({
  hideAmounts: false,
  primaryMetric: DEFAULT_PRIMARY_METRIC,
  secondaryMetric: DEFAULT_SECONDARY_METRIC,
  summaryQuickAdd: DEFAULT_SUMMARY_QUICK_ADD,
  shoppingFilter: DEFAULT_SHOPPING_FILTER,
  textScale: DEFAULT_TEXT_SCALE,
  loaded: false,
  load: async () => {
    try {
      const [hide, primary, secondary, summaryQuickAdd, shopping, textScale] =
        await Promise.all([
          AsyncStorage.getItem(HIDE_AMOUNTS_KEY),
          AsyncStorage.getItem(PRIMARY_METRIC_KEY),
          AsyncStorage.getItem(SECONDARY_METRIC_KEY),
          AsyncStorage.getItem(SUMMARY_QUICK_ADD_KEY),
          AsyncStorage.getItem(SHOPPING_FILTER_KEY),
          AsyncStorage.getItem(TEXT_SCALE_KEY),
        ]);
      set({
        hideAmounts: hide === 'true',
        primaryMetric: isMetric(primary) ? primary : DEFAULT_PRIMARY_METRIC,
        secondaryMetric: isMetric(secondary)
          ? secondary
          : DEFAULT_SECONDARY_METRIC,
        summaryQuickAdd: isSummaryQuickAdd(summaryQuickAdd)
          ? summaryQuickAdd
          : DEFAULT_SUMMARY_QUICK_ADD,
        shoppingFilter: isShoppingFilter(shopping)
          ? shopping
          : DEFAULT_SHOPPING_FILTER,
        textScale: isTextScale(textScale) ? textScale : DEFAULT_TEXT_SCALE,
        loaded: true,
      });
    } catch {
      set({ loaded: true });
    }
  },
  setHideAmounts: async (value) => {
    set({ hideAmounts: value });
    await AsyncStorage.setItem(HIDE_AMOUNTS_KEY, value ? 'true' : 'false');
  },
  setPrimaryMetric: async (value) => {
    set({ primaryMetric: value });
    await AsyncStorage.setItem(PRIMARY_METRIC_KEY, value);
  },
  setSecondaryMetric: async (value) => {
    set({ secondaryMetric: value });
    await AsyncStorage.setItem(SECONDARY_METRIC_KEY, value);
  },
  setSummaryQuickAdd: async (value) => {
    const next = isSummaryQuickAdd(value) ? value : DEFAULT_SUMMARY_QUICK_ADD;
    set({ summaryQuickAdd: next });
    await AsyncStorage.setItem(SUMMARY_QUICK_ADD_KEY, next);
  },
  setShoppingFilter: async (value) => {
    set({ shoppingFilter: value });
    await AsyncStorage.setItem(SHOPPING_FILTER_KEY, value);
  },
  setTextScale: async (value) => {
    set({ textScale: value });
    await AsyncStorage.setItem(TEXT_SCALE_KEY, value);
  },
}));

export const getWidgetHideAmounts = () => useWidgetSettings.getState().hideAmounts;
