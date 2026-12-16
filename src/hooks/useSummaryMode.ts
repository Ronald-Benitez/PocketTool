import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';

export type SummaryMode = 'own' | 'total' | 'shared' | 'paid';

const STORAGE_KEY = 'summaryMode';

type SummaryModeStore = {
  mode: SummaryMode;
  loaded: boolean;
  setMode: (mode: SummaryMode) => void;
  load: () => Promise<void>;
};

const isSummaryMode = (value: unknown): value is SummaryMode =>
  value === 'own' || value === 'total' || value === 'shared' || value === 'paid';

export const useSummaryMode = create<SummaryModeStore>((set) => ({
  mode: 'own',
  loaded: false,
  setMode: (mode) => {
    set({ mode });
    AsyncStorage.setItem(STORAGE_KEY, mode).catch(() => {
      // Preferences are optional.
    });
  },
  load: async () => {
    try {
      const stored = await AsyncStorage.getItem(STORAGE_KEY);
      if (isSummaryMode(stored)) set({ mode: stored });
    } catch {
      // Keep the default mode.
    } finally {
      set({ loaded: true });
    }
  },
}));

export const pickSummaryAmount = (
  mode: SummaryMode,
  buckets: { own: number; shared: number; total: number; paid?: number }
) => {
  if (mode === 'total') return buckets.total;
  if (mode === 'shared') return buckets.shared;
  if (mode === 'paid') return buckets.paid ?? 0;
  return buckets.own;
};

type SummaryDisplayItem = {
  effect?: string | null;
  own: number;
  shared: number;
  total: number;
  paid?: number;
  cash?: number;
};

/**
 * Amount shown in summary lists. Transfer types (`=`) never change the
 * balance, but their gross amount must stay visible instead of collapsing to
 * zero in cash mode or when the effect sign is applied.
 */
export const pickSummaryDisplayAmount = (
  mode: SummaryMode,
  item: SummaryDisplayItem,
  cashMode = false
) =>
  item.effect === '='
    ? item.own
    : cashMode
      ? item.cash ?? 0
      : pickSummaryAmount(mode, item);
