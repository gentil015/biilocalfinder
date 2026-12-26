import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { RefreshControl, StyleSheet, View } from 'react-native';
import { ArrowRight, Bell, ChevronRight } from '@/src/components/icons';
import { SkyScene } from '@/src/components/layout/SkyScene';
import { HeroIconButton } from '@/src/components/layout/SkyHero';
import { ProviderCard } from '@/src/components/domain/ProviderCard';
import { TradeTile } from '@/src/components/domain/TradeTile';
import { Button } from '@/src/components/ui/Button';
import { Card, SectionHeader } from '@/src/components/ui/Card';
import { Notice } from '@/src/components/ui/Notice';
import { Press } from '@/src/components/ui/Press';
import { Rise } from '@/src/components/ui/Rise';
import { Screen } from '@/src/components/ui/Screen';
import { ListSkeleton } from '@/src/components/ui/Skeleton';
import { EmptyState } from '@/src/components/ui/States';
import { Text } from '@/src/components/ui/Typography';
import { AskAi } from '@/src/features/find/AskAi';
import { useCategories, useMyRequests, useProviderSearch } from '@/src/hooks/queries';
import { useI18n } from '@/src/i18n';
import { useStatusLabels } from '@/src/i18n/status';
import { useAppStore } from '@/src/stores/app.store';
import { useAuthStore } from '@/src/stores/auth.store';
import { useTheme } from '@/src/theme/ThemeProvider';
import { borderWidth, radius, spacing, typography } from '@/src/theme/metrics';
import { tradeFor } from '@/src/theme/trades';
import type { Category, ServiceRequestItem } from '@/src/types/api';
import { formatServiceTitle } from '@/src/utils/format';
import { requestStage } from '@/src/utils/request-stage';

/** The categories that own services; home repairs lead because they are needed most. */
function leaves(tree: Category[]): Category[] {
  return [...tree]
    .sort((a, b) => Number(b.slug === 'home-services') - Number(a.slug === 'home-services'))
    .flatMap((root) => (root.children?.length ? root.children : [root]));
}

