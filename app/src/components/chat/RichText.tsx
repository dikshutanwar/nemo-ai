import { View } from 'react-native';
import { AppText } from '@/components/ui';
import { colors } from '@/theme';

/** Minimal markdown for chat replies: line breaks, "-"/"•" bullets and **bold**. */
export function RichText({ text, color = colors.ink }: { text: string; color?: string }) {
  const lines = text.split('\n').filter((l, i, a) => l.trim() || (i > 0 && a[i - 1].trim()));
  return (
    <View style={{ gap: 4 }}>
      {lines.map((line, i) => {
        const bullet = /^\s*([-•*]|\d+\.)\s+/.exec(line);
        const body = bullet ? line.slice(bullet[0].length) : line;
        const parts = body.split(/(\*\*[^*]+\*\*)/g).filter(Boolean);
        const inline = parts.map((p, j) =>
          p.startsWith('**') && p.endsWith('**')
            ? <AppText key={j} variant="bodyStrong" color={color}>{p.slice(2, -2)}</AppText>
            : p.replace(/^#+\s*/, ''),
        );
        if (!bullet) return <AppText key={i} variant="body" color={color}>{inline}</AppText>;
        return (
          <View key={i} style={{ flexDirection: 'row', gap: 6, paddingLeft: 2 }}>
            <AppText variant="body" color={color}>{/\d/.test(bullet[1]) ? bullet[1] : '•'}</AppText>
            <AppText variant="body" color={color} style={{ flex: 1 }}>{inline}</AppText>
          </View>
        );
      })}
    </View>
  );
}
