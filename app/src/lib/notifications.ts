import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { api } from './api';
import { catMeta, formatMoney, monthKey } from './format';
import type { Summary } from './types';

// Local, OS-scheduled notifications: they fire even when the app is closed
// and need no push server. Each carries a `url` that opens the right screen.

export type NotifPrefs = { budgetReminders: boolean; goalReminders: boolean; spendingAlerts: boolean; monthlySummary: boolean };
export const DEFAULT_PREFS: NotifPrefs = { budgetReminders: true, goalReminders: true, spendingAlerts: true, monthlySummary: true };

export const notificationsSupported = Platform.OS !== 'web';
const T = Notifications.SchedulableTriggerInputTypes;

let configured = false;
export async function configureNotifications() {
  if (!notificationsSupported || configured) return;
  configured = true;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
  });
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('reminders', {
      name: 'Reminders & summaries', importance: AndroidImportance.DEFAULT, lightColor: '#2FCDB2',
    });
    await Notifications.setNotificationChannelAsync('alerts', {
      name: 'Spending alerts', importance: AndroidImportance.HIGH, lightColor: '#E2554F', vibrationPattern: [0, 200, 120, 200],
    });
  }
}

export async function notificationPermission(ask = false): Promise<'granted' | 'denied' | 'undetermined' | 'unsupported'> {
  if (!notificationsSupported) return 'unsupported';
  const cur = await Notifications.getPermissionsAsync();
  if (cur.granted || !ask) return cur.granted ? 'granted' : cur.status;
  const res = await Notifications.requestPermissionsAsync();
  return res.granted ? 'granted' : res.status;
}

/** Rebuilds every scheduled reminder from the latest data and preferences. */
export async function syncScheduledNotifications(prefs: NotifPrefs, s: Summary) {
  if (!notificationsSupported) return;
  await configureNotifications();
  if ((await notificationPermission()) !== 'granted') return;
  await Notifications.cancelAllScheduledNotificationsAsync();

  const jobs: Promise<string>[] = [];
  const schedule = (title: string, body: string, url: string, trigger: Notifications.NotificationTriggerInput) =>
    jobs.push(Notifications.scheduleNotificationAsync({ content: { title, body, data: { url } }, trigger }));

  if (prefs.budgetReminders) {
    const b = s.budget;
    schedule(
      'Weekly budget check-in 💰',
      b ? (b.remaining >= 0 ? `${formatMoney(b.remaining)} left of your ${formatMoney(b.total)} budget. Tap to see where it's going.` : `You're ${formatMoney(-b.remaining)} over budget this month. Let's find a fix together.`)
        : 'You haven\'t set a budget this month. It takes 30 seconds with Nemo.',
      b ? '/plan' : `/budget?month=${s.month}`,
      { type: T.WEEKLY, weekday: 1, hour: 19, minute: 0, channelId: 'reminders' }, // Sunday 7pm
    );
  }

  if (prefs.goalReminders) {
    const g = s.goals.find((x) => x.saved < x.target);
    if (g) {
      schedule(
        `${g.emoji || '🎯'} ${g.name}`,
        `${formatMoney(g.target - g.saved)} to go. Even a small top-up this week keeps you moving!`,
        `/goal?id=${g._id}`,
        { type: T.WEEKLY, weekday: 7, hour: 10, minute: 0, channelId: 'reminders' }, // Saturday 10am
      );
    }
  }

  if (prefs.monthlySummary) {
    schedule(
      'Your monthly money summary is ready 📊',
      'See how last month went and what Nemo noticed.',
      `/nemo?q=${encodeURIComponent('Give me a summary of last month')}`,
      { type: T.MONTHLY, day: 1, hour: 9, minute: 0, channelId: 'reminders' },
    );
  }

  if (prefs.spendingAlerts && s.budget && s.budget.total > 0 && s.budget.spent / s.budget.total >= 0.8) {
    schedule(
      s.budget.remaining < 0 ? 'Over budget ⚠️' : 'Budget running low',
      s.budget.remaining < 0 ? `You're ${formatMoney(-s.budget.remaining)} over this month's budget.` : `Only ${formatMoney(s.budget.remaining)} left in this month's budget.`,
      '/home',
      { type: T.DAILY, hour: 20, minute: 30, channelId: 'alerts' },
    );
  }
  await Promise.all(jobs);
}

/** Loads prefs + summary and reschedules. Safe to call often. */
export async function refreshNotifications() {
  if (!notificationsSupported) return;
  try {
    const [{ profile }, summary] = await Promise.all([
      api<{ profile: { notifications?: Partial<NotifPrefs> } }>('/profile'),
      api<Summary>(`/finance/summary?month=${monthKey()}`),
    ]);
    await syncScheduledNotifications({ ...DEFAULT_PREFS, ...profile.notifications }, summary);
  } catch { /* offline: keep existing schedule */ }
}

/**
 * Called after a transaction is saved: fires an immediate alert the first time
 * the month's budget (or a category limit) crosses 80% / 100%.
 */
export async function checkSpendingAlerts(month = monthKey()) {
  if (!notificationsSupported || (await notificationPermission()) !== 'granted') return;
  try {
    const [{ profile }, s] = await Promise.all([
      api<{ profile: { notifications?: Partial<NotifPrefs> } }>('/profile'),
      api<Summary>(`/finance/summary?month=${month}`),
    ]);
    if (profile.notifications?.spendingAlerts === false || !s.budget) return;
    const alerts: { key: string; title: string; body: string }[] = [];
    const r = s.budget.total > 0 ? s.budget.spent / s.budget.total : 0;
    if (r >= 1) alerts.push({ key: `${month}:total:100`, title: 'You\'ve gone over budget ⚠️', body: `${formatMoney(s.budget.spent)} spent of ${formatMoney(s.budget.total)}. Tap to ask Nemo where to cut back.` });
    else if (r >= 0.8) alerts.push({ key: `${month}:total:80`, title: '80% of your budget used', body: `${formatMoney(s.budget.remaining)} left for the rest of the month.` });
    for (const c of s.budget.categories) {
      if (c.limit > 0 && c.spent > c.limit) alerts.push({ key: `${month}:${c.category}:100`, title: 'Category over limit', body: `You've spent ${formatMoney(c.spent)} on ${catMeta(c.category).label.toLowerCase()}, over your ${formatMoney(c.limit)} limit.` });
    }
    const sent = JSON.parse((await AsyncStorage.getItem('nemo.alertsSent')) || '[]') as string[];
    const fresh = alerts.filter((a) => !sent.includes(a.key));
    for (const a of fresh.slice(0, 2)) {
      await Notifications.scheduleNotificationAsync({
        content: { title: a.title, body: a.body, data: { url: `/nemo?q=${encodeURIComponent('Where can I cut back this month?')}` } },
        trigger: null,
      });
    }
    if (fresh.length) await AsyncStorage.setItem('nemo.alertsSent', JSON.stringify([...sent, ...fresh.map((a) => a.key)].slice(-50)));
  } catch { /* non-critical */ }
}

export async function sendTestNotification() {
  await configureNotifications();
  await Notifications.scheduleNotificationAsync({
    content: { title: 'Hi from Nemo! 👋', body: 'Notifications are on. Tap me to open your dashboard.', data: { url: '/home' } },
    trigger: { type: T.TIME_INTERVAL, seconds: 3, channelId: 'reminders' },
  });
}

export async function cancelAllNotifications() {
  if (notificationsSupported) await Notifications.cancelAllScheduledNotificationsAsync();
}
