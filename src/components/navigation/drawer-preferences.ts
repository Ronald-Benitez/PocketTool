import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';

import {
  DEFAULT_OPEN_SECTION_ID,
  isDrawerSectionId,
  type DrawerSectionId,
} from './drawer-sections';

export const DRAWER_PREFERENCES_KEY = 'drawerPreferences';

export type DrawerDefaultSection = DrawerSectionId | null;

type StoredDrawerPreferences = {
  version?: unknown;
  defaultSection?: unknown;
  hiddenSections?: unknown;
};

export type DrawerPreferencesState = {
  ready: boolean;
  defaultSection: DrawerDefaultSection;
  hiddenSections: DrawerSectionId[];
  load: (force?: boolean) => Promise<void>;
  setDefaultSection: (section: DrawerDefaultSection) => Promise<void>;
  setSectionHidden: (section: DrawerSectionId, hidden: boolean) => Promise<void>;
  reset: () => Promise<void>;
};

const parseDefaultSection = (value: unknown): DrawerDefaultSection => {
  if (value === null) return null;
  return isDrawerSectionId(value) ? value : DEFAULT_OPEN_SECTION_ID;
};

const parseHiddenSections = (value: unknown): DrawerSectionId[] => {
  if (!Array.isArray(value)) return [];
  const parsed = value.filter(isDrawerSectionId);
  return Array.from(new Set(parsed));
};

const parseStored = (
  raw: string | null
): Pick<DrawerPreferencesState, 'defaultSection' | 'hiddenSections'> | null => {
  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw) as StoredDrawerPreferences;
    if (parsed.version !== 1) return null;

    const defaultSection = parseDefaultSection(parsed.defaultSection);
    const hiddenSections = parseHiddenSections(parsed.hiddenSections);

    return {
      defaultSection:
        defaultSection && hiddenSections.includes(defaultSection)
          ? null
          : defaultSection,
      hiddenSections,
    };
  } catch {
    return null;
  }
};

const persist = async (
  defaultSection: DrawerDefaultSection,
  hiddenSections: DrawerSectionId[]
) => {
  try {
    await AsyncStorage.setItem(
      DRAWER_PREFERENCES_KEY,
      JSON.stringify({ version: 1, defaultSection, hiddenSections })
    );
  } catch (error) {
    if (__DEV__) console.warn('[drawer] persist failed', error);
  }
};

let initializing: Promise<void> | null = null;

export const useDrawerPreferences = create<DrawerPreferencesState>((set, get) => ({
  ready: false,
  defaultSection: DEFAULT_OPEN_SECTION_ID,
  hiddenSections: [],

  load: async (force = false) => {
    if (!force && get().ready) return;
    if (!force && initializing) return initializing;

    initializing = (async () => {
      try {
        const raw = await AsyncStorage.getItem(DRAWER_PREFERENCES_KEY);
        const parsed = parseStored(raw);
        set({
          ready: true,
          defaultSection: parsed?.defaultSection ?? DEFAULT_OPEN_SECTION_ID,
          hiddenSections: parsed?.hiddenSections ?? [],
        });
      } catch (error) {
        if (__DEV__) console.warn('[drawer] load failed', error);
        set({
          ready: true,
          defaultSection: DEFAULT_OPEN_SECTION_ID,
          hiddenSections: [],
        });
      } finally {
        initializing = null;
      }
    })();

    return initializing;
  },

  setDefaultSection: async (section) => {
    const hiddenSections =
      section === null
        ? get().hiddenSections
        : get().hiddenSections.filter((id) => id !== section);

    set({ ready: true, defaultSection: section, hiddenSections });
    await persist(section, hiddenSections);
  },

  setSectionHidden: async (section, hidden) => {
    const hiddenSections = hidden
      ? Array.from(new Set([...get().hiddenSections, section]))
      : get().hiddenSections.filter((id) => id !== section);

    const defaultSection =
      hidden && get().defaultSection === section ? null : get().defaultSection;

    set({ ready: true, defaultSection, hiddenSections });
    await persist(defaultSection, hiddenSections);
  },

  reset: async () => {
    set({
      ready: true,
      defaultSection: DEFAULT_OPEN_SECTION_ID,
      hiddenSections: [],
    });
    await persist(DEFAULT_OPEN_SECTION_ID, []);
  },
}));
