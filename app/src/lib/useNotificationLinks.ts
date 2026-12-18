import { useEffect } from 'react';
import { type Href, router } from 'expo-router';
import * as Notifications from 'expo-notifications';
import { notificationsSupported } from './notifications';

const open = (r: Notifications.NotificationResponse | null) => {
  const url = r?.notification.request.content.data?.url;
  if (typeof url !== 'string') return;
  // let the splash/auth redirect settle first on a cold start
  setTimeout(() => router.push(url as Href), 600);
};

/** Opens the screen a notification points at, whether the app was running or not. */
export function useNotificationLinks() {
  useEffect(() => {
    if (!notificationsSupported) return;
    let handledCold = false;
    Notifications.getLastNotificationResponseAsync().then((r) => {
      if (handledCold || !r) return;
      handledCold = true;
      Notifications.clearLastNotificationResponse();
      setTimeout(() => open(r), 2600); // after the animated splash
    });
    const sub = Notifications.addNotificationResponseReceivedListener((r) => { handledCold = true; open(r); });
    return () => sub.remove();
  }, []);
}
