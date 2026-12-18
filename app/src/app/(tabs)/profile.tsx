import { ScrollView, StyleSheet, View } from 'react-native';
import { type Href, router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import Constants from 'expo-constants';
import { Nemo } from '@/components/nemo/Nemo';
import { Group, Row } from '@/components/settings/Rows';
import { confirm } from '@/components/finance/ModalShell';
import { AppText, Card } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { cancelAllNotifications } from '@/lib/notifications';
import { colors, space } from '@/theme';

export default function Profile() {
  const { user, signOut } = useAuth();

  const logout = async () => {
    if (!(await confirm('Log out?', 'You can log back in any time. Your data stays safe.', 'Log out'))) return;
    await cancelAllNotifications();
    await signOut();
    router.replace('/welcome');
  };

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <AppText variant="h1">Profile</AppText>

        <Card onPress={() => router.push('/account')} style={styles.me}>
          <View style={styles.avatar}><Nemo mood="happy" size={56} /></View>
          <View style={{ flex: 1 }}>
            <AppText variant="h3" numberOfLines={1}>{user?.name}</AppText>
            <AppText variant="small" color={colors.inkSoft} numberOfLines={1}>{user?.email}</AppText>
          </View>
          <AppText variant="bodyStrong" color={colors.tealDeep}>Edit</AppText>
        </Card>

        <Group title="Your money">
          <Row first icon="wallet-outline" label="Financial info" sub="Income, expenses, savings & goals you shared" onPress={() => router.push('/onboarding' as Href)} />
          <Row icon="document-text-outline" label="Upload bank statement" sub="Import transactions from a PDF" onPress={() => router.push('/onboarding/statement' as Href)} />
          <Row icon="flag-outline" label="Budget, goals & income" onPress={() => router.push('/plan')} />
        </Group>

        <Group title="Nemo">
          <Row first icon="notifications-outline" label="Notifications" sub="Reminders, alerts and summaries" onPress={() => router.push('/notifications')} />
          <Row icon="chatbubbles-outline" label="Conversation history" onPress={() => router.push('/chat-history')} />
        </Group>

        <Group title="Account">
          <Row first icon="person-outline" label="Account" sub="Name, password, delete account" onPress={() => router.push('/account')} />
          <Row icon="shield-checkmark-outline" label="Privacy & data" onPress={() => router.push('/privacy')} />
          <Row icon="log-out-outline" label="Log out" danger onPress={logout} />
        </Group>

        <AppText variant="small" color={colors.inkMuted} center>Nemo v{Constants.expoConfig?.version ?? '1.0.0'} · Made with 💚</AppText>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  content: { padding: space.lg, gap: space.xl, paddingBottom: 120 },
  me: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  avatar: { width: 64, height: 64, borderRadius: 32, backgroundColor: colors.tealSoft, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
});
