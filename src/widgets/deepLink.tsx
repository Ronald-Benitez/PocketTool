import { useEffect } from 'react';
import { Linking } from 'react-native';

import { refreshWidgets } from './sync';

const REFRESH_PATTERN = /[?&]refresh=1/;

/**
 * The widgets expose a refresh target that opens the app with `refresh=1`.
 * Receiving it (cold start or foreground) republishes the snapshot so the
 * native widgets can read fresh data.
 */
export const WidgetRefreshLink = () => {
  useEffect(() => {
    const handle = (url: string | null | undefined) => {
      if (!url) return;
      if (!url.includes('widgets') || !REFRESH_PATTERN.test(url)) return;
      refreshWidgets();
    };

    void Linking.getInitialURL().then(handle);
    const subscription = Linking.addEventListener('url', ({ url }) => handle(url));

    return () => subscription.remove();
  }, []);

  return null;
};

export default WidgetRefreshLink;
