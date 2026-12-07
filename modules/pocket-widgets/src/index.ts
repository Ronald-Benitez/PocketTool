import { requireNativeModule } from 'expo-modules-core';

export type PocketWidgetsModule = {
  updateWidgets: (json: string) => void;
  refreshWidgets: () => void;
  getStatus: () => Promise<{ updatedAt: number | null; version: number | null }>;
};

export default requireNativeModule<PocketWidgetsModule>('PocketWidgets');
