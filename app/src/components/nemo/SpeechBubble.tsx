import { StyleSheet, View, type ViewStyle } from 'react-native';
import Animated, { FadeIn, FadeOut, ZoomIn } from 'react-native-reanimated';
import { AppText } from '@/components/ui';
import { colors, radius, shadow } from '@/theme';

type Props = { text: string; tone?: 'default' | 'error'; style?: ViewStyle; tail?: 'left' | 'bottom' };

/** Nemo's speech bubble. Re-animates every time the text changes. */
export function SpeechBubble({ text, tone = 'default', style, tail = 'left' }: Props) {
  const bg = tone === 'error' ? colors.dangerSoft : colors.surface;
  return (
    <Animated.View key={text} entering={ZoomIn.springify().damping(14)} exiting={FadeOut.duration(120)} style={style}>
      <View style={[styles.bubble, { backgroundColor: bg }, shadow.card]}>
        <Animated.View entering={FadeIn.delay(80)}>
          <AppText variant="bodyStrong" color={tone === 'error' ? colors.danger : colors.ink}>{text}</AppText>
        </Animated.View>
      </View>
      <View style={[styles.tail, tail === 'left' ? styles.tailLeft : styles.tailBottom, { backgroundColor: bg }]} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  bubble: { paddingHorizontal: 16, paddingVertical: 12, borderRadius: radius.lg, maxWidth: 230 },
  tail: { position: 'absolute', width: 14, height: 14, transform: [{ rotate: '45deg' }] },
  tailLeft: { left: -5, bottom: 16 },
  tailBottom: { bottom: -5, left: 28 },
});
