import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import Animated, { FadeIn, FadeInDown, Layout, ZoomIn } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as DocumentPicker from 'expo-document-picker';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { Nemo, type NemoMood } from '@/components/nemo/Nemo';
import { SpeechBubble } from '@/components/nemo/SpeechBubble';
import { AppText, Button, Card, Chip, MoneyInput } from '@/components/ui';
import { useOnboarding } from '@/features/onboarding/OnboardingContext';
import { api } from '@/lib/api';
import { catMeta, EXPENSE_CATEGORIES, formatDate, formatMoney, INCOME_CATEGORIES } from '@/lib/format';
import { colors, radius, space } from '@/theme';

type Tx = { id: string; date: string; description: string; amount: number; type: 'income' | 'expense'; category: string };
type Statement = {
  id: string; fileName: string; pages: number; preview: string; method: 'ai' | 'parser';
  transactions: Tx[];
  summary: { periodStart: string; periodEnd: string; totalIncome: number; totalExpenses: number; transactionCount: number };
};
type Phase = 'pick' | 'selected' | 'processing' | 'review' | 'saving' | 'done' | 'error';

const STAGES = ['Uploading securely', 'Reading every page', 'Finding transactions', 'Sorting into categories', 'Building your summary'];

export default function StatementUpload() {
  const { reload } = useOnboarding();
  const [phase, setPhase] = useState<Phase>('pick');
  const [file, setFile] = useState<DocumentPicker.DocumentPickerAsset | null>(null);
  const [stage, setStage] = useState(0);
  const [statement, setStatement] = useState<Statement | null>(null);
  const [txs, setTxs] = useState<Tx[]>([]);
  const [editing, setEditing] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [applied, setApplied] = useState<{ income: boolean; expenses: string[] } | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => () => { if (timer.current) clearInterval(timer.current); }, []);

  const pick = async () => {
    const res = await DocumentPicker.getDocumentAsync({ type: 'application/pdf', copyToCacheDirectory: true, multiple: false });
    if (res.canceled) return;
    const asset = res.assets[0];
    if (asset.size && asset.size > 15 * 1024 * 1024) {
      setError('That file is larger than 15 MB. Please pick a smaller statement.');
      setPhase('error');
      return;
    }
    setFile(asset);
    setError(null);
    setPhase('selected');
  };

  const analyse = async () => {
    if (!file) return;
    setPhase('processing');
    setStage(0);
    // Staged progress while the server works (each stage ~1.6s, holds on the last one).
    timer.current = setInterval(() => setStage((s) => Math.min(s + 1, STAGES.length - 1)), 1600);
    try {
      const form = new FormData();
      if (Platform.OS === 'web' && file.file) form.append('file', file.file, file.name);
      else form.append('file', { uri: file.uri, name: file.name || 'statement.pdf', type: 'application/pdf' } as any);
      const { statement: s } = await api<{ statement: Statement }>('/statements', { form, timeoutMs: 180000 });
      setStatement(s);
      setTxs(s.transactions);
      setPhase('review');
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    } catch (e: any) {
      setError(e.message);
      setPhase('error');
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
    } finally {
      if (timer.current) clearInterval(timer.current);
    }
  };

  const confirm = async () => {
    if (!statement) return;
    setPhase('saving');
    try {
      const res = await api<{ applied: { income: boolean; expenses: string[] } }>(`/statements/${statement.id}/confirm`, {
        body: { transactions: txs.map(({ id: _id, ...t }) => t) },
      });
      setApplied(res.applied);
      await reload();
      setPhase('done');
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    } catch (e: any) {
      setError(e.message);
      setPhase('review');
    }
  };

  const totals = useMemo(() => ({
    income: txs.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0),
    expense: txs.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0),
  }), [txs]);

  const update = (id: string, patch: Partial<Tx>) => setTxs((list) => list.map((t) => (t.id === id ? { ...t, ...patch } : t)));
  const remove = (id: string) => { setTxs((list) => list.filter((t) => t.id !== id)); setEditing(null); };

  const nemo: Record<Phase, [NemoMood, string]> = {
    pick: ['curious', 'Share last month’s bank statement and I’ll do the boring part.'],
    selected: ['happy', 'Looks good! Ready when you are.'],
    processing: ['thinking', 'Reading it carefully…'],
    review: ['happy', `Found ${txs.length} transactions. Tap any to fix it.`],
    saving: ['thinking', 'Saving to your profile…'],
    done: ['celebrate', 'All done! Your profile just got a lot smarter.'],
    error: ['worried', 'Hmm, I hit a snag with that file.'],
  };
  const [mood, line] = nemo[phase];

  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={12} style={styles.close} accessibilityLabel="Close">
          <Ionicons name="close" size={22} color={colors.ink} />
        </Pressable>
        <AppText variant="h3">Bank statement</AppText>
      </View>

      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        <View style={styles.nemoRow}>
          <Nemo mood={mood} size={phase === 'processing' ? 130 : 100} />
          <SpeechBubble text={line} tone={phase === 'error' ? 'error' : 'default'} style={{ flex: 1, marginLeft: space.sm }} />
        </View>

        {phase === 'pick' && (
          <Animated.View entering={FadeInDown}>
            <Pressable onPress={pick} style={styles.drop} accessibilityRole="button" accessibilityLabel="Choose a PDF statement">
              <View style={styles.dropIcon}><Ionicons name="cloud-upload" size={30} color={colors.tealDeep} /></View>
              <AppText variant="h3">Choose a PDF statement</AppText>
              <AppText variant="small" color={colors.inkMuted} center>Download it from your bank’s app or net banking. Up to 15 MB.</AppText>
            </Pressable>
            <View style={styles.trust}>
              {[
                ['lock-closed', 'Read only. I never see your bank login.'],
                ['eye', 'You review every transaction before it’s saved.'],
                ['trash', 'The PDF itself is not stored after reading.'],
              ].map(([icon, text]) => (
                <View key={text} style={styles.trustRow}>
                  <Ionicons name={icon as any} size={16} color={colors.tealDeep} />
                  <AppText variant="small" color={colors.inkSoft} style={{ flex: 1 }}>{text}</AppText>
                </View>
              ))}
            </View>
          </Animated.View>
        )}

        {phase === 'selected' && file && (
          <Animated.View entering={FadeInDown} style={{ gap: space.lg }}>
            <FilePreview file={file} />
            <Button title="Analyse statement" onPress={analyse} icon={<Ionicons name="sparkles" size={18} color={colors.white} />} />
            <Button title="Choose a different file" variant="ghost" onPress={pick} />
          </Animated.View>
        )}

        {phase === 'processing' && (
          <Animated.View entering={FadeIn} style={{ gap: space.lg }}>
            {file && <FilePreview file={file} compact />}
            <Card style={{ gap: space.md }}>
              {STAGES.map((s, i) => (
                <View key={s} style={styles.stage}>
                  {i < stage ? (
                    <Animated.View entering={ZoomIn}><Ionicons name="checkmark-circle" size={22} color={colors.success} /></Animated.View>
                  ) : i === stage ? (
                    <ActivityIndicator size="small" color={colors.tealDeep} style={{ width: 22 }} />
                  ) : (
                    <Ionicons name="ellipse-outline" size={22} color={colors.border} />
                  )}
                  <AppText variant={i === stage ? 'bodyStrong' : 'body'} color={i > stage ? colors.inkMuted : colors.ink}>{s}</AppText>
                </View>
              ))}
            </Card>
          </Animated.View>
        )}

        {phase === 'error' && (
          <Animated.View entering={FadeInDown} style={{ gap: space.lg }}>
            <Card style={{ backgroundColor: colors.dangerSoft, flexDirection: 'row', gap: space.md }}>
              <Ionicons name="alert-circle" size={22} color={colors.danger} />
              <AppText variant="bodyStrong" color={colors.danger} style={{ flex: 1 }}>{error}</AppText>
            </Card>
            <Button title="Try another file" onPress={pick} />
            <Button title="Skip, I’ll answer questions instead" variant="ghost" onPress={() => router.back()} />
          </Animated.View>
        )}

        {(phase === 'review' || phase === 'saving') && statement && (
          <Animated.View entering={FadeInDown} style={{ gap: space.lg }}>
            <View style={styles.summaryRow}>
              <SummaryTile label="Money in" value={totals.income} color={colors.success} icon="arrow-down" />
              <SummaryTile label="Money out" value={totals.expense} color={colors.danger} icon="arrow-up" />
            </View>
            <AppText variant="small" color={colors.inkMuted}>
              {statement.summary.periodStart && `${formatDate(statement.summary.periodStart, 'long')} – ${formatDate(statement.summary.periodEnd, 'long')} · `}
              {statement.pages} page{statement.pages > 1 ? 's' : ''} · {statement.method === 'ai' ? 'Read by Nemo AI' : 'Read by Nemo’s parser'}
            </AppText>
            {!!statement.preview && (
              <View style={styles.previewBox}>
                <AppText variant="caption" color={colors.inkMuted}>DOCUMENT PREVIEW</AppText>
                <AppText variant="small" color={colors.inkSoft} numberOfLines={6} style={{ fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' }}>{statement.preview}</AppText>
              </View>
            )}
            {error && <AppText variant="small" color={colors.danger}>{error}</AppText>}

            <View style={{ gap: space.sm }}>
              {txs.map((t) => (
                <Animated.View key={t.id} layout={Layout.springify().damping(16)}>
                  <TxRow tx={t} open={editing === t.id} onToggle={() => setEditing(editing === t.id ? null : t.id)} onChange={(p) => update(t.id, p)} onDelete={() => remove(t.id)} />
                </Animated.View>
              ))}
            </View>
          </Animated.View>
        )}

        {phase === 'done' && (
          <Animated.View entering={FadeInDown} style={{ gap: space.lg }}>
            <Card style={{ gap: space.md }}>
              <AppText variant="h3">Here’s what I added</AppText>
              <Bullet text={`${txs.length} transactions saved to your history`} />
              {applied?.income && <Bullet text="Your income, based on the deposits I found" />}
              {!!applied?.expenses.length && <Bullet text={`Monthly estimates for ${applied.expenses.length} spending categories`} />}
              <AppText variant="small" color={colors.inkMuted}>Anything you already told me stays as you said it. You can still edit every answer.</AppText>
            </Card>
          </Animated.View>
        )}
      </ScrollView>

      {(phase === 'review' || phase === 'saving') && (
        <View style={styles.footer}>
          <Button title={`Looks right, save ${txs.length}`} onPress={confirm} loading={phase === 'saving'} disabled={!txs.length} />
        </View>
      )}
      {phase === 'done' && (
        <View style={styles.footer}>
          <Button title="Back to my profile" onPress={() => router.back()} />
        </View>
      )}
    </SafeAreaView>
  );
}

