import { StyleSheet, View } from 'react-native';
import { ChevronRight } from '@/src/components/icons';
import { JobBars, useJobWords } from '@/src/components/domain/JobJourney';
import { TradeTile } from '@/src/components/domain/TradeTile';
import { Card } from '@/src/components/ui/Card';
import { Text } from '@/src/components/ui/Typography';
import { useI18n } from '@/src/i18n';
import { useTheme } from '@/src/theme/ThemeProvider';
import { spacing, typography } from '@/src/theme/metrics';
import type { ClientJob } from '@/src/features/jobs/use-client-jobs';
import { formatBusinessName, formatMoney, formatServiceTitle } from '@/src/utils/format';

/** One job in a list: what it is, where it stands, and who does it. */
export function JobCard({ job, onPress }: { job: ClientJob; onPress: () => void }) {
  const { colors } = useTheme();
  const { date } = useI18n();
  const words = useJobWords();
  const { request, booking, state } = job;
  const who = formatBusinessName(booking?.provider?.businessName ?? request.provider?.businessName ?? '');
  const title = formatServiceTitle(request.title || request.service?.name);
  const day = booking?.scheduledAt ?? request.preferredDate;
  const facts = [
    booking ? who : '',
    booking ? formatMoney(booking.agreedPrice, booking.currency) : '',
    day ? date(day, { day: 'numeric', month: 'short' }) : '',
  ].filter(Boolean);
  const now = words(state, who).title;

  return (
    <Card onPress={onPress} accessibilityLabel={`${title}. ${now}`} style={state.yourTurn ? { backgroundColor: colors.goldSoft } : undefined}>
      <View style={styles.row}>
        <TradeTile of={[request.service?.name, request.title, request.description]} size={56} />
        <View style={styles.fill}>
          <Text style={[typography.bodyStrong, { color: colors.text }]} numberOfLines={1}>{title}</Text>
          <Text style={[typography.small, { color: colors.text }]}>{now}</Text>
          {facts.length ? <Text style={[typography.caption, { color: colors.textMuted }]} numberOfLines={1}>{facts.join(' · ')}</Text> : null}
        </View>
        <ChevronRight size={18} color={colors.textMuted} />
      </View>
      {state.stage === 'closed' || state.stage === 'done' ? null : <JobBars state={state} />}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  fill: { flex: 1, minWidth: 0, gap: 2 },
});
