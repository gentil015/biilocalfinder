import { Image } from 'expo-image';
import { Redirect, useRouter } from 'expo-router';
import { RefreshControl, StyleSheet, View } from 'react-native';
import { Plus } from '@/src/components/icons';
import { Progress } from '@/src/components/domain/PlanProgress';
import { PageHero } from '@/src/components/layout/PageHero';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { Screen } from '@/src/components/ui/Screen';
import { ListSkeleton } from '@/src/components/ui/Skeleton';
import { EmptyState, ErrorState } from '@/src/components/ui/States';
import { Text } from '@/src/components/ui/Typography';
import { daysLeft, usePlans, usePlanWords } from '@/src/features/plans/use-plans';
import { useI18n } from '@/src/i18n';
import { useAuthStore } from '@/src/stores/auth.store';
import { useTheme } from '@/src/theme/ThemeProvider';
import { spacing, typography } from '@/src/theme/metrics';

/** All events of a client, the next one first. */
export default function PlansScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { t } = useI18n();
  const words = usePlanWords();
  const status = useAuthStore((state) => state.status);
  const plans = usePlans(status === 'authenticated');
  if (status === 'anonymous') return <Redirect href={{ pathname: '/login', params: { redirect: '/plans' } }} />;

  return (
    <Screen
      padded={false}
      contentStyle={styles.page}
      refreshControl={<RefreshControl refreshing={plans.isRefetching} onRefresh={() => void plans.refetch()} tintColor={colors.text} />}
    >
      <PageHero
        back
        picture={<Image source={require('../assets/rooms/party.webp')} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="right" accessible={false} />}
        title={t('plans.title')}
        subtitle={t('plans.subtitle')}
      />
      <View style={styles.body}>
        {plans.isError ? (
          <ErrorState message={t('core.loadError')} onRetry={() => void plans.refetch()} />
        ) : !plans.data ? (
          <ListSkeleton rows={2} />
        ) : plans.data.length === 0 ? (
          <EmptyState title={t('plans.none')} message={t('plans.bannerBody')} actionLabel={t('plans.start')} onAction={() => router.push('/plan/new')} />
        ) : (
          <>
            <Button label={t('plans.new')} icon={<Plus size={18} />} onPress={() => router.push('/plan/new')} fullWidth />
            {plans.data.map((plan) => {
              const left = daysLeft(plan.date);
              return (
                <Card key={plan.id} onPress={() => router.push({ pathname: '/plan/[id]', params: { id: plan.id } })}>
                  <View style={styles.row}>
                    <View style={styles.fill}>
                      <Text style={[typography.h3, { color: colors.text }]}>{t(`plans.kind.${plan.kind}`)}</Text>
                      <Text style={[typography.small, { color: colors.textMuted }]}>{words.facts(plan)}</Text>
                    </View>
                    {left === null ? null : (
                      <View style={styles.left}>
                        <Text style={[typography.h2, { color: colors.text }]}>{left}</Text>
                        <Text style={[typography.caption, { color: colors.textMuted }]}>{t('plans.daysLeft')}</Text>
                      </View>
                    )}
                  </View>
                  <Progress ready={plan.ready} total={plan.total} />
                </Card>
              );
            })}
          </>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  page: { paddingBottom: spacing.xxl },
  body: { padding: spacing.lg, gap: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  fill: { flex: 1, minWidth: 0, gap: 2 },
  left: { alignItems: 'center' },
});
