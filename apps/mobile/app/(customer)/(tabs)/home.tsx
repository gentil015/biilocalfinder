import { useRouter } from 'expo-router';
import { useMemo, type ReactNode } from 'react';
import { RefreshControl, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Bell, ChevronRight, LayoutGrid, Sparkles } from '@/src/components/icons';
import { AlertsCard } from '@/src/components/domain/AlertsCard';
import { PhotoBanners, type PhotoBanner } from '@/src/components/domain/PhotoBanners';
import { ProviderTile } from '@/src/components/domain/ProviderTile';
import { TradePicture, TradeTile } from '@/src/components/domain/TradeTile';
import { Avatar } from '@/src/components/ui/Badges';
import { Button } from '@/src/components/ui/Button';
import { Card, SectionHeader } from '@/src/components/ui/Card';
import { Notice } from '@/src/components/ui/Notice';
import { Press } from '@/src/components/ui/Press';
import { Rise } from '@/src/components/ui/Rise';
import { IconButton } from '@/src/components/ui/IconButton';
import { Screen } from '@/src/components/ui/Screen';
import { ListSkeleton } from '@/src/components/ui/Skeleton';
import { EmptyState } from '@/src/components/ui/States';
import { Text } from '@/src/components/ui/Typography';
import { AskBar, AskExamples } from '@/src/features/find/AskAi';
import { useCategories, useMyRequests, useNotifications, useProviderSearch } from '@/src/hooks/queries';
import { useI18n } from '@/src/i18n';
import { useStatusLabels } from '@/src/i18n/status';
import { useAppStore } from '@/src/stores/app.store';
import { useAuthStore } from '@/src/stores/auth.store';
import { useTheme } from '@/src/theme/ThemeProvider';
import { borderWidth, layout, spacing, typography } from '@/src/theme/metrics';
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
  const notifications = useNotifications();
  const providers = useProviderSearch({ ...near, sort: 'recommended', limit: 6 });

  const jobs = useMemo(() => {
    const live = (requests.data ?? []).filter((request) => requestStage(request) !== 'past');
    // Offers waiting for an answer come first.
    const urgency = (request: ServiceRequestItem) => Number(requestStage(request) === 'offered');
    return live.sort((a, b) => urgency(b) - urgency(a)).slice(0, 3);
  }, [requests.data]);

  const refreshing = categories.isRefetching || requests.isRefetching || providers.isRefetching;
  const refresh = () => void Promise.all([categories.refetch(), requests.refetch(), providers.refetch()]);

  const { width } = useWindowDimensions();
  const tile = Math.floor((Math.min(width, layout.maxContentWidth) - spacing.lg * 2 - spacing.md) / 2);
  const banners: PhotoBanner[] = [
    {
      key: 'ai',
      image: require('../../../assets/rooms/home.webp'),
      tag: { icon: <Sparkles size={15} color={colors.gold} />, label: t('core.askAi') },
      title: t('core.whatHelp'),
      body: t('core.askAiTitle'),
      action: t('core.askAi'),
      onPress: () => router.push('/find'),
    },
    {
      key: 'job',
      image: require('../../../assets/rooms/party.webp'),
      title: t('core.preferContact'),
      body: t('core.helpFree'),
      action: t('core.postJob'),
      onPress: () => router.push('/request/new'),
    },
    ...(user?.role === 'CLIENT'
      ? [
          {
            key: 'offer',
            image: require('../../../assets/rooms/work.webp') as number,
            title: t('core.offerTitle'),
            body: t('core.offerBody'),
            action: t('core.offerAction'),
            onPress: () => router.push('/become-provider'),
          },
        ]
      : []),
  ];

  return (
    <Screen
      padded={false}
      contentStyle={styles.screen}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.text} />}
    >
      <View style={styles.hero}>
        <View style={styles.row}>
          <Avatar uri={user?.avatarUrl} name={`${user?.firstName ?? ''} ${user?.lastName ?? ''}`} size={48} />
          <View style={styles.fill}>
            <Text style={[typography.small, { color: colors.textMuted }]}>{t('core.hello')}</Text>
            <Text accessibilityRole="header" style={[typography.h3, { color: colors.text }]} numberOfLines={1}>
              {user?.firstName || t('welcome.brand')}
            </Text>
          </View>
          <IconButton
            icon={<Bell size={20} />}
            label={t('core.notifications')}
            size={48}
            badgeCount={notifications.data?.unreadCount}
            onPress={() => router.push('/notifications')}
          />
        </View>
        <AskBar />
      </View>

      <Rise style={styles.banners}>
        <PhotoBanners items={banners} />
        <AskExamples />
      </Rise>

      <View style={styles.side}>
        <AlertsCard />
      </View>

      {categories.data?.length ? (
        <View style={styles.categories}>
          <View style={styles.side}>
            <SectionHeader title={t('core.chooseService')} />
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.circles}>
            <Circle label={t('common.all')} dark onPress={() => router.push('/explore')}>
              <LayoutGrid size={26} color={colors.white} />
            </Circle>
            {leaves(categories.data).map((category) => (
              <Circle key={category.id} label={category.name} onPress={() => router.push({ pathname: '/explore', params: { q: category.name } })}>
                <TradePicture of={[category.name, category.slug]} size={CIRCLE} />
              </Circle>
            ))}
          </ScrollView>
        </View>
      ) : null}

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
                    <View style={styles.state}>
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
            <View style={styles.grid}>
              {providers.data.items.map((provider, index) => (
                <Rise key={provider.id} order={index}>
                  <ProviderTile
                    provider={provider}
                    width={tile}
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
      </View>
    </Screen>
  );
}

const CIRCLE = 76;

/** A category: a round picture with its name below. */
function Circle({ label, dark = false, onPress, children }: { label: string; dark?: boolean; onPress: () => void; children: ReactNode }) {
  const { colors } = useTheme();
  return (
    <Press accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={styles.category}>
      <View style={[styles.circle, { backgroundColor: dark ? colors.night : colors.surface }]}>{children}</View>
      <Text style={[typography.caption, styles.center, { color: colors.text }]} numberOfLines={2}>{label}</Text>
    </Press>
  );
}

const styles = StyleSheet.create({
  screen: { paddingBottom: spacing.xl, gap: spacing.xl },
  hero: { paddingHorizontal: spacing.lg, paddingTop: spacing.md, gap: spacing.lg },
  banners: { gap: spacing.md, marginTop: -spacing.sm },
  side: { paddingHorizontal: spacing.lg },
  categories: { gap: 0 },
  circles: { gap: spacing.md, paddingHorizontal: spacing.lg },
  category: { width: CIRCLE, alignItems: 'center', gap: spacing.sm },
  circle: { width: CIRCLE, height: CIRCLE, borderRadius: CIRCLE / 2, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  center: { textAlign: 'center' },
  body: { paddingHorizontal: spacing.lg, gap: spacing.xl },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  state: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  fill: { flex: 1, minWidth: 0 },
  tight: { gap: 3 },
  list: { padding: 0, gap: 0 },
  job: { minHeight: 76, flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md },
  dot: { width: 8, height: 8, borderRadius: 4 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: spacing.md, rowGap: spacing.xl },
});
