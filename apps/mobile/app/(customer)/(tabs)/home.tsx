import { useI18n, type TranslationKey } from '@/src/i18n';
import { useQueryClient } from '@tanstack/react-query';
import {
  ArrowRight,
  BadgeCheck,
  Bell,
  BriefcaseBusiness,
  CheckCircle2,
  ChevronRight,
  MapPin,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  Wallet,
} from '@/src/components/icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Image, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '@/src/components/ui/Typography';
import { Avatar } from '@/src/components/ui/Badges';
import { Card, SectionHeader } from '@/src/components/ui/Card';
import { IconButton } from '@/src/components/ui/IconButton';
import { SearchBar } from '@/src/components/ui/SearchBar';
import { Screen } from '@/src/components/ui/Screen';
import { Skeleton } from '@/src/components/ui/Skeleton';
import { EmptyState, ErrorState } from '@/src/components/ui/States';
import { MarketplaceCategoryCard } from '@/src/components/marketplace/MarketplaceCategoryCard';
import { MarketplaceOfferingCard } from '@/src/components/marketplace/MarketplaceOfferingCard';
import { MarketplaceProfessionalCard } from '@/src/components/marketplace/MarketplaceProfessionalCard';
import { MARKETPLACE_CATEGORIES, MARKETPLACE_HERO_IMAGE } from '@/src/constants/marketplace';
import { useProviderSearch, usePublicOfferings } from '@/src/hooks/queries';
import { useAppStore } from '@/src/stores/app.store';
import { useAuthStore } from '@/src/stores/auth.store';
import { useTheme } from '@/src/theme/ThemeProvider';
import { elevation } from '@/src/theme/elevation';
import { borderWidth, radius, spacing, typography } from '@/src/theme/metrics';
import type { OfferingItem, ProviderDetail } from '@/src/types/api';
import { formatBusinessName } from '@/src/utils/format';

const STEPS: { titleKey: TranslationKey; bodyKey: TranslationKey }[] = [
  { titleKey: 'home.step1.title', bodyKey: 'home.step1.body' },
  { titleKey: 'home.step2.title', bodyKey: 'home.step2.body' },
  { titleKey: 'home.step3.title', bodyKey: 'home.step3.body' },
];

function RailAction({ label, onPress }: { label: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={8}>
      <Text style={[typography.small, { color: colors.primaryDark, fontWeight: '700' }]}>{label}</Text>
    </Pressable>
  );
}

