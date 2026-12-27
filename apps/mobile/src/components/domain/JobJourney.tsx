import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { Check } from '@/src/components/icons';
import { Card } from '@/src/components/ui/Card';
import { Text } from '@/src/components/ui/Typography';
import { useI18n } from '@/src/i18n';
import { useTheme } from '@/src/theme/ThemeProvider';
import { radius, spacing, typography } from '@/src/theme/metrics';
import { JOB_STEPS, type JobState } from '@/src/utils/job-journey';

/** One short line and one sentence: what is happening, and what to do. */
export function useJobWords() {
  const { t } = useI18n();
  return ({ stage, prices }: JobState, who?: string, day?: string): { title: string; body: string } => {
    const provider = who || t('core.theProvider');
    switch (stage) {
      case 'waiting':
        return { title: t('core.jobWaiting'), body: t('core.jobWaitingBody') };
      case 'choose':
        return { title: prices > 1 ? t('core.jobPrices', { count: prices }) : t('core.jobPrice'), body: t(prices > 1 ? 'core.jobPricesBody' : 'core.jobPriceBody') };
      case 'asked':
        return { title: t('core.jobAsked'), body: t('core.jobAskedBody') };
      case 'agreed':
        return { title: t('core.jobAgreed', { provider }), body: t('core.jobAgreedBody') };
      case 'ready':
        return day
          ? { title: t('core.jobReady'), body: t('core.jobReadyDay', { provider, date: day }) }
          : { title: t('core.jobReady'), body: t('core.jobReadyNoDay', { provider }) };
      case 'working':
        return { title: t('core.jobWorking'), body: t('core.jobWorkingBody', { provider }) };
      case 'done':
        return { title: t('core.jobDone'), body: t('core.jobDoneBody') };
      default:
        return { title: t('core.jobClosed'), body: t('core.jobClosedBody') };
    }
  };
}

/** Four thin bars, for lists. */
export function JobBars({ state }: { state: JobState }) {
  const { colors } = useTheme();
  return (
    <View style={styles.bars} accessible={false}>
      {JOB_STEPS.map((step, index) => (
        <View
          key={step}
          style={[styles.bar, { backgroundColor: index < state.finished ? colors.primary : index === state.finished && state.stage !== 'closed' ? colors.gold : colors.border }]}
        />
      ))}
    </View>
  );
}

/** The top of a job: four steps, then what to do now. */
export function JobJourney({ state, title, body, children }: { state: JobState; title: string; body: string; children?: ReactNode }) {
  const { colors } = useTheme();
  const { t } = useI18n();
  return (
    <Card style={[styles.card, state.yourTurn && { backgroundColor: colors.goldSoft }]}>
      {state.stage === 'closed' ? null : (
        <View
          style={styles.steps}
          accessible
          accessibilityLabel={t('core.stepOf', { step: Math.min(state.finished + 1, JOB_STEPS.length), total: JOB_STEPS.length })}
        >
          {JOB_STEPS.map((step, index) => {
            const finished = index < state.finished;
            const now = index === state.finished;
            return (
              <View key={step} style={styles.step}>
                <View style={styles.line}>
                  <View style={[styles.rail, { backgroundColor: index === 0 ? 'transparent' : index <= state.finished ? colors.primary : colors.borderStrong }]} />
                  <View
                    style={[
                      styles.dot,
                      { backgroundColor: finished ? colors.primary : now ? colors.gold : colors.surfaceElevated, borderColor: finished ? colors.primary : now ? colors.gold : colors.borderStrong },
                    ]}
                  >
                    {finished ? (
                      <Check size={14} color={colors.textOnPrimary} />
                    ) : (
                      <Text style={[typography.caption, styles.number, { color: now ? '#17181A' : colors.textMuted }]}>{index + 1}</Text>
                    )}
                  </View>
                  <View style={[styles.rail, { backgroundColor: index === JOB_STEPS.length - 1 ? 'transparent' : index < state.finished ? colors.primary : colors.borderStrong }]} />
                </View>
                <Text style={[typography.caption, styles.center, { color: finished || now ? colors.text : colors.textMuted, fontWeight: now ? '700' : '500' }]}>{t(step)}</Text>
              </View>
            );
          })}
        </View>
      )}
      <View style={styles.words}>
        <Text accessibilityRole="header" style={[typography.h3, { color: colors.text }]}>{title}</Text>
        <Text style={[typography.body, { color: colors.textSecondary }]}>{body}</Text>
      </View>
      {children}
    </Card>
  );
}

/** What will happen after sending, so nobody wonders if it worked. */
export function NextSteps() {
  const { colors } = useTheme();
  const { t } = useI18n();
  return (
    <View style={styles.next}>
      {(['core.next1', 'core.next2', 'core.next3'] as const).map((key, index) => (
        <View key={key} style={styles.nextRow}>
          <View style={[styles.dot, { backgroundColor: colors.background, borderColor: colors.background }]}>
            <Text style={[typography.caption, styles.number, { color: colors.text }]}>{index + 1}</Text>
          </View>
          <Text style={[typography.small, styles.fill, { color: colors.textSecondary }]}>{t(key)}</Text>
        </View>
      ))}
    </View>
  );
}

const DOT = 26;

const styles = StyleSheet.create({
  card: { gap: spacing.lg },
  bars: { flexDirection: 'row', gap: 4 },
  bar: { flex: 1, height: 5, borderRadius: radius.pill },
  steps: { flexDirection: 'row', marginHorizontal: -spacing.sm },
  step: { flex: 1, minWidth: 0, alignItems: 'center', gap: 6 },
  line: { flexDirection: 'row', alignItems: 'center', alignSelf: 'stretch' },
  rail: { flex: 1, height: 2 },
  dot: { width: DOT, height: DOT, borderRadius: DOT / 2, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  number: { fontWeight: '700' },
  center: { textAlign: 'center' },
  words: { gap: spacing.xs },
  next: { gap: spacing.sm },
  nextRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  fill: { flex: 1, minWidth: 0 },
});
