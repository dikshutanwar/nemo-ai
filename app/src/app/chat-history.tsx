import { ActivityIndicator, FlatList, Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import Animated, { FadeOut, LinearTransition } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { EmptyState } from '@/components/finance/bits';
import { confirm } from '@/components/finance/ModalShell';
import { AppText, Button, Screen } from '@/components/ui';
import { api } from '@/lib/api';
import { useApi } from '@/lib/useApi';
import { colors, radius, space } from '@/theme';

type Item = { _id: string; title: string; updatedAt: string; count: number; preview: string };

function ago(iso: string) {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 7 * 86400) return `${Math.floor(s / 86400)}d ago`;
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

const openChat = (c: string) => {
  router.back();
  router.navigate({ pathname: '/nemo', params: { c, t: String(Date.now()) } });
};

export default function ChatHistory() {
  const { data, loading, error, refresh } = useApi<{ items: Item[] }>('/chat');
  const items = data?.items ?? [];

  const remove = async (item: Item) => {
    if (!(await confirm('Delete this chat?', `"${item.title}" will be removed for good.`))) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
    await api(`/chat/${item._id}`, { method: 'DELETE' }).catch(() => {});
    refresh();
  };

  const clearAll = async () => {
    if (!(await confirm('Delete all chats?', 'Your whole conversation history with Nemo will be removed.', 'Delete all'))) return;
    await api('/chat', { method: 'DELETE' }).catch(() => {});
    refresh();
  };

  return (
    <Screen edges={['top', 'bottom']}>
      <View style={styles.head}>
        <Pressable onPress={() => router.back()} hitSlop={12} accessibilityLabel="Close" style={styles.iconBtn}>
          <Ionicons name="close" size={22} color={colors.ink} />
        </Pressable>
        <AppText variant="h3" style={{ flex: 1, textAlign: 'center' }}>Chat history</AppText>
        {items.length > 0 ? (
          <Pressable onPress={clearAll} hitSlop={8} style={styles.iconBtn} accessibilityLabel="Delete all chats">
            <Ionicons name="trash-bin-outline" size={20} color={colors.danger} />
          </Pressable>
        ) : <View style={styles.iconBtn} />}
      </View>

      {loading && <ActivityIndicator color={colors.teal} style={{ marginTop: space.xl }} />}
      {error && <AppText color={colors.danger} center>{error}</AppText>}
      {!loading && !error && items.length === 0 && (
        <EmptyState mood="sleepy" title="No chats yet" body="Your conversations with Nemo will show up here." />
      )}

      <FlatList
        data={items}
        keyExtractor={(i) => i._id}
        contentContainerStyle={{ padding: space.lg, gap: space.sm }}
        renderItem={({ item }) => (
          <Animated.View exiting={FadeOut} layout={LinearTransition}>
            <Pressable onPress={() => openChat(item._id)} style={({ pressed }) => [styles.item, pressed && { backgroundColor: colors.surfaceAlt }]} accessibilityRole="button">
              <View style={styles.icon}><Ionicons name="chatbubble-ellipses" size={18} color={colors.tealDeep} /></View>
              <View style={{ flex: 1, gap: 2 }}>
                <View style={{ flexDirection: 'row', gap: space.sm }}>
                  <AppText variant="bodyStrong" numberOfLines={1} style={{ flex: 1 }}>{item.title}</AppText>
                  <AppText variant="small" color={colors.inkMuted}>{ago(item.updatedAt)}</AppText>
                </View>
                <AppText variant="small" color={colors.inkSoft} numberOfLines={2}>{item.preview.replace(/\n+/g, ' ')}</AppText>
              </View>
              <Pressable onPress={() => remove(item)} hitSlop={10} accessibilityLabel={`Delete ${item.title}`} style={styles.del}>
                <Ionicons name="trash-outline" size={17} color={colors.inkMuted} />
              </Pressable>
            </Pressable>
          </Animated.View>
        )}
      />

      <View style={{ padding: space.lg }}>
        <Button title="Start a new chat" onPress={() => openChat('new')} icon={<Ionicons name="add" size={20} color={colors.white} />} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.lg, paddingVertical: space.md },
  iconBtn: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  item: { flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: colors.surface, borderRadius: radius.lg, padding: space.md, borderWidth: 1, borderColor: colors.border },
  icon: { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.tealSoft, alignItems: 'center', justifyContent: 'center' },
  del: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
});
