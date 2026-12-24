import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import {
  Bell,
  Cake,
  CalendarHeart,
  Camera,
  ChevronRight,
  ClipboardList,
  Droplets,
  Music,
  PaintRoller,
  Search,
  Sparkles,
  UtensilsCrossed,
  Wrench,
  Zap,
} from '@/src/components/icons';
import { ProviderCard } from '@/src/components/domain/ProviderCard';
import { Button } from '@/src/components/ui/Button';
import { Card, SectionHeader } from '@/src/components/ui/Card';
import { IconButton } from '@/src/components/ui/IconButton';
import { Notice } from '@/src/components/ui/Notice';
import { Screen } from '@/src/components/ui/Screen';
import { SearchBar } from '@/src/components/ui/SearchBar';
import { ListSkeleton } from '@/src/components/ui/Skeleton';
import { EmptyState } from '@/src/components/ui/States';
import { Text } from '@/src/components/ui/Typography';
import { useCategories, useMyRequests, useProviderSearch } from '@/src/hooks/queries';
import { useI18n } from '@/src/i18n';
import { useStatusLabels } from '@/src/i18n/status';
import { useAppStore } from '@/src/stores/app.store';
import { useAuthStore } from '@/src/stores/auth.store';
import { useTheme } from '@/src/theme/ThemeProvider';
import { borderWidth, hit, radius, spacing, typography } from '@/src/theme/metrics';
import type { Category, ServiceRequestItem } from '@/src/types/api';
import { formatServiceTitle } from '@/src/utils/format';
import { requestStage } from '@/src/utils/request-stage';

/** From this many words on, people are describing a job, not naming a service. */
const SENTENCE_WORDS = 5;

const CATEGORY_ICONS: [RegExp, typeof Wrench][] = [
  [/clean/i, Sparkles],
  [/plumb/i, Droplets],
  [/electric/i, Zap],
  [/paint/i, PaintRoller],
  [/photo|video/i, Camera],
  [/cater|food/i, UtensilsCrossed],
  [/dj|music/i, Music],
  [/decor/i, Cake],
  [/event|wedding/i, CalendarHeart],
];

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
  const [query, setQuery] = useState('');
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

  const search = () => {
    const text = query.trim();
    if (text.split(/\s+/).length >= SENTENCE_WORDS) router.push({ pathname: '/find', params: { q: text } });
    else router.push({ pathname: '/explore', params: text ? { q: text } : {} });
  };

  return (
    <Screen
      padded={false}
      contentStyle={styles.screen}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.primary} />}
    >
      <View style={[styles.hero, { backgroundColor: colors.primaryDark }]}>
        <View style={styles.row}>
          <Text style={[typography.bodyStrong, styles.fill, { color: colors.white }]} numberOfLines={1}>
            {user?.firstName ? `${t('core.hello')}, ${user.firstName}` : t('core.hello')}
          </Text>
          <IconButton
            icon={<Bell size={20} color={colors.white} />}
            label={t('core.notifications')}
            variant="ghost"
            onPress={() => router.push('/notifications')}
          />
        </View>
        <Text accessibilityRole="header" style={[typography.h1, { color: colors.white }]}>{t('core.whatHelp')}</Text>
        <Text style={[typography.body, styles.heroText]}>{t('core.helpFree')}</Text>
        <SearchBar value={query} onChangeText={setQuery} placeholder={t('core.searchPlaceholder')} onSubmitEditing={search} />
        <Button label={t('core.search')} variant="secondary" onPress={search} fullWidth />
      </View>

      <View style={styles.body}>
        <View style={styles.center}>
          <Text style={[typography.small, { color: colors.textSecondary }]}>{t('core.preferContact')}</Text>
          <Button label={t('core.postJob')} variant="ghost" size="sm" onPress={() => router.push('/request/new')} />
        </View>

        {jobs.length > 0 ? (
          <View>
            <SectionHeader title={t('core.myJobs')} />
            <Card style={styles.list}>
              {jobs.map((job, index) => (
                <Pressable
                  key={job.id}
                  accessibilityRole="button"
                  accessibilityLabel={`${formatServiceTitle(job.title)}. ${statusLabels.request(job.status)}`}
                  onPress={() => router.push({ pathname: '/request/[id]', params: { id: job.id } })}
                  style={[styles.job, index > 0 && { borderTopColor: colors.border, borderTopWidth: borderWidth.thin }]}
                >
                  <View style={[styles.icon, { backgroundColor: colors.primarySoft }]}>
                    {job.quotes?.length ? (
                      <ClipboardList size={20} color={colors.primaryDark} />
                    ) : (
                      <Search size={20} color={colors.primaryDark} />
                    )}
                  </View>
                  <View style={styles.fill}>
                    <Text style={[typography.bodyStrong, { color: colors.text }]} numberOfLines={1}>{formatServiceTitle(job.title)}</Text>
                    <Text style={[typography.small, { color: colors.primaryDark }]} numberOfLines={1}>{statusLabels.request(job.status)}</Text>
                  </View>
                  <ChevronRight size={18} color={colors.textMuted} />
                </Pressable>
              ))}
            </Card>
          </View>
        ) : null}

        {categories.data?.length ? (
          <View>
            <SectionHeader title={t('core.chooseService')} />
            <View style={styles.grid}>
              {leaves(categories.data).map((category) => {
                const Icon = CATEGORY_ICONS.find(([pattern]) => pattern.test(category.name))?.[1] ?? Wrench;
                return (
                  <Pressable
                    key={category.id}
                    accessibilityRole="button"
                    accessibilityLabel={category.name}
                    onPress={() => router.push({ pathname: '/explore', params: { q: category.name } })}
                    style={({ pressed }) => [
                      styles.tile,
                      { backgroundColor: colors.surface, borderColor: colors.border },
                      pressed && styles.pressed,
                    ]}
                  >
                    <View style={[styles.icon, { backgroundColor: colors.primarySoft }]}>
                      <Icon size={20} color={colors.primaryDark} />
                    </View>
                    <Text style={[typography.small, styles.tileText, { color: colors.text }]} numberOfLines={2}>{category.name}</Text>
                  </Pressable>
                );
              })}
            </View>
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
            <View style={styles.stack}>
              {providers.data.items.map((provider) => (
                <ProviderCard
                  key={provider.id}
                  provider={provider}
                  onPress={() => router.push({ pathname: '/provider/[id]', params: { id: provider.id } })}
                />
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
          <Card variant="muted">
            <Text style={[typography.h3, { color: colors.text }]}>{t('core.offerTitle')}</Text>
            <Text style={[typography.small, { color: colors.textSecondary }]}>{t('core.offerBody')}</Text>
            <Button label={t('core.offerAction')} variant="secondary" onPress={() => router.push('/become-provider')} />
          </Card>
        ) : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: { paddingBottom: spacing.xxxl },
  hero: { padding: spacing.lg, paddingBottom: spacing.xl, gap: spacing.md },
  heroText: { color: 'rgba(255,255,255,0.85)' },
  body: { padding: spacing.lg, gap: spacing.xl },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  center: { alignItems: 'center' },
  fill: { flex: 1, minWidth: 0 },
  stack: { gap: spacing.md },
  list: { padding: 0, gap: 0 },
  job: { minHeight: hit.min, flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md },
  icon: { width: 40, height: 40, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  tile: {
    flexBasis: '30%',
    flexGrow: 1,
    minHeight: 100,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    padding: spacing.sm,
    borderRadius: radius.lg,
    borderWidth: borderWidth.thin,
  },
  tileText: { textAlign: 'center', fontWeight: '600' },
  pressed: { opacity: 0.85 },
});
