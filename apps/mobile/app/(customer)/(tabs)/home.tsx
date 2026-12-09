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

const STEPS = [
  { title: 'Search or post a job', body: 'Tell us what you need and where you need it.' },
  { title: 'Compare trusted pros', body: 'Review profiles, prices, ratings and verified reviews.' },
  { title: 'Book with confidence', body: 'Agree the details, book the pro and get the job done.' },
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
  const { colors } = useTheme();
  const name = formatBusinessName(provider.businessName);
  const location = provider.location?.city ?? provider.city;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`View ${name}`}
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
            {typeof provider.rating === 'number' && provider.rating > 0 ? provider.rating.toFixed(1) : 'New'}
          </Text>
          <Text style={[typography.caption, { color: colors.textMuted }]} numberOfLines={1}>
            {provider.distanceKm != null ? `${provider.distanceKm.toFixed(1)} km` : location || 'Rwanda'}
          </Text>
        </View>
      </View>
      <ChevronRight size={17} color={colors.textMuted} />
    </Pressable>
  );
}

export default function CustomerHomeScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { colors } = useTheme();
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
  const greeting = user?.firstName ? `Hello, ${user.firstName}` : 'Find local talent';
  const providerName = `${user?.firstName ?? ''} ${user?.lastName ?? ''}`.trim() || 'Profile';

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
        <Image source={MARKETPLACE_HERO_IMAGE} style={StyleSheet.absoluteFill} resizeMode="cover" />
        <View style={styles.heroOverlay} />
        <View style={styles.heroGlow} />
        <View style={styles.heroContent}>
          <View style={styles.header}>
            <View style={styles.brandRow}>
              <View style={styles.brandDot} />
              <Text style={[typography.eyebrow, { color: colors.white }]}>BII LOCALFINDER</Text>
            </View>
            <View style={styles.headerActions}>
              <IconButton
                icon={<Bell size={19} color={colors.white} />}
                label="Notifications"
                variant="ghost"
                onPress={() => router.push('/notifications')}
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Open profile"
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
              Trusted local professionals for every job, from quick fixes to big projects.
            </Text>
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Change location"
            onPress={() => router.push('/location')}
            style={({ pressed }) => [styles.location, pressed && styles.pressed]}
          >
            <View style={styles.locationIcon}>
              <MapPin size={16} color={colors.primaryDark} />
            </View>
            <View style={styles.locationText}>
              <Text style={[typography.caption, { color: colors.textMuted }]}>Your location</Text>
              <Text style={[typography.small, { color: colors.text, fontWeight: '600' }]} numberOfLines={1}>
                {selectedLocation?.label ?? 'Set your location for nearby pros'}
              </Text>
            </View>
            <ChevronRight size={16} color={colors.textMuted} />
          </Pressable>

          <SearchBar
            value={search}
            onChangeText={setSearch}
            placeholder="Search for services, professionals..."
            onSubmitEditing={submitSearch}
            onClear={() => setSearch('')}
          />

          <View style={styles.trustRow}>
            <View style={styles.trustPill}>
              <ShieldCheck size={13} color={colors.white} />
              <Text style={[typography.caption, styles.trustText]}>Verified providers</Text>
            </View>
            <View style={styles.trustPill}>
              <Wallet size={13} color={colors.white} />
              <Text style={[typography.caption, styles.trustText]}>Direct payment</Text>
            </View>
          </View>
        </View>
      </View>

      <View>
        <SectionHeader
          title="Explore Categories"
          subtitle="Find trusted help for every part of your home and life"
          action={<RailAction label="See All" onPress={() => router.push('/explore')} />}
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
        accessibilityLabel="Post a request"
        onPress={() => router.push('/request/new')}
        style={({ pressed }) => [styles.promo, { backgroundColor: colors.primary }, elevation.subtle, pressed && styles.pressed]}
      >
        <View style={styles.promoTop}>
          <View style={[styles.promoIcon, { backgroundColor: colors.gold }]}>
            <Sparkles size={22} color={colors.primaryDark} />
          </View>
          <View style={styles.promoCopy}>
            <Text style={[typography.h2, { color: colors.white }]}>Need something specific?</Text>
            <Text style={[typography.small, styles.promoBody]}>
              Post a request once and compare quotes from nearby professionals.
            </Text>
          </View>
        </View>
        <View style={[styles.promoButton, { backgroundColor: colors.gold }]}>
          <Text style={[typography.button, { color: colors.primaryDark }]}>Post a request</Text>
          <ArrowRight size={16} color={colors.primaryDark} />
        </View>
      </Pressable>

      <View>
        <SectionHeader
          title="Popular Services"
          subtitle="Clear prices from trusted local professionals"
          action={<RailAction label="See All" onPress={() => router.push('/explore')} />}
        />
        {offerings.isError ? (
          <ErrorState message="Popular services could not be loaded." onRetry={() => void offerings.refetch()} />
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
            title="Services are being added"
            message="Browse the full marketplace while providers publish their services."
            actionLabel="Explore services"
            onAction={() => router.push('/explore')}
          />
        )}
      </View>

      <View>
        <SectionHeader
          title="Top Professionals"
          subtitle="Highly rated professionals ready to help"
          action={<RailAction label="See All" onPress={() => router.push('/explore')} />}
        />
        {topProfessionals.isError ? (
          <ErrorState message="Top professionals could not be loaded." onRetry={() => void topProfessionals.refetch()} />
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
            title="No professionals yet"
            message="Top professionals will appear here as providers publish their services."
            actionLabel="Browse all"
            onAction={() => router.push('/explore')}
          />
        )}
      </View>

      <View>
        <SectionHeader
          title={selectedLocation ? 'Professionals Near You' : 'Find Professionals Near You'}
          subtitle={selectedLocation ? 'Close to your selected location' : 'Share your location to see who can reach you'}
          action={<RailAction label="See All" onPress={() => router.push('/explore')} />}
        />
        {!selectedLocation ? (
          <Card variant="muted" style={styles.locationCard}>
            <View style={[styles.locationCardIcon, { backgroundColor: colors.surface }]}>
              <MapPin size={22} color={colors.primaryDark} />
            </View>
            <View style={styles.locationCardCopy}>
              <Text style={[typography.h3, { color: colors.text }]}>See who is close to you</Text>
              <Text style={[typography.small, { color: colors.textSecondary }]}>
                Set your location to find providers within your area.
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Set your location"
              onPress={() => router.push('/location')}
              style={({ pressed }) => [styles.locationButton, { backgroundColor: colors.primary }, pressed && styles.pressed]}
            >
              <Text style={[typography.button, { color: colors.textOnPrimary }]}>Set location</Text>
            </Pressable>
          </Card>
        ) : nearby.isError ? (
          <ErrorState message="Nearby professionals could not be loaded." onRetry={() => void nearby.refetch()} />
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
            title="No nearby professionals found"
            message="Try a wider search or browse all professionals."
            actionLabel="Browse all"
            onAction={() => router.push('/explore')}
          />
        )}
      </View>

      <Card style={styles.stepsCard}>
        <SectionHeader title="How BII LocalFinder Works" subtitle="Three simple steps to get help" />
        {STEPS.map((step, index) => (
          <View key={step.title} style={styles.step}>
            <View style={[styles.stepNumber, { backgroundColor: colors.primarySoft }]}>
              <Text style={[typography.bodyStrong, { color: colors.primaryDark }]}>{index + 1}</Text>
            </View>
            <View style={styles.stepCopy}>
              <Text style={[typography.bodyStrong, { color: colors.text }]}>{step.title}</Text>
              <Text style={[typography.small, { color: colors.textSecondary }]}>{step.body}</Text>
            </View>
          </View>
        ))}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Start exploring"
          onPress={() => router.push('/explore')}
          style={({ pressed }) => [styles.stepsAction, { borderColor: colors.primary }, pressed && styles.pressed]}
        >
          <Search size={16} color={colors.primaryDark} />
          <Text style={[typography.button, { color: colors.primaryDark }]}>Start exploring</Text>
        </Pressable>
      </Card>

      <Card variant="elevated" style={[styles.providerCta, { backgroundColor: colors.primary, borderColor: colors.primaryDark }]}>
        <View style={[styles.providerCtaIcon, { backgroundColor: colors.gold }]}>
          <BriefcaseBusiness size={24} color={colors.primaryDark} />
        </View>
        <Text style={[typography.h1, { color: colors.white }]}>Grow your business with BII LocalFinder</Text>
        <Text style={[typography.small, styles.providerCtaBody]}>
          Reach nearby customers, showcase your work and manage bookings in one place.
        </Text>
        <View style={styles.providerCtaPoints}>
          <View style={styles.providerCtaPoint}>
            <CheckCircle2 size={14} color={colors.gold} />
            <Text style={[typography.caption, styles.providerCtaPointText]}>Get discovered locally</Text>
          </View>
          <View style={styles.providerCtaPoint}>
            <CheckCircle2 size={14} color={colors.gold} />
            <Text style={[typography.caption, styles.providerCtaPointText]}>Receive more requests</Text>
          </View>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Join as a provider"
          onPress={() => router.push('/become-provider')}
          style={({ pressed }) => [styles.providerCtaButton, { backgroundColor: colors.gold }, pressed && styles.pressed]}
        >
          <Text style={[typography.button, { color: colors.primaryDark }]}>Join as a Provider</Text>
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
