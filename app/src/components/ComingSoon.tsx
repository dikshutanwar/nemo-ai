import { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { Nemo, type NemoMood } from '@/components/nemo/Nemo';
import { AppText, Button, Screen } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { colors, space } from '@/theme';

const MOODS: NemoMood[] = ['happy', 'wave', 'thinking', 'talking', 'celebrate', 'worried', 'curious', 'shy', 'sleepy'];

/** Temporary screen until the real one is built. Tap Nemo to cycle expressions. */
export function ComingSoon({ title }: { title: string }) {
  const { user, signOut } = useAuth();
  const [i, setI] = useState(0);
  return (
    <Screen contentStyle={{ alignItems: 'center', justifyContent: 'center', gap: space.lg }}>
      <Nemo mood={MOODS[i]} size={180} onPress={() => setI((i + 1) % MOODS.length)} />
      <AppText variant="caption" color={colors.inkMuted}>TAP NEMO · {MOODS[i].toUpperCase()}</AppText>
      <AppText variant="h2" center>Hi {user?.name || 'there'}!</AppText>
      <AppText variant="body" color={colors.inkSoft} center>{title} is coming in the next step.</AppText>
      <View style={{ alignSelf: 'stretch', marginTop: space.xl }}>
        <Button title="Log out" variant="secondary" onPress={async () => { await signOut(); router.replace('/welcome'); }} />
      </View>
    </Screen>
  );
}
