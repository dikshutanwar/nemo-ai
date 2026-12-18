import { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import { useAppWidth } from '@/components/PhoneFrame';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { colors } from '@/theme';

/** Soft drifting colour blobs behind hero screens. */
export function Backdrop() {
  const width = useAppWidth();
  const t = useSharedValue(0);
  useEffect(() => {
    t.value = withRepeat(withTiming(1, { duration: 6000, easing: Easing.inOut(Easing.sin) }), -1, true);
  }, []);
  const a = useAnimatedStyle(() => ({ transform: [{ translateX: t.value * 30 }, { translateY: t.value * 20 }] }));
  const b = useAnimatedStyle(() => ({ transform: [{ translateX: -t.value * 25 }, { translateY: -t.value * 30 }] }));

  return (
    <>
      <Animated.View pointerEvents="none" style={[styles.blob, { width: width * 0.9, height: width * 0.9, top: -width * 0.25, right: -width * 0.35, backgroundColor: colors.tealSoft }, a]} />
      <Animated.View pointerEvents="none" style={[styles.blob, { width: width * 0.7, height: width * 0.7, bottom: width * 0.1, left: -width * 0.4, backgroundColor: colors.goldSoft }, b]} />
    </>
  );
}

const styles = StyleSheet.create({
  blob: { position: 'absolute', borderRadius: 9999, opacity: 0.8 },
});
