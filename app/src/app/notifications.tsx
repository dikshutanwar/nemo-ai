import { useEffect, useState } from 'react';
import { ActivityIndicator, Linking, ScrollView, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Group, Row, SettingsHeader } from '@/components/settings/Rows';
import { AppText, Button, Screen } from '@/components/ui';
import { api } from '@/lib/api';
import {
  DEFAULT_PREFS, notificationPermission, notificationsSupported, refreshNotifications, sendTestNotification, type NotifPrefs,
} from '@/lib/notifications';
import { colors, radius, space } from '@/theme';

type Perm = Awaited<ReturnType<typeof notificationPermission>>;

export default function NotificationSettings() {
  const [prefs, setPrefs] = useState<NotifPrefs | null>(null);
  const [perm, setPerm] = useState<Perm>('undetermined');
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    api<{ profile: { notifications?: Partial<NotifPrefs> } }>('/profile')
      .then(({ profile }) => setPrefs({ ...DEFAULT_PREFS, ...profile.notifications }))
      .catch((e) => setError(e.message));
    notificationPermission().then(setPerm);
  }, []);

  const toggle = async (key: keyof NotifPrefs, value: boolean) => {
    if (!prefs) return;
    Haptics.selectionAsync().catch(() => {});
    const next = { ...prefs, [key]: value };
    setPrefs(next);
    try {
      await api('/profile', { method: 'PATCH', body: { notifications: { [key]: value } } });
      refreshNotifications();
    } catch (e: any) { setPrefs(prefs); setError(e.message); }
  };

  const enable = async () => {
    const p = await notificationPermission(true);
    setPerm(p);
    if (p === 'granted') refreshNotifications();
    else Linking.openSettings().catch(() => {});
  };

  const test = async () => {
    await sendTestNotification();
    setSent(true);
  };

  return (
    <Screen edges={['top', 'bottom']}>
      <SettingsHeader title="Notifications" />
      <ScrollView contentContainerStyle={styles.content}>
        {!notificationsSupported ? (
          <Banner icon="phone-portrait-outline" text="Notifications work in the Nemo mobile app. Your choices here are saved and apply on your phone." />
        ) : perm !== 'granted' ? (
          <View style={[styles.banner, { backgroundColor: colors.goldSoft }]}>
            <Ionicons name="notifications-off-outline" size={20} color="#9A6B00" />
            <AppText variant="small" color="#6B4A00" style={{ flex: 1 }}>Notifications are off for Nemo, so reminders can&apos;t reach you.</AppText>
            <Button title="Turn on" size="md" onPress={enable} />
          </View>
        ) : null}

        {error && <AppText color={colors.danger} center>{error}</AppText>}
        {!prefs ? <ActivityIndicator color={colors.teal} /> : (
          <>
            <Group title="Reminders">
              <Row first icon="pie-chart-outline" label="Budget check-ins" sub="Sunday evenings: how much of your budget is left" toggle={prefs.budgetReminders} onToggle={(v) => toggle('budgetReminders', v)} />
              <Row icon="flag-outline" label="Goal nudges" sub="Saturday mornings: how close you are to your next goal" toggle={prefs.goalReminders} onToggle={(v) => toggle('goalReminders', v)} />
            </Group>
            <Group title="Alerts & summaries">
              <Row first icon="warning-outline" label="Spending alerts" sub="When you hit 80% or go over a budget or category limit" toggle={prefs.spendingAlerts} onToggle={(v) => toggle('spendingAlerts', v)} />
              <Row icon="calendar-outline" label="Monthly summary" sub="On the 1st: Nemo's recap of last month" toggle={prefs.monthlySummary} onToggle={(v) => toggle('monthlySummary', v)} />
            </Group>
          </>
        )}

        {notificationsSupported && perm === 'granted' && (
          <View style={{ gap: space.sm }}>
            <Button title={sent ? 'Sent! Check in a few seconds' : 'Send a test notification'} variant="secondary" onPress={test} />
            <AppText variant="small" color={colors.inkMuted} center>Tapping a notification opens the matching screen in Nemo, even if the app was closed.</AppText>
          </View>
        )}
      </ScrollView>
    </Screen>
  );
}

function Banner({ icon, text }: { icon: keyof typeof Ionicons.glyphMap; text: string }) {
  return (
    <View style={[styles.banner, { backgroundColor: colors.tealSoft }]}>
      <Ionicons name={icon} size={20} color={colors.tealDark} />
      <AppText variant="small" color={colors.tealDark} style={{ flex: 1 }}>{text}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: space.lg, gap: space.xl },
  banner: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, borderRadius: radius.md },
});
