import { Alert, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { AppText, Button, Screen } from '@/components/ui';
import { colors, space } from '@/theme';

/** Chrome for add/edit sheets: close, title, optional delete, sticky save. */
export function ModalShell({ title, children, onSave, saving, saveLabel = 'Save', onDelete, error }: {
  title: string;
  children: React.ReactNode;
  onSave: () => void;
  saving?: boolean;
  saveLabel?: string;
  onDelete?: () => void;
  error?: string | null;
}) {
  return (
    <Screen keyboard edges={['top', 'bottom']}>
      <View style={styles.head}>
        <Pressable onPress={() => router.back()} hitSlop={12} accessibilityLabel="Close" style={styles.iconBtn}>
          <Ionicons name="close" size={22} color={colors.ink} />
        </Pressable>
        <AppText variant="h3" style={{ flex: 1, textAlign: 'center' }}>{title}</AppText>
        {onDelete ? (
          <Pressable onPress={onDelete} hitSlop={12} accessibilityLabel="Delete" style={styles.iconBtn}>
            <Ionicons name="trash-outline" size={20} color={colors.danger} />
          </Pressable>
        ) : <View style={styles.iconBtn} />}
      </View>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">{children}</ScrollView>
      <View style={styles.foot}>
        {error ? <AppText variant="small" color={colors.danger} center>{error}</AppText> : null}
        <Button title={saveLabel} onPress={onSave} loading={saving} />
      </View>
    </Screen>
  );
}

/** Cross-platform confirm (Alert.alert has no buttons on web). */
export function confirm(title: string, message: string, destructive = 'Delete'): Promise<boolean> {
  if (Platform.OS === 'web') return Promise.resolve(globalThis.confirm?.(`${title}\n\n${message}`) ?? true);
  return new Promise((resolve) => {
    Alert.alert(title, message, [
      { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
      { text: destructive, style: 'destructive', onPress: () => resolve(true) },
    ]);
  });
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.lg, paddingVertical: space.md },
  iconBtn: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  body: { paddingHorizontal: space.lg, paddingBottom: space.lg, gap: space.xl },
  foot: { padding: space.lg, gap: space.sm },
});
