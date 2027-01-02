import { useRouter } from 'expo-router';
import { type ReactNode } from 'react';
import { RefreshControl, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Bell, LayoutGrid, Sparkles, Zap } from '@/src/components/icons';
import { AlertsCard } from '@/src/components/domain/AlertsCard';
import { HowItWorks } from '@/src/components/domain/HowItWorks';
import { IdeaTile } from '@/src/components/domain/IdeaTile';
import { JobCard } from '@/src/components/domain/JobCard';
import { RateCard } from '@/src/components/domain/RateCard';
import { PhotoBanners, type PhotoBanner } from '@/src/components/domain/PhotoBanners';
import { PricesLink } from '@/src/components/domain/PriceGuide';
import { PromiseBand } from '@/src/components/domain/Promise';
import { ProviderTile } from '@/src/components/domain/ProviderTile';
import { TradePicture } from '@/src/components/domain/TradeTile';
import { Avatar } from '@/src/components/ui/Badges';
import { Button } from '@/src/components/ui/Button';
import { SectionHeader } from '@/src/components/ui/Card';
import { Notice } from '@/src/components/ui/Notice';
import { Press } from '@/src/components/ui/Press';
import { Rise } from '@/src/components/ui/Rise';
import { IconButton } from '@/src/components/ui/IconButton';
import { Screen } from '@/src/components/ui/Screen';
import { ListSkeleton } from '@/src/components/ui/Skeleton';
import { EmptyState } from '@/src/components/ui/States';
import { Text } from '@/src/components/ui/Typography';
import { ENOUGH_IDEAS, useHomeIdeas } from '@/src/features/ideas/use-ideas';
import { jobHref, needsStars, useClientJobs } from '@/src/features/jobs/use-client-jobs';
import { AskBar, AskExamples } from '@/src/features/find/AskAi';
import { useCategories, useNotifications, useProviderSearch } from '@/src/hooks/queries';
import { useI18n } from '@/src/i18n';
import { useAppStore } from '@/src/stores/app.store';
import { useAuthStore } from '@/src/stores/auth.store';
import { useTheme } from '@/src/theme/ThemeProvider';
import { layout, spacing, typography } from '@/src/theme/metrics';
import type { Category } from '@/src/types/api';

/** Shown first. The same list as POPULAR_SERVICES on the website. */
const POPULAR = [
  'events-photography',
  'events-dance-and-culture',
  'transport-drivers',
  'beauty-hair-and-barber',
  'home-services-plumbing',
  'animals-veterinary',
  'beauty-tailoring-and-clothes',
  'home-services-electrical',
  'home-services-building',
  'home-services-cleaning',
  'home-services-carpentry',
  'events-catering',
];
const placeOf = ({ slug }: Category) => (POPULAR.indexOf(slug ?? '') + 1 || POPULAR.length + 1);

/** The categories that own services, the popular ones first. */
function leaves(tree: Category[]): Category[] {
  return tree.flatMap((root) => (root.children?.length ? root.children : [root])).sort((a, b) => placeOf(a) - placeOf(b));
}

