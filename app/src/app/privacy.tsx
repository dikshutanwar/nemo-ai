import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { confirm } from '@/components/finance/ModalShell';
import { Group, Row, SettingsHeader } from '@/components/settings/Rows';
import { AppText, Card, Screen } from '@/components/ui';
import { api } from '@/lib/api';
import { colors, space } from '@/theme';

type Icon = keyof typeof Ionicons.glyphMap;

const POINTS: { icon: Icon; title: string; body: string }[] = [
  { icon: 'lock-closed-outline', title: 'Your data is yours', body: 'Nemo stores your profile, transactions, budgets, goals and chats only to run the app for you. We never sell it or show you ads.' },
  { icon: 'key-outline', title: 'Secure sign-in', body: 'Passwords are hashed and never stored in plain text. On your phone, your session is kept in the device\'s secure keystore.' },
  { icon: 'sparkles-outline', title: 'How Nemo\'s AI works', body: 'When you chat with Nemo or upload a statement, the relevant figures and your question are sent to our AI provider (Anthropic) to write a reply. Nemo only uses your real numbers and never invents them.' },
  { icon: 'document-text-outline', title: 'Bank statements', body: 'Uploaded PDFs are read once to extract transactions and are not kept as files. You review every transaction before it is saved.' },
  { icon: 'trash-outline', title: 'Delete any time', body: 'Clear your chat history below, or delete your account to erase everything permanently.' },
];

export default function Privacy() {
  const [msg, setMsg] = useState<string | null>(null);

  const clearChats = async () => {
    if (!(await confirm('Delete all chats?', 'Your whole conversation history with Nemo will be removed.', 'Delete all'))) return;
    try {
      const r = await api<{ deleted: number }>('/chat', { method: 'DELETE' });
      setMsg(`Deleted ${r.deleted} conversation${r.deleted === 1 ? '' : 's'}.`);
    } catch (e: any) { setMsg(e.message); }
  };

  return (
    <Screen edges={['top', 'bottom']}>
      <SettingsHeader title="Privacy & data" />
      <ScrollView contentContainerStyle={styles.content}>
        <Card style={{ gap: space.lg }}>
          {POINTS.map((p) => (
            <View key={p.title} style={styles.point}>
              <View style={styles.icon}><Ionicons name={p.icon} size={18} color={colors.tealDeep} /></View>
              <View style={{ flex: 1, gap: 2 }}>
                <AppText variant="bodyStrong">{p.title}</AppText>
                <AppText variant="small" color={colors.inkSoft}>{p.body}</AppText>
              </View>
            </View>
          ))}
        </Card>
        <Group title="Your controls">
          <Row first icon="chatbubbles-outline" label="Delete chat history" onPress={clearChats} />
          <Row icon="person-remove-outline" label="Delete account & all data" danger onPress={() => router.push('/account')} />
        </Group>
        {msg && <AppText variant="small" color={colors.success} center>{msg}</AppText>}
        <AppText variant="small" color={colors.inkMuted} center>Nemo gives general guidance, not licensed financial advice.</AppText>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: space.lg, gap: space.xl },
  point: { flexDirection: 'row', gap: space.md },
  icon: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.tealSoft, alignItems: 'center', justifyContent: 'center' },
});
