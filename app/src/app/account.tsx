import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { confirm } from '@/components/finance/ModalShell';
import { SettingsHeader } from '@/components/settings/Rows';
import { AppText, Button, Card, Input, Screen } from '@/components/ui';
import { api } from '@/lib/api';
import { useAuth, type User } from '@/lib/auth';
import { cancelAllNotifications } from '@/lib/notifications';
import { colors, space } from '@/theme';

export default function Account() {
  const { user, setUser, signOut } = useAuth();
  const [name, setName] = useState(user?.name ?? '');
  const [nameMsg, setNameMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [savingName, setSavingName] = useState(false);
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [pwMsg, setPwMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [savingPw, setSavingPw] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const saveName = async () => {
    if (!name.trim()) { setNameMsg({ ok: false, text: 'Name can\'t be empty' }); return; }
    setSavingName(true); setNameMsg(null);
    try {
      const r = await api<{ user: User }>('/auth/me', { method: 'PATCH', body: { name: name.trim() } });
      await api('/profile', { method: 'PATCH', body: { personal: { name: name.trim() } } }).catch(() => {});
      setUser(r.user);
      setNameMsg({ ok: true, text: 'Saved' });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    } catch (e: any) { setNameMsg({ ok: false, text: e.message }); }
    setSavingName(false);
  };

  const savePassword = async () => {
    if (next.length < 6) { setPwMsg({ ok: false, text: 'New password needs at least 6 characters' }); return; }
    setSavingPw(true); setPwMsg(null);
    try {
      await api('/auth/me', { method: 'PATCH', body: { currentPassword: current, newPassword: next } });
      setCurrent(''); setNext('');
      setPwMsg({ ok: true, text: 'Password updated' });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    } catch (e: any) { setPwMsg({ ok: false, text: e.message }); }
    setSavingPw(false);
  };

  const deleteAccount = async () => {
    if (!(await confirm('Delete your account?', 'This permanently deletes your profile, transactions, statements, budgets, goals and chats. It cannot be undone.', 'Delete forever'))) return;
    setDeleting(true);
    try {
      await api('/auth/me', { method: 'DELETE' });
      await cancelAllNotifications();
      await signOut();
      router.replace('/welcome');
    } catch (e: any) { setDeleting(false); setPwMsg({ ok: false, text: e.message }); }
  };

  return (
    <Screen keyboard edges={['top', 'bottom']}>
      <SettingsHeader title="Account" />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Card style={styles.card}>
          <AppText variant="h3">Your details</AppText>
          <Input label="Name" value={name} onChangeText={setName} autoComplete="name" maxLength={60} icon="person-outline" />
          <Input label="Email" value={user?.email ?? ''} editable={false} icon="mail-outline" />
          {nameMsg && <AppText variant="small" color={nameMsg.ok ? colors.success : colors.danger}>{nameMsg.text}</AppText>}
          <Button title="Save name" size="md" onPress={saveName} loading={savingName} />
        </Card>

        <Card style={styles.card}>
          <AppText variant="h3">Change password</AppText>
          <Input label="Current password" value={current} onChangeText={setCurrent} secureTextEntry secureToggle autoComplete="current-password" icon="lock-closed-outline" />
          <Input label="New password" value={next} onChangeText={setNext} secureTextEntry secureToggle autoComplete="new-password" icon="key-outline" placeholder="At least 6 characters" />
          {pwMsg && <AppText variant="small" color={pwMsg.ok ? colors.success : colors.danger}>{pwMsg.text}</AppText>}
          <Button title="Update password" size="md" variant="secondary" onPress={savePassword} loading={savingPw} />
        </Card>

        <View style={{ gap: space.sm }}>
          <Button title="Delete account" variant="danger" onPress={deleteAccount} loading={deleting} />
          <AppText variant="small" color={colors.inkMuted} center>Removes all your data from Nemo permanently.</AppText>
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: space.lg, gap: space.xl },
  card: { gap: space.md },
});
