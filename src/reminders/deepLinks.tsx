import { router } from 'expo-router';
import { useEffect } from 'react';

import {
  consumeInitialNotificationUrl,
  subscribeNotificationResponses,
} from './notifications';

/**
 * Opens the deep link carried by a reminder notification, both on cold start
 * and while the app is running. The router is ready when this mounts inside the
 * feature shell.
 */
export const ReminderDeepLinks = () => {
  useEffect(() => {
    let active = true;

    void consumeInitialNotificationUrl().then((url) => {
      if (active && url) router.push(url as never);
    });

    const unsubscribe = subscribeNotificationResponses((url) => {
      router.push(url as never);
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  return null;
};

export default ReminderDeepLinks;
