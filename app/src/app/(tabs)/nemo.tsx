import { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, { FadeIn, FadeInDown, FadeInUp, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Nemo, type NemoMood } from '@/components/nemo/Nemo';
import { RichText } from '@/components/chat/RichText';
import { AppText } from '@/components/ui';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { speak, stopSpeaking, useVoice } from '@/lib/voice';
import { colors, fonts, radius, shadow, space } from '@/theme';

type Msg = { _id: string; role: 'user' | 'assistant'; content: string; mood?: NemoMood; createdAt: string; failed?: boolean };
type Convo = { _id: string; title: string; messages: Msg[] };
type TurnResult = { conversation: Convo; userMessage: Msg; reply: Msg };

export default function NemoChat() {
  const { user } = useAuth();
  const params = useLocalSearchParams<{ q?: string; c?: string; t?: string }>();
  const [convoId, setConvoId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [aiMode, setAiMode] = useState<boolean | null>(null);
  const [speakOn, setSpeakOn] = useState(false);
  const listRef = useRef<FlatList<Msg>>(null);
  const handledParams = useRef<string | null>(null);

  const lastMood: NemoMood = sending ? 'thinking' : ([...messages].reverse().find((m) => m.role === 'assistant')?.mood ?? 'wave');

  useEffect(() => {
    api<{ items: string[]; ai: boolean }>('/chat/suggestions')
      .then((r) => { setSuggestions(r.items); setAiMode(r.ai); })
      .catch(() => {});
  }, []);

  const send = useCallback(async (raw: string) => {
    const text = raw.trim();
    if (!text || sending) return;
    Haptics.selectionAsync().catch(() => {});
    stopSpeaking();
    const temp: Msg = { _id: `tmp-${Date.now()}`, role: 'user', content: text, createdAt: new Date().toISOString() };
    setMessages((m) => [...m.filter((x) => !x.failed), temp]);
    setInput('');
    setSending(true);
    try {
      const r = convoId
        ? await api<TurnResult>(`/chat/${convoId}/messages`, { method: 'POST', body: { content: text }, timeoutMs: 90000 })
        : await api<TurnResult>('/chat', { method: 'POST', body: { content: text }, timeoutMs: 90000 });
      setConvoId(r.conversation._id);
      setTitle(r.conversation.title);
      setMessages((m) => [...m.filter((x) => x._id !== temp._id), r.userMessage, r.reply]);
      if (speakOn) speak(r.reply.content.replace(/\*\*/g, ''));
    } catch (e: any) {
      setMessages((m) => [...m, { _id: `err-${Date.now()}`, role: 'assistant', mood: 'worried', content: e.message || 'Something went wrong.', createdAt: new Date().toISOString(), failed: true }]);
    } finally {
      setSending(false);
    }
  }, [convoId, sending, speakOn]);

  // Deep links: ?c=<id> opens a past chat, ?c=new starts fresh, ?q=<text> asks a question
  // (from dashboard insights / notifications). ?t makes repeated links unique.
  useEffect(() => {
    const key = `${params.c ?? ''}|${params.q ?? ''}|${params.t ?? ''}`;
    if (key === '||' || handledParams.current === key) return;
    handledParams.current = key;
    if (params.c === 'new') {
      Promise.resolve().then(() => { setConvoId(null); setTitle(''); setMessages([]); });
    } else if (params.c) {
      api<{ conversation: Convo }>(`/chat/${params.c}`)
        .then(({ conversation }) => { setConvoId(conversation._id); setTitle(conversation.title); setMessages(conversation.messages); })
        .catch(() => { setConvoId(null); setMessages([]); });
    }
    if (params.q) Promise.resolve().then(() => send(params.q!));
  }, [params.c, params.q, params.t, send]);

  // Keep the newest message in view (onContentSizeChange alone is unreliable on web).
  useEffect(() => {
    const id = setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 80);
    return () => clearTimeout(id);
  }, [messages.length, sending]);

  const voice = useVoice((text) => send(text));
  const listening = voice.status === 'listening';

  const newChat = () => {
    Haptics.selectionAsync().catch(() => {});
    stopSpeaking();
    setConvoId(null); setTitle(''); setMessages([]); setInput('');
  };

  const retry = () => {
    const lastUser = [...messages].reverse().find((m) => m.role === 'user');
    if (!lastUser) return;
    setMessages((m) => m.filter((x) => !x.failed && x._id !== lastUser._id));
    send(lastUser.content);
  };

  const firstName = (user?.name || '').split(' ')[0];
  const empty = messages.length === 0;

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={styles.header}>
        <Nemo mood={lastMood} size={52} />
        <View style={{ flex: 1 }}>
          <AppText variant="h3" numberOfLines={1}>{title || 'Nemo'}</AppText>
          <AppText variant="small" color={sending ? colors.tealDeep : colors.inkMuted} numberOfLines={1}>
            {sending ? 'Thinking…' : listening ? 'Listening…' : aiMode === false ? 'Offline mode · uses your data' : 'Your money buddy'}
          </AppText>
        </View>
        <HeaderBtn icon={speakOn ? 'volume-high' : 'volume-mute-outline'} label={speakOn ? 'Mute Nemo' : 'Read replies aloud'} active={speakOn} onPress={() => { setSpeakOn((v) => !v); stopSpeaking(); }} />
        <HeaderBtn icon="time-outline" label="Chat history" onPress={() => router.push('/chat-history')} />
        <HeaderBtn icon="create-outline" label="New chat" onPress={newChat} />
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {empty ? (
          <Animated.ScrollView entering={FadeIn} contentContainerStyle={styles.welcome} keyboardShouldPersistTaps="handled">
            <Nemo mood={sending ? 'thinking' : 'wave'} size={140} />
            <AppText variant="h2" center>Hi {firstName || 'there'}! Ask me anything about your money.</AppText>
            <AppText variant="small" color={colors.inkSoft} center>I read your real transactions, budget and goals. I never make up numbers.</AppText>
            <View style={styles.suggestions}>
              {suggestions.map((s, i) => (
                <Animated.View key={s} entering={FadeInDown.delay(60 * i)}>
                  <Pressable onPress={() => send(s)} style={({ pressed }) => [styles.suggestion, pressed && { backgroundColor: colors.tealSoft }]}>
                    <AppText variant="body" style={{ flex: 1 }}>{s}</AppText>
                    <Ionicons name="arrow-forward" size={16} color={colors.tealDeep} />
                  </Pressable>
                </Animated.View>
              ))}
            </View>
          </Animated.ScrollView>
        ) : (
          <FlatList
            ref={listRef}
            data={messages}
            keyExtractor={(m) => m._id}
            contentContainerStyle={styles.list}
            onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: true })}
            renderItem={({ item }) => <Bubble msg={item} onRetry={item.failed ? retry : undefined} />}
            ListFooterComponent={sending ? <Typing /> : undefined}
            keyboardShouldPersistTaps="handled"
          />
        )}

        {voice.error && !listening && <AppText variant="small" color={colors.danger} center style={{ paddingHorizontal: space.lg }}>{voice.error}</AppText>}
        <View style={styles.composer}>
          <View style={[styles.inputWrap, listening && { borderColor: colors.teal }]}>
            <TextInput
              value={listening ? voice.transcript : input}
              onChangeText={setInput}
              placeholder={listening ? 'Listening…' : 'Ask Nemo…'}
              placeholderTextColor={colors.inkMuted}
              style={styles.input}
              multiline
              maxLength={1000}
              editable={!listening}
              onSubmitEditing={() => send(input)}
              submitBehavior="submit"
              returnKeyType="send"
            />
            <Pressable onPress={listening ? voice.stop : voice.start} hitSlop={8} accessibilityLabel={listening ? 'Stop listening' : 'Speak your question'} style={[styles.mic, listening && { backgroundColor: colors.tealSoft }]}>
              <Ionicons name={listening ? 'stop' : 'mic-outline'} size={20} color={listening ? colors.tealDark : colors.inkSoft} />
            </Pressable>
          </View>
          <Pressable
            onPress={() => send(input)}
            disabled={!input.trim() || sending}
            accessibilityLabel="Send"
            style={[styles.send, shadow.button, (!input.trim() || sending) && { opacity: 0.35 }]}
          >
            <Ionicons name="arrow-up" size={22} color={colors.white} />
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function HeaderBtn({ icon, label, onPress, active }: { icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void; active?: boolean }) {
  return (
    <Pressable onPress={onPress} hitSlop={6} accessibilityLabel={label} style={[styles.headerBtn, active && { backgroundColor: colors.tealSoft }]}>
      <Ionicons name={icon} size={20} color={active ? colors.tealDark : colors.ink} />
    </Pressable>
  );
}

