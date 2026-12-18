import { useRef, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { useAppWidth } from '@/components/PhoneFrame';
import { router } from 'expo-router';
import Animated, { FadeInDown, useAnimatedStyle, withSpring } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Nemo, type NemoMood } from '@/components/nemo/Nemo';
import { SpeechBubble } from '@/components/nemo/SpeechBubble';
import { Backdrop } from '@/components/Backdrop';
import { AppText, Button } from '@/components/ui';
import { colors, space } from '@/theme';

const SLIDES: { mood: NemoMood; bubble: string; title: string; body: string }[] = [
  {
    mood: 'wave',
    bubble: "Hi, I'm Nemo! 👋",
    title: 'Your friendly money companion',
    body: 'I help you see where your paycheck goes, how much you can spend, and how much to save.',
  },
  {
    mood: 'thinking',
    bubble: 'Leave the maths to me',
    title: 'Know where every rupee goes',
    body: 'Upload a bank statement or just tell me. I’ll sort your income, spending and savings automatically.',
  },
  {
    mood: 'celebrate',
    bubble: "Let's hit those goals!",
    title: 'Save for what matters',
    body: 'Set budgets and savings goals. I’ll nudge you when you drift and cheer when you win.',
  },
];

export default function Welcome() {
  const width = useAppWidth();
  const [index, setIndex] = useState(0);
  const list = useRef<FlatList>(null);
  const last = index === SLIDES.length - 1;

  const next = () => {
    if (last) return router.push('/signup');
    list.current?.scrollToIndex({ index: index + 1, animated: true });
    setIndex(index + 1);
  };

  return (
    <View style={styles.root}>
      <Backdrop />
      <SafeAreaView style={{ flex: 1 }}>
        <View style={styles.top}>
          {!last && (
            <AppText variant="bodyStrong" color={colors.inkMuted} onPress={() => router.push('/login')} style={styles.skip}>
              Log in
            </AppText>
          )}
        </View>

        <View style={styles.hero}>
          <SpeechBubble text={SLIDES[index].bubble} tail="bottom" style={styles.bubble} />
          <Nemo mood={SLIDES[index].mood} size={Math.min(220, width * 0.55)} onPress={() => {}} />
        </View>

        <FlatList
          ref={list}
          data={SLIDES}
          horizontal
          pagingEnabled
          bounces={false}
          showsHorizontalScrollIndicator={false}
          keyExtractor={(s) => s.title}
          onMomentumScrollEnd={(e) => setIndex(Math.round(e.nativeEvent.contentOffset.x / width))}
          getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
          style={{ flexGrow: 0 }}
          renderItem={({ item }) => (
            <View style={{ width, paddingHorizontal: space.xxl }}>
              <AppText variant="h1" center>{item.title}</AppText>
              <AppText variant="body" color={colors.inkSoft} center style={{ marginTop: space.md }}>{item.body}</AppText>
            </View>
          )}
        />

        <View style={styles.footer}>
          <View style={styles.dots}>
            {SLIDES.map((_, i) => <Dot key={i} active={i === index} />)}
          </View>
          <Animated.View entering={FadeInDown.delay(300)} style={{ gap: space.md }}>
            <Button title={last ? 'Get started' : 'Next'} onPress={next} />
            {last && <Button title="I already have an account" variant="ghost" onPress={() => router.push('/login')} />}
          </Animated.View>
        </View>
      </SafeAreaView>
    </View>
  );
}

function Dot({ active }: { active: boolean }) {
  const style = useAnimatedStyle(() => ({
    width: withSpring(active ? 26 : 8),
    backgroundColor: active ? colors.ink : colors.border,
  }));
  return <Animated.View style={[styles.dot, style]} />;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg, overflow: 'hidden' },
  top: { height: 48, alignItems: 'flex-end', justifyContent: 'center', paddingHorizontal: space.xl },
  skip: { padding: space.sm },
  hero: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  bubble: { marginBottom: space.lg },
  footer: { paddingHorizontal: space.xl, paddingBottom: space.lg, paddingTop: space.xl, gap: space.xl },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6 },
  dot: { height: 8, borderRadius: 4 },
});
