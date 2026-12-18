import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { Nemo } from '@/components/nemo/Nemo';
import { SpeechBubble } from '@/components/nemo/SpeechBubble';
import { AppText, Button, Card, ProgressBar, Screen } from '@/components/ui';
import { requiredDone, useOnboarding } from '@/features/onboarding/OnboardingContext';
import { SECTIONS } from '@/features/onboarding/questions';
import { voiceSupported } from '@/lib/voice';
import { colors, radius, space } from '@/theme';

/** Onboarding hub: pick a mode, see progress, jump into any section (or come back to one). */
export default function OnboardingHub() {
  const { loading, error, reload, answers, completed, mode, setMode } = useOnboarding();
  const name = (answers.personal?.name || '').split(' ')[0];
  const doneCount = SECTIONS.filter((s) => completed.includes(s.key)).length;
  const next = SECTIONS.find((s) => !completed.includes(s.key));
  const canFinish = requiredDone(completed);
  const statementDone = completed.includes('statement');

  if (loading) {
    return (
      <Screen contentStyle={styles.center}>
        <Nemo mood="thinking" size={140} />
        <ActivityIndicator color={colors.tealDeep} />
      </Screen>
    );
  }
  if (error) {
    return (
      <Screen contentStyle={[styles.center, { gap: space.lg }]}>
        <Nemo mood="worried" size={140} />
        <AppText variant="h3" center>{error}</AppText>
        <Button title="Try again" onPress={reload} style={{ alignSelf: 'stretch' }} />
      </Screen>
    );
  }

  const bubble = doneCount === 0
    ? `Hi ${name || 'there'}! Let’s get to know your money. Takes about 3 minutes.`
    : canFinish ? 'All the essentials are in! Add more or finish up.' : `Great progress, ${name}! Let’s keep going.`;

  return (
    <Screen scroll>
      <View style={styles.hero}>
        <Nemo mood={doneCount === 0 ? 'wave' : canFinish ? 'celebrate' : 'happy'} size={112} />
        <SpeechBubble text={bubble} style={{ flex: 1, marginLeft: space.sm }} />
      </View>

      <Animated.View entering={FadeInDown.duration(400)} style={{ gap: space.sm }}>
        <View style={styles.rowBetween}>
          <AppText variant="h2">Your money profile</AppText>
          <AppText variant="bodyStrong" color={colors.tealDeep}>{doneCount}/{SECTIONS.length}</AppText>
        </View>
        <ProgressBar value={doneCount / SECTIONS.length} />
      </Animated.View>

      {/* Mode switch */}
      <Animated.View entering={FadeInDown.delay(60).duration(400)} style={styles.modes}>
        {([
          { key: 'manual', icon: 'create-outline', title: 'Type', sub: 'Tap & type answers' },
          { key: 'voice', icon: 'mic-outline', title: 'Talk', sub: voiceSupported() ? 'Just say it out loud' : 'Needs the app build' },
        ] as const).map((m) => {
          const active = mode === m.key;
          return (
            <Pressable key={m.key} onPress={() => setMode(m.key)} style={[styles.mode, active && styles.modeActive]} accessibilityRole="button" accessibilityState={{ selected: active }}>
              <Ionicons name={m.icon} size={22} color={active ? colors.white : colors.ink} />
              <View>
                <AppText variant="bodyStrong" color={active ? colors.white : colors.ink}>{m.title}</AppText>
                <AppText variant="small" color={active ? '#CFE9E4' : colors.inkMuted}>{m.sub}</AppText>
              </View>
            </Pressable>
          );
        })}
      </Animated.View>

      {/* Statement fast track */}
      <Animated.View entering={FadeInDown.delay(120).duration(400)}>
        <Card onPress={() => router.push('/onboarding/statement')} style={[styles.statement, statementDone && { backgroundColor: colors.tealSoft }]}>
          <View style={[styles.iconBubble, { backgroundColor: statementDone ? colors.teal : colors.goldSoft }]}>
            <Ionicons name={statementDone ? 'checkmark' : 'document-text'} size={22} color={statementDone ? colors.white : '#B7851A'} />
          </View>
          <View style={{ flex: 1 }}>
            <AppText variant="h3">{statementDone ? 'Statement added' : 'Fast track: upload a statement'}</AppText>
            <AppText variant="small" color={colors.inkSoft}>
              {statementDone ? 'I filled in what I found. Tap to add another.' : 'I’ll read your bank PDF and fill most answers for you.'}
            </AppText>
          </View>
          <Ionicons name="chevron-forward" size={20} color={colors.inkMuted} />
        </Card>
      </Animated.View>

      <View style={{ gap: space.md, marginTop: space.lg }}>
        {SECTIONS.map((s, i) => {
          const done = completed.includes(s.key);
          return (
            <Animated.View key={s.key} entering={FadeInDown.delay(160 + i * 50).duration(400)}>
              <Card flat onPress={() => router.push({ pathname: '/onboarding/[section]', params: { section: s.key } })} style={styles.section}>
                <View style={[styles.iconBubble, { backgroundColor: `${s.color}22` }]}>
                  <Ionicons name={s.icon} size={20} color={s.color} />
                </View>
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <AppText variant="h3">{s.title}</AppText>
                    {!s.required && <AppText variant="caption" color={colors.inkMuted}>OPTIONAL</AppText>}
                  </View>
                  <AppText variant="small" color={colors.inkSoft}>{s.blurb}</AppText>
                </View>
                {done ? (
                  <View style={styles.donePill}><Ionicons name="checkmark" size={14} color={colors.tealDark} /><AppText variant="caption" color={colors.tealDark}>DONE</AppText></View>
                ) : (
                  <Ionicons name="chevron-forward" size={20} color={colors.inkMuted} />
                )}
              </Card>
            </Animated.View>
          );
        })}
      </View>

      <View style={{ flex: 1, minHeight: space.xl }} />
      <View style={{ gap: space.sm, paddingVertical: space.lg }}>
        {next && (
          <Button
            title={doneCount === 0 ? 'Let’s start' : `Continue: ${next.title}`}
            variant={canFinish ? 'secondary' : 'primary'}
            onPress={() => router.push({ pathname: '/onboarding/[section]', params: { section: next.key } })}
          />
        )}
        {canFinish && <Button title="Review & finish" onPress={() => router.push('/onboarding/review')} />}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
  hero: { flexDirection: 'row', alignItems: 'center', marginTop: space.lg, marginBottom: space.xl },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  modes: { flexDirection: 'row', gap: space.md, marginTop: space.xl, marginBottom: space.lg },
  mode: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, borderRadius: radius.lg, backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.border },
  modeActive: { backgroundColor: colors.ink, borderColor: colors.ink },
  statement: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  section: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md },
  iconBubble: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  donePill: { flexDirection: 'row', alignItems: 'center', gap: 3, backgroundColor: colors.tealSoft, paddingHorizontal: 8, paddingVertical: 4, borderRadius: radius.pill },
});