function Bubble({ msg, onRetry }: { msg: Msg; onRetry?: () => void }) {
  const mine = msg.role === 'user';
  return (
    <Animated.View entering={mine ? FadeInUp.duration(220) : FadeInDown.duration(260)} style={[styles.row, mine && { justifyContent: 'flex-end' }]}>
      {!mine && <View style={styles.avatar}><Nemo mood={msg.mood ?? 'happy'} size={30} /></View>}
      <View style={[styles.bubble, mine ? styles.mine : styles.theirs, msg.failed && styles.failed]}>
        {mine ? <AppText variant="body" color={colors.white}>{msg.content}</AppText> : <RichText text={msg.content} color={msg.failed ? colors.danger : colors.ink} />}
        {onRetry && (
          <Pressable onPress={onRetry} style={styles.retry} accessibilityRole="button">
            <Ionicons name="refresh" size={14} color={colors.tealDeep} />
            <AppText variant="bodyStrong" color={colors.tealDeep}>Try again</AppText>
          </Pressable>
        )}
      </View>
    </Animated.View>
  );
}

function Typing() {
  return (
    <Animated.View entering={FadeIn} style={[styles.row, { marginTop: space.md }]}>
      <View style={styles.avatar}><Nemo mood="thinking" size={30} /></View>
      <View style={[styles.bubble, styles.theirs, { flexDirection: 'row', gap: 5, paddingVertical: 16 }]}>
        {[0, 1, 2].map((i) => <Dot key={i} delay={i * 160} />)}
      </View>
    </Animated.View>
  );
}

