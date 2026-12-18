import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import Animated, { FadeInDown, ZoomIn } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { Nemo } from '@/components/nemo/Nemo';
import { SpeechBubble } from '@/components/nemo/SpeechBubble';
import { AppText, Button, Card, Screen } from '@/components/ui';
import { useOnboarding } from '@/features/onboarding/OnboardingContext';
import { type Answers, monthlyIncome, SECTIONS, type SectionKey, totalExpenses } from '@/features/onboarding/questions';
import { useAuth } from '@/lib/auth';
import { catMeta, formatMoney } from '@/lib/format';
import { colors, radius, space } from '@/theme';

function lines(key: SectionKey, a: Answers): string[] {
  const label = (sKey: SectionKey, qId: string, v?: string) =>
    SECTIONS.find((s) => s.key === sKey)!.questions.find((q) => q.id === qId)!.options!.find((o) => o.value === v)?.label ?? v;
  switch (key) {
    case 'personal':
      return [a.personal?.name, a.personal?.ageRange && `Age ${label('personal', 'age', a.personal.ageRange)}`,
        [label('personal', 'employment', a.personal?.employment), a.personal?.occupation].filter(Boolean).join(' · ')].filter(Boolean) as string[];
    case 'income':
      return [
        a.income?.amount != null && `${formatMoney(a.income.amount)} ${a.income.period === 'annual' ? 'a year' : 'a month'}${label('income', 'primary', a.income.primarySource) ? ` from ${label('income', 'primary', a.income.primarySource)!.toLowerCase()}` : ''}`,
        a.income?.additionalAmount && `+ ${formatMoney(a.income.additionalAmount)} a month on the side`,
        a.income?.payFrequency && `Paid ${label('income', 'frequency', a.income.payFrequency)?.toLowerCase()}`,
      ].filter(Boolean) as string[];
    case 'expenses':
      return Object.entries(a.expenses || {}).filter(([, v]) => v > 0).sort((x, y) => y[1] - x[1]).slice(0, 4)
        .map(([k, v]) => `${catMeta(k).label}: ${formatMoney(v)}`);
    case 'savings':
      return [
        a.savings?.current != null && `Savings: ${formatMoney(a.savings.current)}`,
        a.savings?.debt ? `Debt: ${formatMoney(a.savings.debt)} (${formatMoney(a.savings.debtRepayment || 0)}/mo)` : a.savings?.debt === 0 ? 'No debt 🎉' : null,
        a.savings?.otherCommitments ? `Other commitments: ${formatMoney(a.savings.otherCommitments)}/mo` : null,
      ].filter(Boolean) as string[];
    case 'goals':
      return [...(a.goals?.goals || [])].slice(0, 3);
  }
}

export default function Review() {
  const { answers, completed, finish } = useOnboarding();
  const { user, setUser } = useAuth();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const income = monthlyIncome(answers);
  const parts = [
    { label: 'spending', v: totalExpenses(answers) },
    { label: 'EMIs', v: answers.savings?.debtRepayment || 0 },
    { label: 'other commitments', v: answers.savings?.otherCommitments || 0 },
  ].filter((p) => p.v > 0);
  const spend = parts.reduce((s, p) => s + p.v, 0);
  const left = income - spend;

  const submit = async () => {
    setSaving(true);
    setError(null);
    try {
      await finish();
      if (user) setUser({ ...user, onboardingCompleted: true });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setDone(true);
      setTimeout(() => router.replace('/home'), 2200);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  if (done) {
    return (
      <Screen contentStyle={{ alignItems: 'center', justifyContent: 'center', gap: space.lg }}>
        <Animated.View entering={ZoomIn.springify().damping(11)}><Nemo mood="celebrate" size={200} /></Animated.View>
        <AppText variant="h1" center>You’re all set, {(answers.personal?.name || '').split(' ')[0]}!</AppText>
        <AppText variant="body" color={colors.inkSoft} center>Building your dashboard…</AppText>
      </Screen>
    );
  }

  return (
    <Screen scroll>
      <View style={styles.hero}>
        <Nemo mood={left >= 0 ? 'happy' : 'worried'} size={100} />
        <SpeechBubble text={left >= 0 ? 'Here’s your money at a glance. Look right?' : 'Spending is above income right now. We’ll fix that together.'} style={{ flex: 1, marginLeft: space.sm }} />
      </View>

      <Animated.View entering={FadeInDown}>
        <Card style={styles.snapshot}>
          <View style={styles.snapHead}>
            <AppText variant="caption" color="#BFE8E0">YOUR MONTH, ESTIMATED</AppText>
            <View style={styles.estimatePill}><AppText variant="caption" color={colors.tealDark}>FROM YOUR ANSWERS</AppText></View>
          </View>
          <AppText variant="display" color={colors.white}>{formatMoney(left)}</AppText>
          <AppText variant="small" color="#BFE8E0">{left >= 0 ? 'left over each month' : 'short each month'}</AppText>
          <View style={styles.snapRow}>
            <View style={{ flex: 1 }}>
              <AppText variant="small" color="#BFE8E0">Income</AppText>
              <AppText variant="h3" color={colors.white}>{formatMoney(income)}</AppText>
            </View>
            <View style={{ flex: 1 }}>
              <AppText variant="small" color="#BFE8E0">Spending & commitments</AppText>
              <AppText variant="h3" color={colors.white}>{formatMoney(spend)}</AppText>
            </View>
          </View>
          {parts.length > 1 && (
            <AppText variant="small" color="#BFE8E0" style={{ marginTop: space.sm }}>
              {parts.map((p) => `${formatMoney(p.v)} ${p.label}`).join(' + ')}
            </AppText>
          )}
        </Card>
      </Animated.View>

      <View style={{ gap: space.md, marginTop: space.xl }}>
        {SECTIONS.map((s, i) => {
          const items = lines(s.key, answers);
          const isDone = completed.includes(s.key);
          return (
            <Animated.View key={s.key} entering={FadeInDown.delay(80 + i * 50)}>
              <Card flat onPress={() => router.push({ pathname: '/onboarding/[section]', params: { section: s.key } })}>
                <View style={styles.cardHead}>
                  <Ionicons name={s.icon} size={18} color={s.color} />
                  <AppText variant="h3" style={{ flex: 1 }}>{s.title}</AppText>
                  <AppText variant="bodyStrong" color={colors.tealDeep}>{isDone ? 'Edit' : 'Add'}</AppText>
                </View>
                {isDone && items.length ? items.map((l) => <AppText key={l} variant="body" color={colors.inkSoft}>{l}</AppText>)
                  : <AppText variant="small" color={colors.inkMuted}>{s.required ? 'Needed before you finish' : 'Optional, skipped for now'}</AppText>}
              </Card>
            </Animated.View>
          );
        })}
      </View>

      {error && <AppText variant="small" color={colors.danger} style={{ marginTop: space.lg }}>{error}</AppText>}
      <View style={{ paddingVertical: space.xl }}>
        <Button title="Finish & see my dashboard" onPress={submit} loading={saving} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { flexDirection: 'row', alignItems: 'center', marginVertical: space.lg },
  snapshot: { backgroundColor: colors.tealDark, gap: 2, borderRadius: radius.xl, padding: space.xl },
  snapHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: space.sm },
  estimatePill: { backgroundColor: colors.tealSoft, borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 3 },
  snapRow: { flexDirection: 'row', gap: space.lg, marginTop: space.lg },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginBottom: 6 },
});
