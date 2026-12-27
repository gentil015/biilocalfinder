import { StyleSheet, View } from 'react-native';
import { Text } from '@/src/components/ui/Typography';
import { useI18n } from '@/src/i18n';
import { useTheme } from '@/src/theme/ThemeProvider';
import { spacing, typography } from '@/src/theme/metrics';

/** How much of an event is arranged: words and a bar. */
export function Progress({ ready, total }: { ready: number; total: number }) {
  const { t } = useI18n();
  const { colors } = useTheme();
  return (
    <View style={styles.root}>
      <View style={styles.words}>
        <Text style={[typography.small, { color: colors.textSecondary }]}>{t('plans.ready')}</Text>
        <Text style={[typography.small, styles.bold, { color: colors.text }]}>{ready} / {total}</Text>
      </View>
      <View style={[styles.bar, { backgroundColor: colors.surfaceMuted }]}>
        <View style={[styles.bar, { backgroundColor: colors.gold, width: `${total ? (ready / total) * 100 : 0}%` }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.xs },
  words: { flexDirection: 'row', justifyContent: 'space-between' },
  bold: { fontWeight: '700' },
  bar: { height: 8, borderRadius: 4, overflow: 'hidden' },
});
