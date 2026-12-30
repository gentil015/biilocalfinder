import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { CalendarX2, UserX, Wrench } from '@/src/components/icons';
import { PageHero } from '@/src/components/layout/PageHero';
import { Button } from '@/src/components/ui/Button';
import { Card, SectionHeader } from '@/src/components/ui/Card';
import { Screen } from '@/src/components/ui/Screen';
import { Text } from '@/src/components/ui/Typography';
import { useI18n } from '@/src/i18n';
import { useAuthStore } from '@/src/stores/auth.store';
import { useTheme } from '@/src/theme/ThemeProvider';
import { spacing, typography } from '@/src/theme/metrics';

const WHEN = [
  { Icon: UserX, title: 'promise.NO_SHOW', body: 'promise.noShowBody' },
  { Icon: CalendarX2, title: 'promise.CANCELLED', body: 'promise.cancelledBody' },
  { Icon: Wrench, title: 'promise.BAD_WORK', body: 'promise.badWorkBody' },
] as const;
const STEPS = [
  ['promise.step1', 'promise.step1Body'],
  ['promise.step2', 'promise.step2Body'],
  ['promise.step3', 'promise.step3Body'],
] as const;
const RULES = ['promise.rule1', 'promise.rule2', 'promise.rule3', 'promise.rule4', 'promise.rule5'] as const;

/** What the BII Promise is, as on the website. */
export default function PromiseScreen() {
  const { t } = useI18n();
  const { colors } = useTheme();
  const router = useRouter();
  const guest = useAuthStore((state) => state.status === 'anonymous');
  const line = (title: string, body: string) => (
    <View style={styles.words}>
      <Text style={[typography.bodyStrong, { color: colors.text }]}>{title}</Text>
      <Text style={[typography.small, { color: colors.textSecondary }]}>{body}</Text>
    </View>
  );
  return (
    <Screen padded={false} contentStyle={styles.page}>
      <PageHero back title={t('promise.title')} subtitle={t('promise.intro')} />
      <View style={styles.body}>
        <View>
          <SectionHeader title={t('promise.when')} />
          <Card style={styles.list}>
            {WHEN.map(({ Icon, title, body }) => (
              <View key={title} style={styles.row}>
                <View style={[styles.round, { backgroundColor: colors.background }]}><Icon size={20} color={colors.text} /></View>
                {line(t(title), t(body))}
              </View>
            ))}
          </Card>
        </View>
        <View>
          <SectionHeader title={t('promise.steps')} />
          <Card style={styles.list}>
            {STEPS.map(([title, body], index) => (
              <View key={title} style={styles.row}>
                <View style={[styles.round, { backgroundColor: colors.gold }]}><Text style={[typography.bodyStrong, { color: colors.onSun }]}>{index + 1}</Text></View>
                {line(t(title), t(body))}
              </View>
            ))}
          </Card>
        </View>
        <View>
          <SectionHeader title={t('promise.rules')} />
          <View style={styles.rules}>
            {RULES.map((rule) => (
              <View key={rule} style={styles.rule}>
                <Text style={[typography.body, { color: colors.textMuted }]}>•</Text>
                <Text style={[typography.body, styles.words, { color: colors.text }]}>{t(rule)}</Text>
              </View>
            ))}
          </View>
        </View>
        <View style={styles.rules}>
          <Button label={t('promise.find')} onPress={() => router.push('/explore')} fullWidth />
          {guest ? null : <Button label={t('promise.bookings')} variant="secondary" onPress={() => router.push('/requests')} fullWidth />}
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  page: { paddingBottom: spacing.xxl },
  body: { padding: spacing.lg, gap: spacing.xl },
  list: { gap: spacing.lg },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  round: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  words: { flex: 1, minWidth: 0, gap: 2 },
  rules: { gap: spacing.sm },
  rule: { flexDirection: 'row', gap: spacing.sm },
});
