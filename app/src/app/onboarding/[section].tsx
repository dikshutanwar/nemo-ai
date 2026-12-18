import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import Animated, { FadeIn, FadeInRight, FadeOutLeft, ZoomIn } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Nemo, type NemoMood } from '@/components/nemo/Nemo';
import { SpeechBubble } from '@/components/nemo/SpeechBubble';
import { AppText, Button, ProgressBar } from '@/components/ui';
import { AnswerInput } from '@/features/onboarding/AnswerInput';
import { interpretVoice } from '@/features/onboarding/interpret';
import { useOnboarding } from '@/features/onboarding/OnboardingContext';
import { type Answers, isAnswered, sectionByKey } from '@/features/onboarding/questions';
import { VoiceBar } from '@/features/onboarding/VoiceBar';
import { speak, stopSpeaking, useVoice } from '@/lib/voice';
import { colors, space } from '@/theme';

const NEXT_WORDS = /\b(next|done|that'?s (it|all)|nothing else|no more|continue)\b/i;

export default function SectionFlow() {
  const { section: key } = useLocalSearchParams<{ section: string }>();
  const section = sectionByKey(key)!;
  const { answers, setAnswers, saveSection, mode } = useOnboarding();
  const voiceMode = mode === 'voice';

  const visible = useMemo(() => section.questions.filter((q) => !q.skip?.(answers)), [section, answers]);
  // Always start at the top so pre-filled answers (e.g. from a statement) get a quick check.
  const [currentId, setCurrentId] = useState(() => visible[0].id);
  const index = Math.max(0, visible.findIndex((q) => q.id === currentId));
  const q = visible[index];

  const [bubble, setBubble] = useState<{ text: string; tone?: 'error' } | null>(null);
  const [mood, setMood] = useState<NemoMood>('happy');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [finished, setFinished] = useState(false);
  const answersRef = useRef(answers);
  useEffect(() => { answersRef.current = answers; }, [answers]);

  // Moving to a question resets Nemo's reaction for it.
  const goTo = useCallback((id: string) => {
    setBubble(null);
    setMood('happy');
    setCurrentId(id);
  }, []);

  const prompt = q.prompt(answers);
  const canNext = q.type === 'moneyList' || q.optional || isAnswered(q, answers);

  const goNext = useCallback(async () => {
    stopSpeaking();
    const list = section.questions.filter((x) => !x.skip?.(answersRef.current));
    const i = list.findIndex((x) => x.id === currentId);
    if (i < list.length - 1) {
      goTo(list[i + 1].id);
      return;
    }
    // Last question: save the section and celebrate.
    setSaving(true);
    setSaveError(null);
    try {
      await saveSection(section.key);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setFinished(true);
      if (voiceMode) speak(section.done);
      setTimeout(() => router.back(), 1700);
    } catch (e: any) {
      setSaveError(e.message);
      setMood('worried');
    } finally {
      setSaving(false);
    }
  }, [currentId, section, saveSection, voiceMode, goTo]);

  const goBack = () => {
    stopSpeaking();
    if (index === 0) router.back();
    else goTo(visible[index - 1].id);
  };

  // --- voice -------------------------------------------------------------------
  const onVoice = useCallback((text: string) => {
    const current = section.questions.find((x) => x.id === currentId)!;
    if (current.type === 'moneyList' && NEXT_WORDS.test(text) && !/\d/.test(text)) {
      goNext();
      return;
    }
    const res = interpretVoice(current, text, answersRef.current);
    setBubble({ text: res.say, tone: res.ok ? undefined : 'error' });
    if (!res.ok) {
      setMood('worried');
      speak(res.say);
      return;
    }
    setAnswers(() => res.answers);
    setMood('happy');
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    speak(res.say, () => setMood('talking')).then(() => {
      setMood('happy');
      if (current.type !== 'moneyList') goNext();
    });
  }, [currentId, section, setAnswers, goNext]);

  const voice = useVoice(onVoice);

  // Each new question: Nemo asks it aloud (voice mode), then listens.
  useEffect(() => {
    if (!voiceMode) return;
    let cancelled = false;
    speak(prompt, () => setMood('talking')).then(() => {
      if (cancelled) return;
      setMood('curious');
      voice.start();
    });
    return () => { cancelled = true; stopSpeaking(); voice.cancel(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentId, voiceMode]);

  const shownMood: NemoMood = saving ? 'thinking' : voice.status === 'listening' ? 'curious' : mood;

  if (finished) {
    return (
      <View style={[styles.root, styles.center]}>
        <Animated.View entering={ZoomIn.springify().damping(12)}><Nemo mood="celebrate" size={180} /></Animated.View>
        <Animated.View entering={FadeIn.delay(200)}>
          <AppText variant="h2" center style={{ marginTop: space.xl }}>{section.done}</AppText>
          <AppText variant="body" color={colors.inkSoft} center style={{ marginTop: space.sm }}>{section.title} saved ✓</AppText>
        </Animated.View>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.header}>
          <Pressable onPress={() => { stopSpeaking(); router.back(); }} hitSlop={12} style={styles.close} accessibilityLabel="Close">
            <Ionicons name="close" size={22} color={colors.ink} />
          </Pressable>
          <View style={{ flex: 1, gap: 6 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <AppText variant="bodyStrong">{section.title}</AppText>
              <AppText variant="small" color={colors.inkMuted}>{index + 1} of {visible.length}</AppText>
            </View>
            <ProgressBar value={(index + 1) / visible.length} color={section.color} height={6} />
          </View>
        </View>

        <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <View style={styles.nemoRow}>
            <Nemo mood={shownMood} size={96} />
            <SpeechBubble text={bubble?.text || prompt} tone={bubble?.tone} style={{ flex: 1, marginLeft: space.sm }} />
          </View>
          {q.hint && <AppText variant="small" color={colors.inkMuted} style={{ marginBottom: space.md }}>{q.hint}</AppText>}

          <Animated.View key={q.id} entering={FadeInRight.duration(280)} exiting={FadeOutLeft.duration(180)}>
            <AnswerInput
              q={q}
              answers={answers}
              onChange={(a: Answers) => setAnswers(() => a)}
              onSubmit={() => { if (q.type === 'single' || canNext) goNext(); }}
            />
          </Animated.View>

          {saveError && <AppText variant="small" color={colors.danger} style={{ marginTop: space.lg }}>{saveError}</AppText>}
        </ScrollView>

        <View style={styles.footer}>
          {voiceMode && (
            <VoiceBar
              listening={voice.status === 'listening'}
              transcript={voice.transcript}
              error={voice.error}
              onMic={() => (voice.status === 'listening' ? voice.stop() : voice.start())}
            />
          )}
          <View style={styles.navRow}>
            <Button title="Back" variant="secondary" onPress={goBack} style={{ flex: 1 }} />
            <Button
              title={index === visible.length - 1 ? 'Save' : !isAnswered(q, answers) && q.optional ? 'Skip' : 'Next'}
              onPress={goNext}
              disabled={!canNext}
              loading={saving}
              style={{ flex: 2 }}
            />
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  center: { alignItems: 'center', justifyContent: 'center', padding: space.xl },
  header: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.xl, paddingTop: space.sm, paddingBottom: space.md },
  close: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  body: { paddingHorizontal: space.xl, paddingBottom: space.xl },
  nemoRow: { flexDirection: 'row', alignItems: 'center', marginVertical: space.lg },
  footer: { paddingHorizontal: space.xl, paddingBottom: space.md, paddingTop: space.sm, gap: space.md },
  navRow: { flexDirection: 'row', gap: space.md },
});
