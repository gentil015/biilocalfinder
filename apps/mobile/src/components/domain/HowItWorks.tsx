import { StyleSheet, View } from 'react-native';
import { SectionHeader } from '@/src/components/ui/Card';
import { Text } from '@/src/components/ui/Typography';
import { useI18n } from '@/src/i18n';
import { useTheme } from '@/src/theme/ThemeProvider';
import { radius, spacing, typography } from '@/src/theme/metrics';

const STEPS = ['core.how1', 'core.how2', 'core.how3'] as const;

/** From asking to paying, in three lines. */
export function HowItWorks() {
  const { t } = useI18n();
  const { colors } = useTheme();
  return (
    <View>
      <SectionHeader title={t('core.howTitle')} />
      <View style={[styles.card, { backgroundColor: colors.surface }]}>
        {STEPS.map((step, index) => (
          <View key={step} style={styles.step}>
            <View style={[styles.number, { backgroundColor: colors.gold }]}>
              <Text style={[typography.bodyStrong, { color: colors.onSun }]}>{index + 1}</Text>
            </View>
            <Text style={[typography.body, styles.words, { color: colors.text }]}>{t(step)}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.lg, padding: spacing.lg, borderRadius: radius.xl },
  step: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  number: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  words: { flex: 1, minWidth: 0 },
});
