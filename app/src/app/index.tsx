import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { type Href, router } from 'expo-router';
import Animated, { FadeIn, FadeInUp, ZoomIn } from 'react-native-reanimated';
import { Nemo, type NemoMood } from '@/components/nemo/Nemo';
import { Backdrop } from '@/components/Backdrop';
import { AppText } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { API_URL } from '@/lib/api';
import { colors, space } from '@/theme';

const MIN_SPLASH_MS = 2400;

/** Animated intro: Nemo pops in and waves while the saved session is restored. */
export default function Splash() {
  const { ready, user } = useAuth();
  const [mood, setMood] = useState<NemoMood>('happy');
  const [timeUp, setTimeUp] = useState(false);

  useEffect(() => {
    // wake the hosted API (free tiers sleep) while the intro plays
    fetch(`${API_URL}/health`).catch(() => {});
    const t1 = setTimeout(() => setMood('wave'), 500);
    const t2 = setTimeout(() => setTimeUp(true), MIN_SPLASH_MS);
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, []);

  useEffect(() => {
    if (!ready || !timeUp) return;
    if (!user) router.replace('/welcome');
    else if (!user.onboardingCompleted) router.replace('/onboarding' as Href);
    else router.replace('/home');
  }, [ready, timeUp, user]);

  return (
    <View style={styles.root}>
      <Backdrop />
      <Animated.View entering={ZoomIn.springify().damping(11).delay(100)}>
        <Nemo mood={mood} size={190} />
      </Animated.View>
      <Animated.View entering={FadeInUp.delay(700).duration(500)} style={{ alignItems: 'center', marginTop: space.xl }}>
        <AppText variant="display" style={{ fontSize: 44, lineHeight: 50 }}>nemo</AppText>
      </Animated.View>
      <Animated.View entering={FadeIn.delay(1200).duration(600)}>
        <AppText variant="body" color={colors.inkSoft} center style={{ marginTop: space.sm }}>
          Your money, finally making sense.
        </AppText>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
});