export default function CustomerHomeScreen() {
  const { t, workName } = useI18n();
  const router = useRouter();
  const { colors } = useTheme();
  const user = useAuthStore((state) => state.user);
  const guest = useAuthStore((state) => state.status === 'anonymous');
  const place = useAppStore((state) => state.selectedLocation);
  const categories = useCategories();
  const near = place?.latitude !== undefined && place?.longitude !== undefined ? { lat: place.latitude, lng: place.longitude } : {};
  const notifications = useNotifications();
  const providers = useProviderSearch({ ...near, sort: 'recommended', limit: 6 });

  const ideas = useHomeIdeas();
  const clientJobs = useClientJobs();
  const { turn, booked, waiting, past } = clientJobs.groups;
  const unrated = past.find(needsStars);
  const jobs = [...turn, ...booked, ...waiting].slice(0, 3);

  const refreshing = categories.isRefetching || clientJobs.isRefetching || providers.isRefetching;
  const refresh = () => void Promise.all([categories.refetch(), clientJobs.refetch(), providers.refetch(), ideas.refetch()]);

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
      key: 'event',
      image: require('../../../assets/rooms/party.webp'),
      title: t('plans.banner'),
      body: t('plans.bannerBody'),
      action: t('plans.start'),
      onPress: () => router.push('/plans'),
    },
    {
      key: 'job',
      image: require('../../../assets/rooms/welcome.webp'),
      title: t('core.preferContact'),
      body: t('core.helpFree'),
      action: t('core.postJob'),
      onPress: () => router.push('/request/new'),
    },
    ...(guest || user?.role === 'CLIENT'
      ? [
          {
            key: 'offer',
            image: require('../../../assets/rooms/work.webp') as number,
            title: t('core.offerTitle'),
            body: t('core.offerBody'),
            action: t('core.offerAction'),
            onPress: () => (guest ? router.push({ pathname: '/register', params: { role: 'PROVIDER' } }) : router.push('/become-provider')),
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
          {guest ? null : <Avatar uri={user?.avatarUrl} name={`${user?.firstName ?? ''} ${user?.lastName ?? ''}`} size={48} />}
          <View style={styles.fill}>
            {guest ? null : <Text style={[typography.small, { color: colors.textMuted }]}>{t('core.hello')}</Text>}
            <Text accessibilityRole={guest ? 'text' : 'header'} style={[typography.h3, { color: colors.text }]} numberOfLines={1}>
              {user?.firstName || t('welcome.brand')}
            </Text>
          </View>
          {guest ? (
            <Button label={t('ui.sign-in')} size="sm" onPress={() => router.push('/login')} />
          ) : (
            <IconButton
              icon={<Bell size={20} />}
              label={t('core.notifications')}
              size={48}
              badgeCount={notifications.data?.unreadCount}
              onPress={() => router.push('/notifications')}
            />
          )}
        </View>
        {guest ? <Text accessibilityRole="header" style={[typography.h1, { color: colors.text }]}>{t('core.findGood')}</Text> : null}
        <AskBar />
        <Button label={t('core.needNow')} icon={<Zap size={18} />} variant="secondary" onPress={() => router.push({ pathname: '/request/new', params: { now: '1' } })} fullWidth />
      </View>

      {unrated ? <View style={styles.side}><RateCard job={unrated} onPress={() => router.push(jobHref(unrated))} /></View> : null}

      {jobs.length > 0 ? (
        <View style={styles.side}>
          <SectionHeader title={t('core.myJobs')} />
          <View style={styles.jobs}>
            {jobs.map((job) => (
              <JobCard key={job.request.id} job={job} onPress={() => router.push(jobHref(job))} />
            ))}
          </View>
        </View>
      ) : null}

      <Rise style={styles.banners}>
        <PhotoBanners items={banners} />
        <AskExamples />
      </Rise>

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
              <Circle key={category.id} label={workName(category.name)} onPress={() => router.push({ pathname: '/explore', params: { q: category.name } })}>
                <TradePicture of={[category.name, category.slug]} size={CIRCLE} />
              </Circle>
            ))}
          </ScrollView>
        </View>
      ) : null}

      <View style={[styles.side, styles.now]}>
        {jobs.length === 0 && !clientJobs.isLoading ? <HowItWorks /> : null}
        <PromiseBand />
        <PricesLink />
        {guest ? null : <AlertsCard />}
      </View>

      {(ideas.data?.total ?? 0) >= ENOUGH_IDEAS ? (
        <View>
          <View style={styles.side}>
            <SectionHeader
              title={t('ideas.title')}
              action={<Button label={t('core.seeAll')} variant="ghost" size="sm" onPress={() => router.push('/ideas')} />}
            />
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.circles}>
            {ideas.data?.items.map((idea) => <IdeaTile key={idea.id} idea={idea} width={156} ratio={0.8} />)}
          </ScrollView>
        </View>
      ) : null}

      <View style={styles.body}>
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
  now: { gap: spacing.lg },
  jobs: { gap: spacing.sm },
  side: { paddingHorizontal: spacing.lg },
  categories: { gap: 0 },
  circles: { gap: spacing.md, paddingHorizontal: spacing.lg },
  category: { width: CIRCLE, alignItems: 'center', gap: spacing.sm },
  circle: { width: CIRCLE, height: CIRCLE, borderRadius: CIRCLE / 2, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  center: { textAlign: 'center' },
  body: { paddingHorizontal: spacing.lg, gap: spacing.xl },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  fill: { flex: 1, minWidth: 0 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: spacing.md, rowGap: spacing.xl },
});