export default function CustomerHomeScreen() {
  const { t } = useI18n();
  const router = useRouter();
  const { colors } = useTheme();
  const statusLabels = useStatusLabels();
  const user = useAuthStore((state) => state.user);
  const place = useAppStore((state) => state.selectedLocation);
  const categories = useCategories();
  const requests = useMyRequests();
  const near = place?.latitude !== undefined && place?.longitude !== undefined ? { lat: place.latitude, lng: place.longitude } : {};
  const providers = useProviderSearch({ ...near, sort: 'recommended', limit: 6 });

  const jobs = useMemo(() => {
    const live = (requests.data ?? []).filter((request) => requestStage(request) !== 'past');
    // Offers waiting for an answer come first.
    const urgency = (request: ServiceRequestItem) => Number(requestStage(request) === 'offered');
    return live.sort((a, b) => urgency(b) - urgency(a)).slice(0, 3);
  }, [requests.data]);

  const refreshing = categories.isRefetching || requests.isRefetching || providers.isRefetching;
  const refresh = () => void Promise.all([categories.refetch(), requests.refetch(), providers.refetch()]);

  return (
    <Screen
      sky
      padded={false}
      contentStyle={styles.screen}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.gold} />}
    >
      <View style={styles.hero}>
        <SkyScene hills={HILLS} sun={88} />
        <View style={styles.row}>
          <Text style={[typography.bodyStrong, styles.fill, { color: colors.white }]} numberOfLines={1}>
            {user?.firstName ? `${t('core.hello')}, ${user.firstName}` : t('core.hello')}
          </Text>
          <HeroIconButton
            icon={<Bell size={20} color={colors.white} />}
            label={t('core.notifications')}
            onPress={() => router.push('/notifications')}
          />
        </View>
        <Text accessibilityRole="header" style={[typography.hero, { color: colors.white }]}>{t('core.whatHelp')}</Text>
        <Text style={[typography.body, styles.heroText]}>{t('core.helpFree')}</Text>
      </View>

      <Rise style={styles.ask}>
        <AskAi />
      </Rise>

      <View style={styles.body}>
        {jobs.length > 0 ? (
          <View>
            <SectionHeader title={t('core.myJobs')} />
            <Card style={styles.list}>
              {jobs.map((job, index) => (
                <Press
                  key={job.id}
                  accessibilityRole="button"
                  accessibilityLabel={`${formatServiceTitle(job.title)}. ${statusLabels.request(job.status)}`}
                  onPress={() => router.push({ pathname: '/request/[id]', params: { id: job.id } })}
                  style={[styles.job, index > 0 && { borderTopColor: colors.border, borderTopWidth: borderWidth.thin }]}
                >
                  <TradeTile of={[job.service?.name, job.title, job.description]} size={48} />
                  <View style={[styles.fill, styles.tight]}>
                    <Text style={[typography.bodyStrong, { color: colors.text }]} numberOfLines={1}>{formatServiceTitle(job.title)}</Text>
                    <View style={styles.row}>
                      <View style={[styles.dot, { backgroundColor: job.quotes?.length ? colors.gold : colors.borderStrong }]} />
                      <Text style={[typography.small, styles.fill, { color: colors.textSecondary }]} numberOfLines={1}>{statusLabels.request(job.status)}</Text>
                    </View>
                  </View>
                  <ChevronRight size={18} color={colors.textMuted} />
                </Press>
              ))}
            </Card>
          </View>
        ) : null}

        {categories.data?.length ? (
          <View>
            <SectionHeader title={t('core.chooseService')} />
            <View style={styles.grid}>
              {leaves(categories.data).map((category) => {
                const { icon: Icon, color, ink } = tradeFor(category.name, category.slug);
                return (
                  <Press
                    key={category.id}
                    accessibilityRole="button"
                    accessibilityLabel={category.name}
                    onPress={() => router.push({ pathname: '/explore', params: { q: category.name } })}
                    style={[styles.tile, { backgroundColor: color }]}
                  >
                    <View style={styles.bigIcon}>
                      <Icon size={78} color={ink} strokeWidth={1.6} opacity={0.28} />
                    </View>
                    <Icon size={24} color={ink} strokeWidth={2.2} />
                    <Text style={[typography.small, styles.tileText, { color: ink }]} numberOfLines={2}>{category.name}</Text>
                  </Press>
                );
              })}
            </View>
          </View>
        ) : null}

        <View style={[styles.banner, { backgroundColor: colors.night }]}>
          <Text style={[typography.h2, { color: colors.white }]}>{t('core.preferContact')}</Text>
          <Button label={t('core.postJob')} variant="sun" onPress={() => router.push('/request/new')} />
        </View>

        <View>
          <SectionHeader
            title={t('core.recommended')}
            action={<Button label={t('core.seeAll')} variant="ghost" size="sm" onPress={() => router.push('/explore')} />}
          />
          {providers.isError ? (
            <Notice message={t('core.loadError')} tone="error" />
          ) : providers.isLoading ? (
            <ListSkeleton rows={3} />
          ) : providers.data?.items.length ? (
            <View style={styles.stack}>
              {providers.data.items.map((provider, index) => (
                <Rise key={provider.id} order={index}>
                  <ProviderCard
                    provider={provider}
                    onPress={() => router.push({ pathname: '/provider/[id]', params: { id: provider.id } })}
                  />
                </Rise>
              ))}
            </View>
          ) : (
            <EmptyState
              title={t('core.noProviders')}
              message={t('core.noProvidersBody')}
              actionLabel={t('core.postJob')}
              onAction={() => router.push('/request/new')}
            />
          )}
        </View>

        {user?.role === 'CLIENT' ? (
          <View style={[styles.banner, { backgroundColor: colors.gold }]}>
            <Text style={[typography.h2, { color: colors.onSun }]}>{t('core.offerTitle')}</Text>
            <Text style={[typography.body, { color: colors.onSun }]}>{t('core.offerBody')}</Text>
            <Press
              accessibilityRole="button"
              accessibilityLabel={t('core.offerAction')}
              onPress={() => router.push('/become-provider')}
              style={[styles.onSunButton, { backgroundColor: colors.night }]}
            >
              <Text style={[typography.button, { color: colors.white }]}>{t('core.offerAction')}</Text>
              <ArrowRight size={18} color={colors.gold} />
            </Press>
          </View>
        ) : null}
      </View>
    </Screen>
  );
}

const HILLS = 150;

const styles = StyleSheet.create({
  screen: { paddingBottom: spacing.xl },
  hero: { paddingHorizontal: spacing.lg + 4, paddingTop: spacing.sm, paddingBottom: HILLS + 40, gap: spacing.md, overflow: 'hidden' },
  heroText: { color: 'rgba(255,255,255,0.9)', maxWidth: 300 },
  // The question box stands on the front hill.
  ask: { marginTop: -76 },
  body: { padding: spacing.lg, paddingTop: spacing.xxl, gap: spacing.xxl },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  fill: { flex: 1, minWidth: 0 },
  tight: { gap: 3 },
  stack: { gap: spacing.lg },
  list: { padding: 0, gap: 0 },
  job: { minHeight: 76, flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md },
  dot: { width: 8, height: 8, borderRadius: 4 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: {
    flexBasis: '30%',
    flexGrow: 1,
    minHeight: 112,
    justifyContent: 'space-between',
    padding: spacing.md,
    borderRadius: radius.lg,
    overflow: 'hidden',
  },
  bigIcon: { position: 'absolute', right: -20, top: 26 },
  tileText: { fontWeight: '700' },
  banner: { borderRadius: radius.xl, padding: spacing.xl, gap: spacing.md, alignItems: 'flex-start' },
  onSunButton: { minHeight: 50, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, borderRadius: radius.pill, paddingHorizontal: spacing.xl },
});
