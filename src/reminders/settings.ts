import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';

import type { ReminderSourceId } from '@/src/domain/reminders/types';
import {
  DEFAULT_REMINDER_SETTINGS,
  normalizeReminderSettings,
  type ReminderSettings,
  type ReminderSourceSettings,
} from './normalize';

const SETTINGS_KEY = 'remindersSettings';

export type { ReminderSettings, ReminderSourceSettings };

type ReminderSettingsState = {
  settings: ReminderSettings;
  loaded: boolean;
  load: () => Promise<ReminderSettings>;
  save: (next: ReminderSettings) => Promise<void>;
  patch: (partial: Partial<ReminderSettings>) => Promise<ReminderSettings>;
  setSource: (
    id: ReminderSourceId,
    partial: Partial<ReminderSourceSettings>
  ) => Promise<ReminderSettings>;
};

export const useReminderSettings = create<ReminderSettingsState>((set, get) => ({
  settings: DEFAULT_REMINDER_SETTINGS,
  loaded: false,
  load: async () => {
    try {
      const raw = await AsyncStorage.getItem(SETTINGS_KEY);
      const parsed = raw ? JSON.parse(raw) : null;
      const settings = normalizeReminderSettings(parsed);
      set({ settings, loaded: true });
      return settings;
    } catch {
      set({ loaded: true });
      return get().settings;
    }
  },
  save: async (next) => {
    const normalized = normalizeReminderSettings(next);
    set({ settings: normalized });
    await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(normalized));
  },
  patch: async (partial) => {
    const next = normalizeReminderSettings({ ...get().settings, ...partial });
    await get().save(next);
    return next;
  },
  setSource: async (id, partial) => {
    const current = get().settings;
    const next = normalizeReminderSettings({
      ...current,
      sources: {
        ...current.sources,
        [id]: { ...current.sources[id], ...partial },
      },
    });
    await get().save(next);
    return next;
  },
}));

export const getReminderSettings = () => useReminderSettings.getState().settings;
