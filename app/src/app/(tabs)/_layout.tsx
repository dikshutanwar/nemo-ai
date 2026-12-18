import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { type Href, Redirect } from 'expo-router';
import { Tabs, type BottomTabBarProps } from 'expo-router/tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Nemo } from '@/components/nemo/Nemo';
import { AppText } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { configureNotifications, notificationPermission, refreshNotifications } from '@/lib/notifications';
import { colors, fonts, shadow, space } from '@/theme';

type Icon = keyof typeof Ionicons.glyphMap;
const TABS: Record<string, { label: string; icon: Icon; active: Icon }> = {
  home: { label: 'Home', icon: 'home-outline', active: 'home' },
  money: { label: 'Money', icon: 'swap-vertical-outline', active: 'swap-vertical' },
  nemo: { label: 'Nemo', icon: 'chatbubble-outline', active: 'chatbubble' },
  plan: { label: 'Plan', icon: 'flag-outline', active: 'flag' },
  profile: { label: 'Profile', icon: 'person-outline', active: 'person' },
};

export default function TabsLayout() {
  const { user, ready } = useAuth();
  const signedIn = !!user?.onboardingCompleted;

  // Once inside the app: ask for notification permission and (re)schedule reminders.
  useEffect(() => {
    if (!signedIn) return;
    configureNotifications()
      .then(() => notificationPermission(true))
      .then(() => refreshNotifications())
      .catch(() => {});
  }, [signedIn]);

  if (!ready) return null;
  if (!user) return <Redirect href="/welcome" />;
  if (!user.onboardingCompleted) return <Redirect href={'/onboarding' as Href} />;

  return (
    <Tabs
      tabBar={(props) => <TabBar {...props} />}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.bg } }}
    >
      <Tabs.Screen name="home" />
      <Tabs.Screen name="money" />
      <Tabs.Screen name="nemo" />
      <Tabs.Screen name="plan" />
      <Tabs.Screen name="profile" />
    </Tabs>
  );
}

function TabBar({ state, emitter, navigateToTab }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, space.sm) }]}>
      {state.routes.map((route, i) => {
        const meta = TABS[route.name];
        if (!meta) return null;
        const focused = state.index === i;
        const onPress = () => {
          const e = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
          if (!focused && !e.defaultPrevented) {
            Haptics.selectionAsync().catch(() => {});
            navigateToTab(route.key);
          }
        };
        if (route.name === 'nemo') {
          return (
            <Pressable key={route.key} onPress={onPress} style={styles.item} accessibilityRole="button" accessibilityLabel="Ask Nemo">
              <View style={[styles.nemoBtn, shadow.button, focused && { borderColor: colors.teal }]}>
                <Nemo mood={focused ? 'talking' : 'happy'} size={50} />
              </View>
              <AppText variant="caption" color={focused ? colors.ink : colors.inkMuted} style={styles.label}>Ask Nemo</AppText>
            </Pressable>
          );
        }
        return (
          <Pressable key={route.key} onPress={onPress} style={styles.item} accessibilityRole="tab" accessibilityState={{ selected: focused }} accessibilityLabel={meta.label}>
            <View style={[styles.iconWrap, focused && { backgroundColor: colors.tealSoft }]}>
              <Ionicons name={focused ? meta.active : meta.icon} size={21} color={focused ? colors.tealDark : colors.inkMuted} />
            </View>
            <AppText variant="caption" color={focused ? colors.ink : colors.inkMuted} style={styles.label}>{meta.label}</AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row', backgroundColor: colors.surface, paddingTop: space.sm,
    borderTopWidth: 1, borderTopColor: colors.border,
  },
  item: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', gap: 2 },
  iconWrap: { width: 46, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  label: { fontFamily: fonts.semibold, fontSize: 11, letterSpacing: 0 },
  nemoBtn: {
    width: 62, height: 62, borderRadius: 31, marginTop: -30, backgroundColor: colors.surface,
    borderWidth: 3, borderColor: colors.bg, alignItems: 'center', justifyContent: 'center', overflow: 'hidden',
  },
});
