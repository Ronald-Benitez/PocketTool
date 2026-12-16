import { AppState, Linking, Platform } from 'react-native';
import type * as NotificationsModule from 'expo-notifications';

type NotificationsApi = typeof NotificationsModule;

let cached: NotificationsApi | null | undefined;

/**
 * `expo-notifications` is loaded on demand: a release build without the native
 * module must still boot the rest of the app.
 */
const api = (): NotificationsApi | null => {
  if (Platform.OS !== 'android' && Platform.OS !== 'ios') return null;
  if (cached !== undefined) return cached;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    cached = require('expo-notifications') as NotificationsApi;
  } catch {
    cached = null;
  }
  return cached;
};

export const isNotificationsAvailable = () => api() !== null;

export const REMINDER_CHANNELS = {
  commitments: 'commitments',
  vehicle: 'vehicle',
  manual: 'manual',
  general: 'general',
} as const;

let handlerReady = false;

export const setupNotificationHandler = () => {
  const Notifications = api();
  if (!Notifications || handlerReady) return;
  handlerReady = true;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
};

export type ReminderPermissionState =
  | 'granted'
  | 'denied'
  | 'undetermined'
  | 'unavailable';

export const getReminderPermission = async (): Promise<ReminderPermissionState> => {
  const Notifications = api();
  if (!Notifications) return 'unavailable';
  try {
    const status = await Notifications.getPermissionsAsync();
    if (status.granted) return 'granted';
    if (status.status === 'undetermined') return 'undetermined';
    // Android reports "denied" before the first prompt; canAskAgain decides
    // whether we can still request it.
    return status.canAskAgain === false ? 'denied' : 'undetermined';
  } catch {
    return 'unavailable';
  }
};

export const requestReminderPermission = async () => {
  const Notifications = api();
  if (!Notifications) return 'unavailable' as const;
  await ensureChannels();
  try {
    const status = await Notifications.requestPermissionsAsync({
      ios: { allowAlert: true, allowBadge: false, allowSound: true },
    });
    if (status.granted) return 'granted' as const;
    return status.canAskAgain === false ? ('denied' as const) : ('undetermined' as const);
  } catch {
    return 'unavailable' as const;
  }
};

export const openNotificationSettings = async () => {
  try {
    await Linking.openSettings();
  } catch {
    // The system settings screen may not be available on every device.
  }
};

const channelLabels = {
  commitments: { name: 'Compromisos', description: 'Gastos fijos, financiamientos y tarjetas' },
  vehicle: { name: 'Vehículo', description: 'Mantenimiento y recordatorios del vehículo' },
  manual: { name: 'Recordatorios manuales', description: 'Recordatorios creados por ti' },
  general: { name: 'General', description: 'Avisos de PocketTool' },
};

export const ensureChannels = async () => {
  const Notifications = api();
  if (!Notifications || Platform.OS !== 'android') return;
  try {
    await Promise.all(
      Object.entries(channelLabels).map(([id, labels]) =>
        Notifications.setNotificationChannelAsync(id, {
          name: labels.name,
          description: labels.description,
          importance: 3,
        })
      )
    );
  } catch {
    // Channels are best-effort; scheduling still works on older Android.
  }
};

export const cancelScheduled = async (id: string) => {
  const Notifications = api();
  if (!Notifications) return;
  try {
    await Notifications.cancelScheduledNotificationAsync(id);
  } catch {
    // Nothing to do if the notification was already delivered or removed.
  }
};

export const scheduleReminder = async (item: {
  title: string;
  body: string;
  date: number;
  url: string;
  source: string;
  channelId: string;
}): Promise<string | null> => {
  const Notifications = api();
  if (!Notifications) return null;
  try {
    return await Notifications.scheduleNotificationAsync({
      content: {
        title: item.title,
        body: item.body,
        sound: false,
        data: { url: item.url, source: item.source },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: item.date,
        channelId: item.channelId,
      },
    });
  } catch {
    return null;
  }
};

export const cancelAllReminders = async () => {
  const Notifications = api();
  if (!Notifications) return;
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
  } catch {
    // Ignore cancellations on platforms without notifications.
  }
};

export const scheduleTestNotification = async (title: string, body: string) => {
  const Notifications = api();
  if (!Notifications) return null;
  try {
    return await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        sound: false,
        data: { url: '/(reminders)' },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: 5,
        channelId: REMINDER_CHANNELS.general,
      },
    });
  } catch {
    return null;
  }
};

/**
 * Resolves the deep link of the notification that opened the app, if any.
 * Returns null when there is nothing pending.
 */
export const consumeInitialNotificationUrl = async (): Promise<string | null> => {
  const Notifications = api();
  if (!Notifications) return null;
  try {
    const response = await Notifications.getLastNotificationResponseAsync();
    const url = response?.notification.request.content.data?.url;
    if (!response || typeof url !== 'string') return null;
    Notifications.clearLastNotificationResponse();
    return url;
  } catch {
    return null;
  }
};

export const subscribeNotificationResponses = (
  onUrl: (url: string) => void
) => {
  const Notifications = api();
  if (!Notifications) return () => undefined;
  const subscription = Notifications.addNotificationResponseReceivedListener(
    (response) => {
      const url = response.notification.request.content.data?.url;
      if (typeof url === 'string') onUrl(url);
    }
  );
  return () => subscription.remove();
};

export const subscribeAppActive = (onActive: () => void) => {
  const subscription = AppState.addEventListener('change', (state) => {
    if (state === 'active') onActive();
  });
  return () => subscription.remove();
};
