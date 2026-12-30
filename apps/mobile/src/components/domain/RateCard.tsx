import { StyleSheet, View } from 'react-native';
import { Star } from '@/src/components/icons';
import { Card } from '@/src/components/ui/Card';
import { Text } from '@/src/components/ui/Typography';
import type { ClientJob } from '@/src/features/jobs/use-client-jobs';
import { useI18n } from '@/src/i18n';
import { useTheme } from '@/src/theme/ThemeProvider';
import { spacing, typography } from '@/src/theme/metrics';
import { formatBusinessName } from '@/src/utils/format';

/** Asks for the stars of a finished job. The job's own page has the form. */
export function RateCard({ job, onPress }: { job: ClientJob; onPress: () => void }) {
  const { t, workTitle } = useI18n();
  const { colors } = useTheme();
  const who = formatBusinessName(job.booking?.provider?.businessName ?? '');
  return (
    <Card onPress={onPress} accessibilityLabel={`${t('rate.ask', { name: who })} ${t('rate.press')}`} style={[styles.card, { backgroundColor: colors.goldSoft }]}>
      <Text style={[typography.h3, { color: colors.text }]}>{t('rate.ask', { name: who })}</Text>
      <Text style={[typography.small, { color: colors.textSecondary }]}>{workTitle(job.request.title || job.request.service?.name)}</Text>
      <View style={styles.stars}>
        {[1, 2, 3, 4, 5].map((star) => <Star key={star} size={28} color={colors.gold} />)}
      </View>
      <Text style={[typography.bodyStrong, { color: colors.text }]}>{t('rate.press')}</Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.sm },
  stars: { flexDirection: 'row', gap: spacing.sm },
});
