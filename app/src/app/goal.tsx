import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Nemo } from '@/components/nemo/Nemo';
import { ModalShell, confirm } from '@/components/finance/ModalShell';
import { AppText, Button, Card, Input, MoneyInput, ProgressBar } from '@/components/ui';
import { api } from '@/lib/api';
import { formatDate, formatMoney } from '@/lib/format';
import type { Goal } from '@/lib/types';
import { colors, radius, space } from '@/theme';

const EMOJIS = ['🎯', '🛟', '✈️', '🏠', '🚗', '📱', '💍', '🎓', '🏖️', '💻', '🎁', '📈'];
const SUGGESTIONS = [
  { name: 'Emergency fund', emoji: '🛟' },
  { name: 'Vacation', emoji: '✈️' },
  { name: 'New phone', emoji: '📱' },
  { name: 'Home down payment', emoji: '🏠' },
];

const monthsFromNow = (n: number) => { const d = new Date(); d.setMonth(d.getMonth() + n, 1); return d; };

export default function GoalSheet() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const editing = !!id;
  const [loaded, setLoaded] = useState(!editing);
  const [goal, setGoal] = useState<Goal | null>(null);
  const [name, setName] = useState('');
  const [emoji, setEmoji] = useState('🎯');
  const [target, setTarget] = useState<number | undefined>();
  const [saved, setSaved] = useState<number | undefined>();
  const [months, setMonths] = useState(0); // 0 = no deadline
  const [contrib, setContrib] = useState<number | undefined>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [celebrate, setCelebrate] = useState(false);

  useEffect(() => {
    if (!id) return;
    api<{ item: Goal }>(`/finance/goals/${id}`)
      .then(({ item }) => {
        setGoal(item); setName(item.name); setEmoji(item.emoji || '🎯'); setTarget(item.target);
        if (item.deadline) {
          const d = new Date(item.deadline); const now = new Date();
          setMonths(Math.max(1, (d.getFullYear() - now.getFullYear()) * 12 + d.getMonth() - now.getMonth()));
        }
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoaded(true));
  }, [id]);

  const finish = (justCompleted: boolean) => {
    if (justCompleted) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setCelebrate(true);
      setTimeout(() => router.back(), 2200);
    } else router.back();
  };

  const save = async () => {
    if (!name.trim()) { setError('Give your goal a name'); return; }
    if (!target || target <= 0) { setError('Set a target amount'); return; }
    setBusy(true); setError(null);
    const body = { name: name.trim(), emoji, target, deadline: months ? monthsFromNow(months).toISOString() : null };
    try {
      if (editing) {
        const r = await api<{ justCompleted: boolean }>(`/finance/goals/${id}`, { method: 'PATCH', body });
        finish(r.justCompleted);
      } else {
        await api('/finance/goals', { method: 'POST', body: { ...body, saved: saved || 0 } });
        finish((saved || 0) >= target);
      }
    } catch (e: any) { setError(e.message); setBusy(false); }
  };

  const contribute = async (sign: 1 | -1) => {
    if (!contrib) { setError('Enter an amount first'); return; }
    setBusy(true); setError(null);
    try {
      const r = await api<{ item: Goal; justCompleted: boolean }>(`/finance/goals/${id}/contribute`, { method: 'POST', body: { amount: sign * contrib } });
      setGoal(r.item); setContrib(undefined); setBusy(false);
      if (r.justCompleted) finish(true);
      else Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    } catch (e: any) { setError(e.message); setBusy(false); }
  };

  const remove = async () => {
    if (!(await confirm('Delete goal?', `"${name}" and its progress will be removed.`))) return;
    try { await api(`/finance/goals/${id}`, { method: 'DELETE' }); router.back(); }
    catch (e: any) { setError(e.message); }
  };

  if (celebrate) {
    return (
      <View style={styles.celebrate}>
        <Animated.View entering={ZoomIn.springify()}><Nemo mood="celebrate" size={200} /></Animated.View>
        <Animated.View entering={FadeIn.delay(300)} style={{ alignItems: 'center', gap: space.sm }}>
          <AppText variant="h1" center>Goal reached! {emoji}</AppText>
          <AppText variant="body" color={colors.inkSoft} center>You saved {formatMoney(goal?.target ?? target ?? 0)} for {name}. Nemo is proud of you!</AppText>
        </Animated.View>
      </View>
    );
  }

  const p = goal ? Math.min(1, goal.saved / goal.target) : 0;
  const perMonth = target && months ? Math.max(0, target - (goal?.saved ?? saved ?? 0)) / months : 0;

  return (
    <ModalShell title={editing ? 'Edit goal' : 'New goal'} onSave={save} saving={busy && !contrib} error={error} saveLabel={editing ? 'Save changes' : 'Create goal'} onDelete={editing ? remove : undefined}>
      {!loaded ? <ActivityIndicator color={colors.teal} /> : (
        <>
          {goal && (
            <Card style={{ gap: space.md }}>
              <View style={styles.rowBetween}>
                <AppText variant="bodyStrong">{formatMoney(goal.saved)} saved</AppText>
                <AppText variant="small" color={colors.inkSoft}>{Math.round(p * 100)}% of {formatMoney(goal.target)}</AppText>
              </View>
              <ProgressBar value={p} color={p >= 1 ? colors.success : colors.teal} height={10} />
              <View style={styles.contribRow}>
                <MoneyInput value={contrib} onChange={setContrib} placeholder="Amount" style={{ flex: 1, width: undefined }} />
                <Button title="Add" size="md" onPress={() => contribute(1)} loading={busy && !!contrib} />
                <Pressable onPress={() => contribute(-1)} style={styles.withdraw} accessibilityLabel="Withdraw">
                  <Ionicons name="remove" size={18} color={colors.inkSoft} />
                </Pressable>
              </View>
            </Card>
          )}

          {!editing && (
            <View style={styles.wrap}>
              {SUGGESTIONS.map((s) => (
                <Pressable key={s.name} onPress={() => { setName(s.name); setEmoji(s.emoji); }} style={[styles.suggest, name === s.name && { borderColor: colors.teal, backgroundColor: colors.tealSoft }]}>
                  <AppText variant="small">{s.emoji} {s.name}</AppText>
                </Pressable>
              ))}
            </View>
          )}

          <Input label="Goal name" placeholder="e.g. Goa trip" value={name} onChangeText={setName} maxLength={60} />

          <View style={{ gap: space.sm }}>
            <AppText variant="small" color={colors.inkSoft}>Icon</AppText>
            <View style={styles.wrap}>
              {EMOJIS.map((e) => (
                <Pressable key={e} onPress={() => setEmoji(e)} style={[styles.emoji, emoji === e && styles.emojiOn]} accessibilityLabel={`Icon ${e}`}>
                  <AppText style={{ fontSize: 22 }}>{e}</AppText>
                </Pressable>
              ))}
            </View>
          </View>

          <View style={styles.rowBetween}>
            <AppText variant="body">Target amount</AppText>
            <MoneyInput value={target} onChange={setTarget} />
          </View>
          {!editing && (
            <View style={styles.rowBetween}>
              <AppText variant="body">Already saved</AppText>
              <MoneyInput value={saved} onChange={setSaved} />
            </View>
          )}

          <View style={{ gap: space.sm }}>
            <AppText variant="small" color={colors.inkSoft}>Deadline</AppText>
            <View style={styles.stepper}>
              <Pressable onPress={() => setMonths((m) => Math.max(0, m - 1))} style={styles.stepBtn} accessibilityLabel="Earlier"><Ionicons name="remove" size={18} color={colors.ink} /></Pressable>
              <View style={{ flex: 1, alignItems: 'center' }}>
                <AppText variant="bodyStrong">{months ? `${months} month${months > 1 ? 's' : ''}` : 'No deadline'}</AppText>
                {months > 0 && <AppText variant="caption" color={colors.inkMuted}>BY {formatDate(monthsFromNow(months), 'long').toUpperCase()}</AppText>}
              </View>
              <Pressable onPress={() => setMonths((m) => Math.min(120, m + 1))} style={styles.stepBtn} accessibilityLabel="Later"><Ionicons name="add" size={18} color={colors.ink} /></Pressable>
            </View>
            {perMonth > 0 && (
              <View style={styles.tip}>
                <Nemo mood="happy" size={34} />
                <AppText variant="small" color={colors.tealDark} style={{ flex: 1 }}>Save about {formatMoney(Math.ceil(perMonth))} a month to get there on time.</AppText>
              </View>
            )}
          </View>
        </>
      )}
    </ModalShell>
  );
}

const styles = StyleSheet.create({
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: space.md },
  contribRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  withdraw: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  suggest: { paddingHorizontal: space.md, paddingVertical: space.sm, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  emoji: { width: 46, height: 46, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.border },
  emojiOn: { borderColor: colors.teal, backgroundColor: colors.tealSoft },
  stepper: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, padding: 6 },
  stepBtn: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceAlt },
  tip: { flexDirection: 'row', alignItems: 'center', gap: space.sm, backgroundColor: colors.tealSoft, borderRadius: radius.md, padding: space.sm },
  celebrate: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.xl, padding: space.xl, backgroundColor: colors.bg },
});
