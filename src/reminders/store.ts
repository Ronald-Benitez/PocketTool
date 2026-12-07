import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';

import type { ReminderItem } from '@/src/domain/reminders/types';
import type { ReminderScheduleMap } from './reconcile';
import type { ReminderPermissionState } from './notifications';

const SCHEDULE_KEY = 'remindersSchedule';

type ReminderPlanState = {
  items: ReminderItem[];
  schedule: ReminderScheduleMap;
  permission: ReminderPermissionState;
  syncing: boolean;
  lastSyncedAt: number | null;
  setItems: (items: ReminderItem[]) => void;
  setSchedule: (schedule: ReminderScheduleMap) => void;
  setPermission: (permission: ReminderPermissionState) => void;
  setSyncing: (syncing: boolean) => void;
  markSynced: () => void;
  loadSchedule: () => Promise<ReminderScheduleMap>;
  saveSchedule: (schedule: ReminderScheduleMap) => Promise<void>;
};

export const useReminderPlan = create<ReminderPlanState>((set) => ({
  items: [],
  schedule: {},
  permission: 'undetermined',
  syncing: false,
  lastSyncedAt: null,
  setItems: (items) => set({ items }),
  setSchedule: (schedule) => set({ schedule }),
  setPermission: (permission) => set({ permission }),
  setSyncing: (syncing) => set({ syncing }),
  markSynced: () => set({ lastSyncedAt: Date.now() }),
  loadSchedule: async () => {
    try {
      const raw = await AsyncStorage.getItem(SCHEDULE_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      const schedule =
        parsed && typeof parsed === 'object'
          ? (parsed as ReminderScheduleMap)
          : {};
      set({ schedule });
      return schedule;
    } catch {
      return {};
    }
  },
  saveSchedule: async (schedule) => {
    set({ schedule });
    await AsyncStorage.setItem(SCHEDULE_KEY, JSON.stringify(schedule));
  },
}));

export const getReminderPlan = () => useReminderPlan.getState();
