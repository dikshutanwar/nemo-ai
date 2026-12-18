import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, useAnimatedStyle, useSharedValue, withRepeat, withTiming, cancelAnimation } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { AppText } from '@/components/ui';
import { colors, radius, shadow, space } from '@/theme';

type Props = {
  listening: boolean;
  transcript: string;
  error: string | null;
  onMic: () => void;
};

/** Big push-to-talk mic with a pulsing halo and live transcript. */
export function VoiceBar({ listening, transcript, error, onMic }: Props) {
  const pulse = useSharedValue(0);
  useEffect(() => {
    if (listening) pulse.set(withRepeat(withTiming(1, { duration: 1100 }), -1));
    else { cancelAnimation(pulse); pulse.set(withTiming(0)); }
  }, [listening, pulse]);
  const halo = useAnimatedStyle(() => ({ opacity: 0.45 * (1 - pulse.get()), transform: [{ scale: 1 + pulse.get() * 0.7 }] }));

  return (
    <View style={styles.wrap}>
      <View style={styles.transcript}>
        {error ? (
          <Animated.View entering={FadeIn}><AppText variant="small" color={colors.danger} center>{error}</AppText></Animated.View>
        ) : transcript ? (
          <AppText variant="bodyStrong" center numberOfLines={2}>“{transcript}”</AppText>
        ) : (
          <AppText variant="small" color={colors.inkMuted} center>{listening ? 'Listening…' : 'Tap the mic and answer out loud'}</AppText>
        )}
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={listening ? 'Stop listening' : 'Start voice answer'}
        onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {}); onMic(); }}
        style={styles.micArea}
      >
        <Animated.View style={[styles.halo, halo]} />
        <View style={[styles.mic, listening && { backgroundColor: colors.danger }, shadow.button]}>
          <Ionicons name={listening ? 'stop' : 'mic'} size={30} color={colors.white} />
        </View>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: space.md },
  transcript: { minHeight: 40, justifyContent: 'center', paddingHorizontal: space.lg },
  micArea: { width: 96, height: 96, alignItems: 'center', justifyContent: 'center' },
  halo: { position: 'absolute', width: 76, height: 76, borderRadius: radius.pill, backgroundColor: colors.teal },
  mic: { width: 72, height: 72, borderRadius: 36, backgroundColor: colors.tealDeep, alignItems: 'center', justifyContent: 'center' },
});
