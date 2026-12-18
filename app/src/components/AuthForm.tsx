import { useRef, useState } from 'react';
import { Pressable, StyleSheet, View, type TextInputInstance } from 'react-native';
import { type Href, router } from 'expo-router';
import Animated, { FadeInDown } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { Nemo, type NemoMood } from '@/components/nemo/Nemo';
import { SpeechBubble } from '@/components/nemo/SpeechBubble';
import { AppText, Button, Input, Screen } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { colors, space } from '@/theme';

type Mode = 'login' | 'signup';
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const COPY = {
  login: { title: 'Welcome back', subtitle: 'Log in to see how your money is doing.', cta: 'Log in', hello: 'Good to see you again! 👋' },
  signup: { title: 'Create your account', subtitle: 'Takes less than a minute. No bank login needed.', cta: 'Create account', hello: "Let's get you set up ✨" },
};

/**
 * Shared login/signup form. Nemo reacts to what the user is doing:
 * covers its eyes on the password field, thinks while submitting,
 * looks worried on errors and celebrates on success.
 */
export function AuthForm({ mode }: { mode: Mode }) {
  const { signIn, signUp } = useAuth();
  const copy = COPY[mode];
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{ name?: string; email?: string; password?: string }>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [focus, setFocus] = useState<'name' | 'email' | 'password' | null>(null);
  const [status, setStatus] = useState<'idle' | 'loading' | 'success'>('idle');
  const emailRef = useRef<TextInputInstance>(null);
  const passwordRef = useRef<TextInputInstance>(null);

  let mood: NemoMood = 'wave';
  let bubble = copy.hello;
  if (status === 'loading') { mood = 'thinking'; bubble = 'One sec…'; }
  else if (status === 'success') { mood = 'celebrate'; bubble = mode === 'signup' ? 'Yay, welcome aboard!' : 'Welcome back!'; }
  else if (serverError) { mood = 'worried'; bubble = 'Hmm, that didn’t work'; }
  else if (focus === 'password') { mood = 'shy'; bubble = "I won't peek 🙈"; }
  else if (focus === 'email' || focus === 'name') { mood = 'curious'; bubble = focus === 'name' ? 'What should I call you?' : 'Your email please'; }

  const validate = () => {
    const e: typeof errors = {};
    if (mode === 'signup' && !name.trim()) e.name = 'Tell me your name';
    if (!EMAIL_RE.test(email.trim())) e.email = 'Enter a valid email address';
    if (password.length < 6) e.password = 'Use at least 6 characters';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const submit = async () => {
    setServerError(null);
    if (!validate()) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
      return;
    }
    setStatus('loading');
    try {
      const user = mode === 'signup'
        ? await signUp(name.trim(), email.trim(), password)
        : await signIn(email.trim(), password);
      setStatus('success');
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setTimeout(() => router.replace((user.onboardingCompleted ? '/home' : '/onboarding') as Href), 900);
    } catch (err: any) {
      setStatus('idle');
      setServerError(err.message);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
    }
  };

  return (
    <Screen scroll keyboard>
      <View style={styles.header}>
        <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/welcome'))} hitSlop={12} style={styles.back} accessibilityLabel="Go back">
          <Ionicons name="chevron-back" size={22} color={colors.ink} />
        </Pressable>
      </View>

      <View style={styles.hero}>
        <Nemo mood={mood} size={128} />
        <SpeechBubble text={bubble} tone={serverError && status === 'idle' ? 'error' : 'default'} style={{ flexShrink: 1, marginLeft: space.sm }} />
      </View>

      <Animated.View entering={FadeInDown.duration(400)}>
        <AppText variant="h1">{copy.title}</AppText>
        <AppText variant="body" color={colors.inkSoft} style={{ marginTop: space.xs }}>{copy.subtitle}</AppText>
      </Animated.View>

      <Animated.View entering={FadeInDown.delay(100).duration(400)} style={styles.form}>
        {mode === 'signup' && (
          <Input
            label="Name"
            icon="person-outline"
            placeholder="e.g. Priya"
            value={name}
            onChangeText={(t) => { setName(t); setErrors((e) => ({ ...e, name: undefined })); }}
            onFocus={() => setFocus('name')}
            onBlur={() => setFocus(null)}
            error={errors.name}
            autoCapitalize="words"
            autoComplete="name"
            returnKeyType="next"
            onSubmitEditing={() => emailRef.current?.focus()}
          />
        )}
        <Input
          ref={emailRef}
          label="Email"
          icon="mail-outline"
          placeholder="you@example.com"
          value={email}
          onChangeText={(t) => { setEmail(t); setErrors((e) => ({ ...e, email: undefined })); setServerError(null); }}
          onFocus={() => setFocus('email')}
          onBlur={() => setFocus(null)}
          error={errors.email}
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          returnKeyType="next"
          onSubmitEditing={() => passwordRef.current?.focus()}
        />
        <Input
          ref={passwordRef}
          label="Password"
          icon="lock-closed-outline"
          placeholder={mode === 'signup' ? 'At least 6 characters' : 'Your password'}
          value={password}
          onChangeText={(t) => { setPassword(t); setErrors((e) => ({ ...e, password: undefined })); setServerError(null); }}
          onFocus={() => setFocus('password')}
          onBlur={() => setFocus(null)}
          error={errors.password}
          secureToggle
          autoCapitalize="none"
          autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
          returnKeyType="go"
          onSubmitEditing={submit}
        />

        {serverError && (
          <Animated.View entering={FadeInDown} style={styles.errorBox}>
            <Ionicons name="alert-circle" size={18} color={colors.danger} />
            <AppText variant="small" color={colors.danger} style={{ flex: 1 }}>{serverError}</AppText>
          </Animated.View>
        )}
      </Animated.View>

      <View style={{ flex: 1, minHeight: space.xl }} />

      <View style={styles.footer}>
        <Button title={copy.cta} onPress={submit} loading={status === 'loading'} disabled={status === 'success'} />
        <View style={styles.switch}>
          <AppText variant="body" color={colors.inkSoft}>
            {mode === 'login' ? 'New to Nemo?' : 'Already have an account?'}
          </AppText>
          <AppText
            variant="bodyStrong"
            color={colors.tealDeep}
            onPress={() => router.replace(mode === 'login' ? '/signup' : '/login')}
            suppressHighlighting
          >
            {mode === 'login' ? ' Create account' : ' Log in'}
          </AppText>
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { height: 48, justifyContent: 'center' },
  back: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  hero: { flexDirection: 'row', alignItems: 'center', marginTop: space.sm, marginBottom: space.lg },
  form: { gap: space.lg, marginTop: space.xl },
  errorBox: { flexDirection: 'row', gap: space.sm, alignItems: 'center', backgroundColor: colors.dangerSoft, padding: space.md, borderRadius: 12 },
  footer: { gap: space.lg, paddingBottom: space.lg },
  switch: { flexDirection: 'row', justifyContent: 'center' },
});