function Dot({ delay }: { delay: number }) {
  const y = useSharedValue(0);
  useEffect(() => {
    const id = setTimeout(() => y.set(withRepeat(withSequence(withTiming(-5, { duration: 280 }), withTiming(0, { duration: 280 })), -1)), delay);
    return () => clearTimeout(id);
  }, [delay, y]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: y.get() }] }));
  return <Animated.View style={[styles.dot, style]} />;
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.lg, paddingVertical: space.sm, borderBottomWidth: 1, borderBottomColor: colors.border },
  headerBtn: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  welcome: { alignItems: 'center', padding: space.xl, gap: space.md },
  suggestions: { width: '100%', gap: space.sm, marginTop: space.md },
  suggestion: { flexDirection: 'row', alignItems: 'center', gap: space.sm, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg, paddingVertical: space.md, paddingHorizontal: space.lg },
  list: { padding: space.lg, gap: space.md },
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: space.sm },
  avatar: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.tealSoft, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  bubble: { maxWidth: '80%', paddingHorizontal: space.lg, paddingVertical: space.md, borderRadius: radius.lg },
  mine: { backgroundColor: colors.ink, borderBottomRightRadius: 6 },
  theirs: { backgroundColor: colors.surface, borderBottomLeftRadius: 6, borderWidth: 1, borderColor: colors.border },
  failed: { backgroundColor: colors.dangerSoft, borderColor: colors.dangerSoft },
  retry: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: space.sm },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.inkMuted },
  composer: { flexDirection: 'row', alignItems: 'flex-end', gap: space.sm, padding: space.md, paddingHorizontal: space.lg },
  inputWrap: { flex: 1, flexDirection: 'row', alignItems: 'flex-end', backgroundColor: colors.surface, borderRadius: 24, borderWidth: 1.5, borderColor: colors.border, paddingLeft: space.lg, paddingRight: 4, minHeight: 48 },
  input: { flex: 1, fontFamily: fonts.medium, fontSize: 16, color: colors.ink, paddingVertical: 12, maxHeight: 120, outlineWidth: 0, outlineStyle: 'none' } as any,
  mic: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', marginBottom: 3 },
  send: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center' },
});
