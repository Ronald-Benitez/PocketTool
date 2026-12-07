import { Platform } from 'react-native';
import { requireNativeModule } from 'expo-modules-core';

import type { WidgetSnapshot } from './types';

type PocketWidgetsNativeModule = {
  updateWidgets: (json: string) => void;
  refreshWidgets: () => void;
  getStatus: () => Promise<{ updatedAt: number | null; version: number | null }>;
};

let cached: PocketWidgetsNativeModule | null | undefined;

const module = (): PocketWidgetsNativeModule | null => {
  if (Platform.OS !== 'android') return null;
  if (cached !== undefined) return cached;
  try {
    cached = requireNativeModule<PocketWidgetsNativeModule>('PocketWidgets');
  } catch {
    cached = null;
  }
  return cached;
};

export const isWidgetModuleAvailable = () => module() !== null;

export const updateNativeWidgets = (snapshot: WidgetSnapshot) => {
  module()?.updateWidgets(JSON.stringify(snapshot));
};

export const refreshNativeWidgets = () => {
  module()?.refreshWidgets();
};

export const getNativeWidgetStatus = async () => {
  const native = module();
  if (!native) return { updatedAt: null, version: null };
  return native.getStatus();
};
