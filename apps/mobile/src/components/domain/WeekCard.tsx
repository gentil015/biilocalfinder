import { useQuery } from '@tanstack/react-query';
import { useRouter, type Href } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { CheckCircle2, TrendingUp } from '@/src/components/icons';
import { Button } from '@/src/components/ui/Button';
import { Card, SectionHeader } from '@/src/components/ui/Card';
import { Text } from '@/src/components/ui/Typography';
import { useI18n } from '@/src/i18n';
import { growthApi, type GoalStep } from '@/src/services/api/endpoints/growth';
import { useTheme } from '@/src/theme/ThemeProvider';
import { spacing, typography } from '@/src/theme/metrics';

const WHERE: Record<GoalStep, Href> = {
  reply: '/provider/requests',
  hours: '/availability',
  price: '/provider/services',
  photo: '/provider/profile',
  work: '/provider/portfolio',
  city: '/provider/service-areas',
  photos: '/provider/portfolio',
};

export const useProviderWeek = () => useQuery({ queryKey: ['provider', 'week'], queryFn: growthApi.week, staleTime: 60_000 });

/** How many people looked this week, and one thing to do about it. */
export function WeekCard() {
  const { t } = useI18n();
  const { colors } = useTheme();
  const router = useRouter();
  const { data: week } = useProviderWeek();
  if (!week) return null;
  const { goal } = week;
  const steps = goal && goal.step === 'photos' ? goal.total : 0;
  return (
    <View>
      <SectionHeader title={t('goal.title')} />
      <Card>
        <View style={styles.row}>
          <TrendingUp size={22} color={colors.text} />
          <View style={styles.fill}>
            <Text style={[typography.bodyStrong, { color: colors.text }]}>{t('goal.people', { count: week.people })}</Text>
            <Text style={[typography.small, { color: colors.textMuted }]}>{t('goal.before', { count: week.before })}</Text>
          </View>
        </View>
        {goal ? (
          <View style={[styles.goal, { backgroundColor: colors.goldSoft }]}>
            <Text style={[typography.bodyStrong, { color: colors.text }]}>{t(`goal.${goal.step}`, { left: goal.left })}</Text>
            {goal.step === 'reply' ? null : <Text style={[typography.small, { color: colors.textSecondary }]}>{t('goal.why')}</Text>}
            {steps ? (
              <View style={styles.bars} importantForAccessibility="no-hide-descendants">
                {Array.from({ length: steps }, (_, index) => (
                  <View key={index} style={[styles.bar, { backgroundColor: index < goal.total - goal.left ? colors.gold : colors.surface }]} />
                ))}
              </View>
            ) : null}
            <Button label={t('goal.do')} size="sm" onPress={() => router.push(WHERE[goal.step])} />
          </View>
        ) : (
          <View style={styles.row}>
            <CheckCircle2 size={20} color={colors.success} />
            <Text style={[typography.small, styles.fill, { color: colors.textSecondary }]}>{t('goal.done')}</Text>
          </View>
        )}
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  fill: { flex: 1, minWidth: 0 },
  goal: { padding: spacing.lg, borderRadius: 18, gap: spacing.sm },
  bars: { flexDirection: 'row', gap: spacing.xs },
  bar: { flex: 1, height: 8, borderRadius: 4 },
});