function FilePreview({ file, compact }: { file: DocumentPicker.DocumentPickerAsset; compact?: boolean }) {
  const kb = file.size ? file.size / 1024 : 0;
  return (
    <Card style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
      <View style={[styles.pdfThumb, compact && { width: 40, height: 50 }]}>
        <View style={styles.pdfLines}>
          {[0.9, 0.7, 0.8, 0.6, 0.85].slice(0, compact ? 3 : 5).map((w, i) => <View key={i} style={[styles.pdfLine, { width: `${w * 100}%` }]} />)}
        </View>
        <View style={styles.pdfBadge}><AppText variant="caption" color={colors.white} style={{ fontSize: 9 }}>PDF</AppText></View>
      </View>
      <View style={{ flex: 1 }}>
        <AppText variant="bodyStrong" numberOfLines={1}>{file.name}</AppText>
        <AppText variant="small" color={colors.inkMuted}>{kb > 1024 ? `${(kb / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(kb))} KB`} · PDF document</AppText>
      </View>
      <Ionicons name="checkmark-circle" size={22} color={colors.success} />
    </Card>
  );
}

function SummaryTile({ label, value, color, icon }: { label: string; value: number; color: string; icon: 'arrow-down' | 'arrow-up' }) {
  return (
    <Card style={{ flex: 1, gap: 4 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Ionicons name={icon} size={14} color={color} />
        <AppText variant="small" color={colors.inkSoft}>{label}</AppText>
      </View>
      <AppText variant="h2">{formatMoney(value)}</AppText>
    </Card>
  );
}

function Bullet({ text }: { text: string }) {
  return (
    <View style={{ flexDirection: 'row', gap: space.sm, alignItems: 'center' }}>
      <Ionicons name="checkmark-circle" size={18} color={colors.success} />
      <AppText variant="body" style={{ flex: 1 }}>{text}</AppText>
    </View>
  );
}

function TxRow({ tx, open, onToggle, onChange, onDelete }: {
  tx: Tx; open: boolean; onToggle: () => void; onChange: (p: Partial<Tx>) => void; onDelete: () => void;
}) {
  const meta = catMeta(tx.category);
  const cats = tx.type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
  return (
    <View style={[styles.tx, open && styles.txOpen]}>
      <Pressable onPress={onToggle} style={styles.txHead} accessibilityRole="button" accessibilityLabel={`Edit ${tx.description}`}>
        <View style={[styles.txIcon, { backgroundColor: `${meta.color}1F` }]}>
          <Ionicons name={meta.icon} size={18} color={meta.color} />
        </View>
        <View style={{ flex: 1 }}>
          <AppText variant="bodyStrong" numberOfLines={1}>{tx.description}</AppText>
          <AppText variant="small" color={colors.inkMuted}>{formatDate(tx.date)} · {meta.label}</AppText>
        </View>
        <AppText variant="bodyStrong" color={tx.type === 'income' ? colors.success : colors.ink}>
          {tx.type === 'income' ? '+' : '−'}{formatMoney(tx.amount)}
        </AppText>
      </Pressable>
      {open && (
        <Animated.View entering={FadeIn.duration(180)} style={{ gap: space.md, marginTop: space.md }}>
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            <Chip label="Money out" selected={tx.type === 'expense'} onPress={() => onChange({ type: 'expense', category: 'other' })} />
            <Chip label="Money in" selected={tx.type === 'income'} onPress={() => onChange({ type: 'income', category: 'other' })} />
          </View>
          <MoneyInput value={tx.amount} onChange={(n) => n && onChange({ amount: n })} style={{ width: '100%' }} />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {cats.map((c) => <Chip key={c} label={catMeta(c).label} selected={tx.category === c} onPress={() => onChange({ category: c })} />)}
          </View>
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            <Button title="Remove" variant="danger" size="md" onPress={onDelete} style={{ flex: 1 }} icon={<Ionicons name="trash-outline" size={16} color={colors.danger} />} />
            <Button title="Done" size="md" onPress={onToggle} style={{ flex: 1 }} />
          </View>
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  header: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.xl, paddingVertical: space.sm },
  close: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  body: { paddingHorizontal: space.xl, paddingBottom: space.xxl },
  nemoRow: { flexDirection: 'row', alignItems: 'center', marginVertical: space.lg },
  drop: {
    alignItems: 'center', gap: space.sm, padding: space.xxl, borderRadius: radius.xl,
    borderWidth: 2, borderStyle: 'dashed', borderColor: colors.teal, backgroundColor: colors.surface,
  },
  dropIcon: { width: 64, height: 64, borderRadius: 32, backgroundColor: colors.tealSoft, alignItems: 'center', justifyContent: 'center', marginBottom: space.sm },
  trust: { gap: space.sm, marginTop: space.xl },
  trustRow: { flexDirection: 'row', gap: space.sm, alignItems: 'center' },
  stage: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  previewBox: { gap: 4, padding: space.md, borderRadius: radius.md, backgroundColor: colors.surfaceAlt },
  summaryRow: { flexDirection: 'row', gap: space.md },
  pdfThumb: { width: 52, height: 66, borderRadius: 8, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, padding: 7, justifyContent: 'space-between' },
  pdfLines: { gap: 4 },
  pdfLine: { height: 3, borderRadius: 2, backgroundColor: '#D8CFC5' },
  pdfBadge: { alignSelf: 'flex-start', backgroundColor: colors.danger, borderRadius: 4, paddingHorizontal: 4, paddingVertical: 1 },
  tx: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: space.md },
  txOpen: { borderWidth: 1.5, borderColor: colors.teal },
  txHead: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  txIcon: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  footer: { paddingHorizontal: space.xl, paddingVertical: space.md, borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.bg },
});
