import { Redirect, Stack } from 'expo-router';
import { OnboardingProvider } from '@/features/onboarding/OnboardingContext';
import { useAuth } from '@/lib/auth';
import { colors } from '@/theme';

export default function OnboardingLayout() {
  const { user, ready } = useAuth();
  if (!ready) return null; // wait for the saved session before deciding
  if (!user) return <Redirect href="/welcome" />;
  return (
    <OnboardingProvider userName={user.name}>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg }, animation: 'slide_from_right' }} />
    </OnboardingProvider>
  );
}
