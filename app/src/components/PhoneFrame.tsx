import { Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import { colors } from '@/theme';

const MAX_WIDTH = 440;

/**
 * On wide web screens the app is shown as a centred phone-width column instead
 * of stretching edge to edge. Native and narrow screens render children as-is.
 */
/** Usable app width: the window, or the phone column on wide web screens. */
export function useAppWidth() {
  const { width } = useWindowDimensions();
  return Platform.OS === 'web' && width > MAX_WIDTH + 40 ? MAX_WIDTH : width;
}

export function PhoneFrame({ children }: { children: React.ReactNode }) {
  const { width } = useWindowDimensions();
  if (Platform.OS !== 'web' || width <= MAX_WIDTH + 40) return <>{children}</>;
  return (
    <View style={styles.outer}>
      <View style={styles.inner}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: { flex: 1, alignItems: 'center', backgroundColor: '#EEE6DC' },
  inner: {
    flex: 1, width: MAX_WIDTH, backgroundColor: colors.bg, overflow: 'hidden',
    boxShadow: '0 0 0 1px rgba(20,32,30,0.06), 0 12px 48px rgba(20,32,30,0.12)',
  } as any,
});
