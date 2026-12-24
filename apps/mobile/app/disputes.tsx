import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { RefreshControl, StyleSheet, View } from 'react-native';
import { RoleGuardLoading } from '@/src/components/layout/RoleGuardLoading';
import { AppScreenHeader } from '@/src/components/ui/AppScreenHeader';
import { Badge } from '@/src/components/ui/Badges';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { Screen } from '@/src/components/ui/Screen';
import { ListSkeleton } from '@/src/components/ui/Skeleton';
import { ErrorState } from '@/src/components/ui/States';
import { Text } from '@/src/components/ui/Typography';
import { useRoleGuard } from '@/src/hooks/useRoleGuard';
import { useI18n } from '@/src/i18n';
import { parityCustomerApi } from '@/src/services/api/endpoints/parity-customer';
import { useTheme } from '@/src/theme/ThemeProvider';
import { spacing, typography } from '@/src/theme/metrics';
import { problemLabel, problemStatus } from '@/src/utils/dispute';

export default function ProblemsScreen() {
  const { t, date } = useI18n();
  const { ready } = useRoleGuard(['CLIENT', 'PROVIDER']);
  const router = useRouter();
  const { colors } = useTheme();
  const problems = useQuery({ queryKey: ['disputes', 'mine'], queryFn: () => parityCustomerApi.myDisputes() });
  if (!ready) return <RoleGuardLoading />;

  // Those still open first; the server already sorts by date.
  const items = [...(problems.data ?? [])].sort(
    (a, b) => Number(problemStatus(b.status).open) - Number(problemStatus(a.status).open),
  );
  const small = [typography.small, { color: colors.textSecondary }];

  return (
    <Screen
      contentStyle={styles.page}
      refreshControl={
        <RefreshControl refreshing={problems.isRefetching} onRefresh={() => void problems.refetch()} tintColor={colors.primary} />
      }
    >
      <AppScreenHeader title={t('core.jobProblems')} />
      {problems.isError ? (
        <ErrorState message={t('core.loadError')} onRetry={() => void problems.refetch()} />
      ) : problems.isPending ? (
        <ListSkeleton rows={3} />
      ) : items.length === 0 ? (
        <Text style={[typography.body, { color: colors.textSecondary }]}>{t('core.noProblems')}</Text>
      ) : (
        items.map((item) => {
          const status = problemStatus(item.status);
          return (
            <Card key={item.id} onPress={() => router.push({ pathname: '/disputes/[id]', params: { id: item.id } })}>
              <View style={styles.row}>
                <Text style={[typography.bodyStrong, styles.fill, { color: colors.text }]}>{t(problemLabel(item.category))}</Text>
                <Badge label={t(status.label)} tone={status.tone} />
              </View>
              <Text style={small} numberOfLines={2}>{item.reason}</Text>
              <Text style={small}>{date(item.createdAt, { dateStyle: 'medium' })}</Text>
            </Card>
          );
        })
      )}
      <Button label={t('core.reportProblem')} onPress={() => router.push('/disputes/new')} fullWidth />
    </Screen>
  );
}

const styles = StyleSheet.create({
  page: { gap: spacing.md, paddingBottom: spacing.xxxl },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  fill: { flex: 1 },
});