function OfferingRailSkeleton() {
  const { colors } = useTheme();
  return (
    <View style={styles.skeletonRail}>
      {[0, 1].map((index) => (
        <View key={index} style={[styles.skeletonCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Skeleton height={120} />
          <Skeleton width="76%" height={16} />
          <Skeleton width="54%" height={12} />
          <Skeleton width="40%" height={12} />
        </View>
      ))}
    </View>
  );
}

function ProfessionalRailSkeleton() {
  const { colors } = useTheme();
  return (
    <View style={styles.skeletonRail}>
      {[0, 1].map((index) => (
        <View key={index} style={[styles.skeletonCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.skeletonTop}>
            <Skeleton width={52} height={52} style={{ borderRadius: radius.md }} />
            <View style={styles.skeletonLines}>
              <Skeleton width="70%" height={16} />
              <Skeleton width="46%" height={12} />
            </View>
          </View>
          <Skeleton height={12} />
          <Skeleton width="82%" height={12} />
        </View>
      ))}
    </View>
  );
}

function NearbyProviderCard({ provider, onPress }: { provider: ProviderDetail; onPress: () => void }) {
  const { t } = useI18n();
  const { colors } = useTheme();
  const name = formatBusinessName(provider.businessName);
  const location = provider.location?.city ?? provider.city;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${t('ui.view-profile')}: ${name}`}
      onPress={onPress}
      style={({ pressed }) => [
        styles.nearbyCard,
        { backgroundColor: colors.surface, borderColor: colors.border },
        elevation.subtle,
        pressed && styles.pressed,
      ]}
    >
      <Avatar uri={provider.logoUrl ?? provider.avatarUrl} name={name} size={44} />
      <View style={styles.nearbyText}>
        <View style={styles.nearbyNameRow}>
          <Text style={[typography.bodyStrong, { color: colors.text, flex: 1 }]} numberOfLines={1}>
            {name}
          </Text>
          {provider.verificationStatus === 'VERIFIED' ? <BadgeCheck size={15} color={colors.primary} /> : null}
          {provider.adminVerified ? <BadgeCheck size={15} color={colors.gold} /> : null}
        </View>
        <View style={styles.nearbyMeta}>
          <Star size={12} color={colors.gold} fill={colors.gold} />
          <Text style={[typography.caption, { color: colors.text }]}>
            {typeof provider.rating === 'number' && provider.rating > 0 ? provider.rating.toFixed(1) : t("provider.requests.tab.new")}
          </Text>
          <Text style={[typography.caption, { color: colors.textMuted }]} numberOfLines={1}>
            {provider.distanceKm != null ? `${provider.distanceKm.toFixed(1)} km` : location || t("ui.rwanda")}
          </Text>
        </View>
      </View>
      <ChevronRight size={17} color={colors.textMuted} />
    </Pressable>
  );
}

export default function CustomerHomeScreen() {
  const { t } = useI18n();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { colors, borderWidth } = useTheme();
  const user = useAuthStore((state) => state.user);
  const selectedLocation = useAppStore((state) => state.selectedLocation);
  const [search, setSearch] = useState('');
  const lat = selectedLocation?.latitude;
  const lng = selectedLocation?.longitude;
  const locationParams = lat !== undefined && lng !== undefined ? { lat, lng } : {};
  const offerings = usePublicOfferings({ limit: 24 });
  const topProfessionals = useProviderSearch({ ...locationParams, sort: 'highest_rated', limit: 8 });
  const nearby = useProviderSearch(
    lat !== undefined && lng !== undefined ? { lat, lng, sort: 'nearest', limit: 6 } : { sort: 'recommended', limit: 5 },
  );
  const refreshing =
    offerings.isFetching || topProfessionals.isFetching || nearby.isFetching;
  const greeting = user?.firstName
    ? t('home.greeting', { name: user.firstName })
    : t('ui.find-local-talent');
  const providerName = `${user?.firstName ?? ''} ${user?.lastName ?? ''}`.trim() || t('tabs.profile');

  const refresh = () => {
    void Promise.all([
      queryClient.invalidateQueries({ queryKey: ['offerings', 'public'] }),
      queryClient.invalidateQueries({ queryKey: ['providers', 'search'] }),
    ]);
  };

  const submitSearch = () => {
    const q = search.trim();
    router.push({ pathname: '/explore', params: q ? { q } : {} });
  };

  const openProvider = (id: string) => router.push({ pathname: '/provider/[id]', params: { id } });

  const openOffering = (offering: OfferingItem) => {
    const serviceId = offering.service?.id ?? offering.serviceId;
    if (serviceId) {
      router.push({ pathname: '/service/[id]', params: { id: serviceId } });
      return;
    }
    if (offering.provider?.id) openProvider(offering.provider.id);
  };

  const bookOffering = (offering: OfferingItem) => {
    const providerId = offering.providerId ?? offering.provider?.id;
    if (!providerId) return;
    router.push({
      pathname: '/request/new',
      params: { providerId, serviceOfferingId: offering.id },
    });
  };

  const bookProvider = (provider: ProviderDetail) => {
    const offering = provider.serviceOfferings?.[0] ?? provider.services?.[0];
    router.push({
      pathname: '/request/new',
      params: {
        providerId: provider.id,
        ...(offering?.id ? { serviceOfferingId: offering.id } : {}),
      },
    });
  };

  return (
    <Screen
      contentStyle={styles.content}
      scroll
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.primary} />}
    >
      <View style={[styles.hero, { backgroundColor: colors.primaryDark }, elevation.subtle]}>
        <Image source={{ uri: MARKETPLACE_HERO_IMAGE }} style={StyleSheet.absoluteFill} resizeMode="cover" />
        <View style={styles.heroOverlay} />
        <View style={styles.heroGlow} />
        <View style={styles.heroContent}>
          <View style={styles.header}>
            <View style={styles.brandRow}>
              <View style={styles.brandDot} />
              <Text style={[typography.eyebrow, { color: colors.white }]}>{t("welcome.brand")}</Text>
            </View>
            <View style={styles.headerActions}>
              <IconButton
                icon={<Sparkles size={19} color={colors.white} />}
                label="AI Assistant"
                variant="ghost"
                onPress={() => router.push('/assistant')}
              />
              <IconButton
                icon={<Bell size={19} color={colors.white} />}
                label={t("notifications.title")}
                variant="ghost"
                onPress={() => router.push('/notifications')}
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t("ui.open-profile")}
                onPress={() => router.push('/profile')}
                style={styles.avatarButton}
              >
                <Avatar uri={user?.avatarUrl} name={providerName} size={38} />
              </Pressable>
            </View>
          </View>

          <View style={styles.heroCopy}>
            <Text style={[typography.display, { color: colors.white }]}>{greeting}</Text>
            <Text style={[typography.body, styles.heroSubtitle]}>
              {t("ui.trusted-local-professionals-for-every")}
            </Text>
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("ui.change-location")}
            onPress={() => router.push('/location')}
            style={({ pressed }) => [styles.location, pressed && styles.pressed]}
          >
            <View style={styles.locationIcon}>
              <MapPin size={16} color={colors.primaryDark} />
            </View>
            <View style={styles.locationText}>
              <Text style={[typography.caption, { color: colors.textMuted }]}>{t("ui.your-location")}</Text>
              <Text style={[typography.small, { color: colors.text, fontWeight: '600' }]} numberOfLines={1}>
                {selectedLocation?.label ?? t("ui.set-your-location-for-nearby-pros")}
              </Text>
            </View>
            <ChevronRight size={16} color={colors.textMuted} />
          </Pressable>

          <SearchBar
            value={search}
            onChangeText={setSearch}
            placeholder={t("ui.search-for-services-professionals")}
            onSubmitEditing={submitSearch}
            onClear={() => setSearch('')}
          />

          <View style={styles.trustRow}>
            <View style={styles.trustPill}>
              <ShieldCheck size={13} color={colors.white} />
              <Text style={[typography.caption, styles.trustText]}>{t("ui.verified-providers")}</Text>
            </View>
            <View style={styles.trustPill}>
              <Wallet size={13} color={colors.white} />
              <Text style={[typography.caption, styles.trustText]}>{t("ui.direct-payment")}</Text>
            </View>
          </View>
        </View>
      </View>

      <View>
        <SectionHeader
          title={t("ui.explore-categories")}
          subtitle={t("ui.find-trusted-help-for-every")}
          action={<RailAction label={t("ui.see-all")} onPress={() => router.push('/explore')} />}
        />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.railContent} style={styles.rail}>
          {MARKETPLACE_CATEGORIES.map((category) => (
            <MarketplaceCategoryCard
              key={category.slug}
              category={category}
              onPress={() => router.push({ pathname: '/explore', params: { q: category.query } })}
            />
          ))}
        </ScrollView>
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('find.title')}
        onPress={() => router.push('/find')}
        style={({ pressed }) => [
          styles.promo,
          { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: borderWidth.thin },
          elevation.subtle,
          pressed && styles.pressed,
        ]}
      >
        <View style={styles.promoTop}>
          <View style={[styles.promoIcon, { backgroundColor: colors.primarySoft }]}>
            <Sparkles size={22} color={colors.primaryDark} />
          </View>
          <View style={styles.promoCopy}>
            <Text style={[typography.h2, { color: colors.text }]}>{t('find.title')}</Text>
            <Text style={[typography.small, { color: colors.textMuted }]}>{t('find.subtitle')}</Text>
          </View>
        </View>
      </Pressable>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t("ui.post-a-request")}
        onPress={() => router.push('/request/new')}
        style={({ pressed }) => [styles.promo, { backgroundColor: colors.primary }, elevation.subtle, pressed && styles.pressed]}
      >
        <View style={styles.promoTop}>
          <View style={[styles.promoIcon, { backgroundColor: colors.gold }]}>
            <Sparkles size={22} color={colors.primaryDark} />
          </View>
          <View style={styles.promoCopy}>
            <Text style={[typography.h2, { color: colors.white }]}>{t("ui.need-something-specific")}</Text>
            <Text style={[typography.small, styles.promoBody]}>
              {t("ui.post-a-request-once-and")}
            </Text>
          </View>
        </View>
        <View style={[styles.promoButton, { backgroundColor: colors.gold }]}>
          <Text style={[typography.button, { color: colors.primaryDark }]}>{t("ui.post-a-request")}</Text>
          <ArrowRight size={16} color={colors.primaryDark} />
        </View>
      </Pressable>

      <View>
        <SectionHeader
          title={t("ui.popular-services")}
          subtitle={t("ui.clear-prices-from-trusted-local")}
          action={<RailAction label={t("ui.see-all")} onPress={() => router.push('/explore')} />}
        />
        {offerings.isError ? (
          <ErrorState message={t("ui.popular-services-could-not-be")} onRetry={() => void offerings.refetch()} />
        ) : offerings.isLoading ? (
          <OfferingRailSkeleton />
        ) : offerings.data?.length ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.railContent} style={styles.rail}>
            {offerings.data.slice(0, 8).map((offering) => (
              <MarketplaceOfferingCard
                key={offering.id}
                offering={offering}
                onPress={() => openOffering(offering)}
                onBook={() => bookOffering(offering)}
              />
            ))}
          </ScrollView>
        ) : (
          <EmptyState
            title={t("ui.services-are-being-added")}
            message={t("ui.browse-the-full-marketplace-while")}
            actionLabel={t("ui.explore-services")}
            onAction={() => router.push('/explore')}
          />
        )}
      </View>

      <View>
        <SectionHeader
          title={t("ui.top-professionals")}
          subtitle={t("ui.highly-rated-professionals-ready-to")}
          action={<RailAction label={t("ui.see-all")} onPress={() => router.push('/explore')} />}
        />
        {topProfessionals.isError ? (
          <ErrorState message={t("ui.top-professionals-could-not-be")} onRetry={() => void topProfessionals.refetch()} />
        ) : topProfessionals.isLoading ? (
          <ProfessionalRailSkeleton />
        ) : topProfessionals.data?.items.length ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.railContent} style={styles.rail}>
            {topProfessionals.data.items.slice(0, 6).map((provider) => (
              <MarketplaceProfessionalCard
                key={provider.id}
                provider={provider}
                onPress={() => openProvider(provider.id)}
                onBook={() => bookProvider(provider)}
              />
            ))}
          </ScrollView>
        ) : (
          <EmptyState
            title={t("ui.no-professionals-yet")}
            message={t("ui.top-professionals-will-appear-here")}
            actionLabel={t("ui.browse-all")}
            onAction={() => router.push('/explore')}
          />
        )}
      </View>

      <View>
        <SectionHeader
          title={selectedLocation ? t("ui.professionals-near-you") : t("ui.find-professionals-near-you")}
          subtitle={selectedLocation ? t("ui.close-to-your-selected-location") : t("ui.share-your-location-to-see-who-can-reach-you")}
          action={<RailAction label={t("ui.see-all")} onPress={() => router.push('/explore')} />}
        />
        {!selectedLocation ? (
          <Card variant="muted" style={styles.locationCard}>
            <View style={[styles.locationCardIcon, { backgroundColor: colors.surface }]}>
              <MapPin size={22} color={colors.primaryDark} />
            </View>
            <View style={styles.locationCardCopy}>
              <Text style={[typography.h3, { color: colors.text }]}>{t("ui.see-who-is-close-to")}</Text>
              <Text style={[typography.small, { color: colors.textSecondary }]}>
                {t("ui.set-your-location-to-find")}
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("ui.set-your-location")}
              onPress={() => router.push('/location')}
              style={({ pressed }) => [styles.locationButton, { backgroundColor: colors.primary }, pressed && styles.pressed]}
            >
              <Text style={[typography.button, { color: colors.textOnPrimary }]}>{t("ui.set-location")}</Text>
            </Pressable>
          </Card>
        ) : nearby.isError ? (
          <ErrorState message={t("ui.nearby-professionals-could-not-be")} onRetry={() => void nearby.refetch()} />
        ) : nearby.isLoading ? (
          <ProfessionalRailSkeleton />
        ) : nearby.data?.items.length ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.railContent} style={styles.rail}>
            {nearby.data.items.slice(0, 6).map((provider) => (
              <NearbyProviderCard key={provider.id} provider={provider} onPress={() => openProvider(provider.id)} />
            ))}
          </ScrollView>
        ) : (
          <EmptyState
            title={t("ui.no-nearby-professionals-found")}
            message={t("ui.try-a-wider-search-or")}
            actionLabel={t("ui.browse-all")}
            onAction={() => router.push('/explore')}
          />
        )}
      </View>

      <Card style={styles.stepsCard}>
        <SectionHeader title={t("ui.how-bii-localfinder-works")} subtitle={t("ui.three-simple-steps-to-get")} />
        {STEPS.map((step, index) => (
          <View key={step.titleKey} style={styles.step}>
            <View style={[styles.stepNumber, { backgroundColor: colors.primarySoft }]}>
              <Text style={[typography.bodyStrong, { color: colors.primaryDark }]}>{index + 1}</Text>
            </View>
            <View style={styles.stepCopy}>
              <Text style={[typography.bodyStrong, { color: colors.text }]}>{t(step.titleKey)}</Text>
              <Text style={[typography.small, { color: colors.textSecondary }]}>{t(step.bodyKey)}</Text>
            </View>
          </View>
        ))}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("ui.start-exploring")}
          onPress={() => router.push('/explore')}
          style={({ pressed }) => [styles.stepsAction, { borderColor: colors.primary }, pressed && styles.pressed]}
        >
          <Search size={16} color={colors.primaryDark} />
          <Text style={[typography.button, { color: colors.primaryDark }]}>{t("ui.start-exploring")}</Text>
        </Pressable>
      </Card>

      <Card variant="elevated" style={[styles.providerCta, { backgroundColor: colors.primary, borderColor: colors.primaryDark }]}>
        <View style={[styles.providerCtaIcon, { backgroundColor: colors.gold }]}>
          <BriefcaseBusiness size={24} color={colors.primaryDark} />
        </View>
        <Text style={[typography.h1, { color: colors.white }]}>{t("ui.grow-your-business-with-bii")}</Text>
        <Text style={[typography.small, styles.providerCtaBody]}>
          {t("ui.reach-nearby-customers-showcase-your")}
        </Text>
        <View style={styles.providerCtaPoints}>
          <View style={styles.providerCtaPoint}>
            <CheckCircle2 size={14} color={colors.gold} />
            <Text style={[typography.caption, styles.providerCtaPointText]}>{t("ui.get-discovered-locally")}</Text>
          </View>
          <View style={styles.providerCtaPoint}>
            <CheckCircle2 size={14} color={colors.gold} />
            <Text style={[typography.caption, styles.providerCtaPointText]}>{t("ui.receive-more-requests")}</Text>
          </View>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("ui.join-as-a-provider")}
          onPress={() => router.push('/become-provider')}
          style={({ pressed }) => [styles.providerCtaButton, { backgroundColor: colors.gold }, pressed && styles.pressed]}
        >
          <Text style={[typography.button, { color: colors.primaryDark }]}>{t("ui.join-as-a-provider-2")}</Text>
          <ArrowRight size={16} color={colors.primaryDark} />
        </Pressable>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.xl, paddingBottom: spacing.xxxl },
  hero: {
    marginHorizontal: -spacing.lg,
    marginTop: -spacing.lg,
    padding: spacing.xl,
    gap: spacing.lg,
    overflow: 'hidden',
    borderBottomLeftRadius: radius.xl,
    borderBottomRightRadius: radius.xl,
  },
  heroOverlay: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(4, 38, 29, 0.72)' },
  heroGlow: {
    position: 'absolute',
    width: 240,
    height: 240,
    borderRadius: 120,
    backgroundColor: 'rgba(216, 166, 78, 0.18)',
    top: -120,
    right: -70,
  },
  heroContent: { gap: spacing.lg },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  brandDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#B8893B' },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  avatarButton: { width: 38, height: 38, borderRadius: 19, overflow: 'hidden' },
  heroCopy: { gap: spacing.sm },
  heroSubtitle: { color: 'rgba(255,255,255,0.82)', maxWidth: 310 },
  location: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: '#FFFFFF',
    borderRadius: radius.lg,
    padding: spacing.sm,
  },
  locationIcon: {
    width: 34,
    height: 34,
    borderRadius: radius.md,
    backgroundColor: '#E3EDE6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  locationText: { flex: 1, gap: 1 },
  trustRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  trustPill: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  trustText: { color: 'rgba(255,255,255,0.82)' },
  rail: { marginHorizontal: -spacing.lg },
  railContent: { gap: spacing.md, paddingHorizontal: spacing.lg, paddingBottom: spacing.xs },
  promo: { borderRadius: radius.xl, padding: spacing.lg, gap: spacing.lg },
  promoTop: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  promoIcon: { width: 46, height: 46, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  promoCopy: { flex: 1, gap: spacing.xs },
  promoBody: { color: 'rgba(255,255,255,0.82)' },
  promoButton: {
    minHeight: 46,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
  },
  skeletonRail: { flexDirection: 'row', gap: spacing.md },
  skeletonCard: { width: 268, borderRadius: radius.xl, borderWidth: borderWidth.thin, padding: spacing.md, gap: spacing.sm },
  skeletonTop: { flexDirection: 'row', gap: spacing.md, alignItems: 'center' },
  skeletonLines: { flex: 1, gap: spacing.sm },
  nearbyCard: {
    width: 244,
    borderRadius: radius.lg,
    borderWidth: borderWidth.thin,
    padding: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  nearbyText: { flex: 1, gap: 3, minWidth: 0 },
  nearbyNameRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  nearbyMeta: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  locationCard: { gap: spacing.md, alignItems: 'flex-start' },
  locationCardIcon: { width: 46, height: 46, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  locationCardCopy: { gap: spacing.xs },
  locationButton: { minHeight: 46, borderRadius: radius.md, paddingHorizontal: spacing.lg, alignItems: 'center', justifyContent: 'center' },
  stepsCard: { gap: spacing.sm },
  step: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md, paddingVertical: spacing.xs },
  stepNumber: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  stepCopy: { flex: 1, gap: 2 },
  stepsAction: {
    marginTop: spacing.sm,
    minHeight: 46,
    borderRadius: radius.md,
    borderWidth: borderWidth.thin,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
  },
  providerCta: { gap: spacing.md },
  providerCtaIcon: { width: 50, height: 50, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  providerCtaBody: { color: 'rgba(255,255,255,0.82)' },
  providerCtaPoints: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  providerCtaPoint: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  providerCtaPointText: { color: 'rgba(255,255,255,0.86)' },
  providerCtaButton: {
    marginTop: spacing.xs,
    minHeight: 48,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
  },
  pressed: { opacity: 0.86 },
});
