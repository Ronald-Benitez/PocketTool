import AsyncStorage from '@react-native-async-storage/async-storage';

import type { WidgetSnapshot } from './types';

const STORAGE_KEY = 'widget:snapshot:v1';

export const saveWidgetSnapshot = async (snapshot: WidgetSnapshot) => {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
};

export const loadWidgetSnapshot = async (): Promise<WidgetSnapshot | null> => {
  const raw = await AsyncStorage.getItem(STORAGE_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as WidgetSnapshot;
    return parsed.version === 1 ? parsed : null;
  } catch {
    return null;
  }
};
