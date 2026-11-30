import { useQueryClient } from '@tanstack/react-query';
import {
  ArrowRight,
  BadgeCheck,
  Bell,
  ChevronRight,
  ClipboardList,
  MapPin,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  Wrench,
} from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Pressable, RefreshControl, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Text } from '@/src/components/ui/Typography';
import { ProviderCard } from '@/src/components/domain/ProviderCard';
import { Card, SectionHeader } from '@/src/components/ui/Card';
import { IconButton } from '@/src/components/ui/IconButton';
import { ListSkeleton } from '@/src/components/ui/Skeleton';
import { SearchBar } from '@/src/components/ui/SearchBar';
import { Screen } from '@/src/components/ui/Screen';
import { EmptyState, ErrorState } from '@/src/components/ui/States';
import { useCategories, usePersonalization, useProviderSearch } from '@/src/hooks/queries';
import { queryKeys } from '@/src/hooks/queries';
import { useAppStore } from '@/src/stores/app.store';
import { useAuthStore } from '@/src/stores/auth.store';
import { useTheme } from '@/src/theme/ThemeProvider';
import { elevation } from '@/src/theme/elevation';
import { borderWidth, hit, radius, spacing, typography } from '@/src/theme/metrics';

type SectionProvider = { id: string; businessName?: string };

const HERO_SLIDES = [
  {
    key: 'local',
    image: require('../../../assets/home/hero-local-pros.png'),
    caption: 'Local talent, right around the corner',
  },
  {
    key: 'skills',
    image: require('../../../assets/home/hero-skilled-trades.png'),
    caption: 'Skilled professionals for every job',
  },
  {
    key: 'booking',
    image: require('../../../assets/home/hero-compare-book.png'),
    caption: 'Compare quotes and book with confidence',
  },
] as const;

function QuickAction({
  icon,
  title,
  subtitle,
  onPress,
}: {
  icon: ReactNode;
  title: string;
  subtitle: string;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Card onPress={onPress} accessibilityLabel={title} style={[styles.quickAction, { borderColor: colors.border }]}>
      <View style={[styles.quickIcon, { backgroundColor: colors.primarySoft }]}>{icon}</View>
      <View style={{ gap: 2 }}>
        <Text style={[typography.bodyStrong, { color: colors.text }]} numberOfLines={1}>
          {title}
        </Text>
        <Text style={[typography.caption, { color: colors.textMuted }]} numberOfLines={1}>
          {subtitle}
        </Text>
      </View>
    </Card>
  );
}

function TrustPill({ icon, label }: { icon: ReactNode; label: string }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.trustPill, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <View style={[styles.trustIcon, { backgroundColor: colors.primarySoft }]}>{icon}</View>
      <Text style={[typography.caption, { color: colors.textSecondary }]}>{label}</Text>
    </View>
  );
}

export default function CustomerHomeScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { width } = useWindowDimensions();
  const { colors } = useTheme();
  const user = useAuthStore((state) => state.user);
  const selectedLocation = useAppStore((state) => state.selectedLocation);
  const [search, setSearch] = useState('');
  const [categoryQuery, setCategoryQuery] = useState('');
  const [activeSlide, setActiveSlide] = useState(0);
  const slideOpacities = useRef(
    HERO_SLIDES.map((_, index) => new Animated.Value(index === 0 ? 1 : 0)),
  ).current;
  const currentSlide = useRef(0);
  const lat = selectedLocation?.latitude;
  const lng = selectedLocation?.longitude;
  const locationParams = lat !== undefined && lng !== undefined ? { lat, lng } : {};
  const categories = useCategories();
  const filteredCategories = useMemo(() => {
    const needle = categoryQuery.trim().toLowerCase();
    const options = categories.data ?? [];
    if (!needle) return options;
    return options.filter((category) => category.name.toLowerCase().includes(needle));
  }, [categories.data, categoryQuery]);
  const personalization = usePersonalization(lat, lng);
  const featured = useProviderSearch({ ...locationParams, sort: 'highest_rated', limit: 5 });
  const nearby = useProviderSearch(
    lat !== undefined && lng !== undefined ? { lat, lng, sort: 'nearest', limit: 5 } : { sort: 'recommended', limit: 5 },
  );
  const refreshing = categories.isFetching || personalization.isFetching || featured.isFetching || nearby.isFetching;
  const heroHeight = Math.round(Math.min(440, Math.max(360, width * 1.02)));

  const goToSlide = useCallback(
    (next: number) => {
      if (next === currentSlide.current || next < 0 || next >= HERO_SLIDES.length) return;
      const previous = currentSlide.current;
      currentSlide.current = next;
      setActiveSlide(next);
      Animated.timing(slideOpacities[next], {
        toValue: 1,
        duration: 700,
        easing: Easing.inOut(Easing.cubic),
        useNativeDriver: true,
      }).start();
      Animated.timing(slideOpacities[previous], {
        toValue: 0,
        duration: 700,
        easing: Easing.inOut(Easing.cubic),
        useNativeDriver: true,
      }).start();
    },
    [slideOpacities],
  );

  useEffect(() => {
    const timer = setInterval(() => {
      goToSlide((currentSlide.current + 1) % HERO_SLIDES.length);
    }, 5200);
    return () => clearInterval(timer);
  }, [goToSlide]);

  const refresh = () => {
    void Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.categories }),
      queryClient.invalidateQueries({ queryKey: queryKeys.personalization(lat, lng) }),
      queryClient.invalidateQueries({ queryKey: ['providers', 'search'] }),
    ]);
  };

  const submitSearch = () => {
    const q = search.trim();
    router.push({ pathname: '/explore', params: q ? { q } : {} });
  };

  const personalizedSections = useMemo(() => {
    const sections = personalization.data?.sections;
    if (!sections || typeof sections !== 'object') return [] as Array<{ key: string; title: string; items: SectionProvider[] }>;
    return Object.entries(sections)
      .map(([key, value]) => {
        if (!Array.isArray(value)) return null;
        const items = value.filter((item): item is SectionProvider => Boolean(item && typeof item === 'object' && 'id' in item));
        if (!items.length) return null;
        const title = key.replace(/([A-Z])/g, ' $1').replace(/_/g, ' ').trim();
        return { key, title: title.charAt(0).toUpperCase() + title.slice(1), items: items.slice(0, 5) };
      })
      .filter((s): s is { key: string; title: string; items: SectionProvider[] } => Boolean(s))
      .slice(0, 2);
  }, [personalization.data?.sections]);

  return (
    <Screen
      contentStyle={styles.content}
      scroll
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.primary} />}
    >
      <View style={[styles.hero, { backgroundColor: colors.primary, height: heroHeight }, elevation.subtle]}>
        {HERO_SLIDES.map((slide, index) => (
          <Animated.Image
            key={slide.key}
            source={slide.image}
            resizeMode="cover"
            style={[
              styles.heroImage,
              { width, height: heroHeight, opacity: slideOpacities[index] },
            ]}
          />
        ))}
        <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.primary, opacity: 0.46 }]} />
        <View style={[StyleSheet.absoluteFill, styles.heroShade]} />
        <View style={[styles.heroOrb, { backgroundColor: colors.gold, opacity: 0.14 }]} />
        <View style={[styles.heroRing, { borderColor: colors.gold, opacity: 0.3 }]} />

        <View style={styles.heroContent}>
          <View style={styles.header}>
            <View style={{ flex: 1, gap: spacing.xs }}>
              <View style={styles.eyebrowRow}>
                <View style={[styles.eyebrowDot, { backgroundColor: colors.gold }]} />
                <Text style={[typography.eyebrow, { color: colors.gold }]}>
                  {selectedLocation?.city ?? 'BII LOCALFINDER'}
                </Text>
              </View>
              <Text style={[typography.display, { color: colors.white }]}>
                {personalization.data?.greeting ?? `Hello, ${user?.firstName ?? 'there'}`}
              </Text>
              <Text style={[typography.body, { color: colors.white, opacity: 0.88 }]}>
                Find trusted local professionals, compare quotes, and book with confidence.
              </Text>
              <View style={styles.slideCaption}>
                <Sparkles size={14} color={colors.gold} />
                <Text style={[typography.caption, { color: colors.gold }]}>{HERO_SLIDES[activeSlide].caption}</Text>
              </View>
            </View>
            <IconButton
              icon={<Bell size={20} />}
              label="Notifications"
              variant="surface"
              onPress={() => router.push('/notifications')}
            />
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Change location"
            onPress={() => router.push('/location')}
            style={[styles.location, { backgroundColor: colors.surface, borderColor: colors.border }]}
          >
            <MapPin size={16} color={colors.gold} />
            <Text style={[typography.small, { color: colors.text, flex: 1 }]} numberOfLines={1}>
              {selectedLocation?.label ?? 'Set your location for nearby professionals'}
            </Text>
            <ChevronRight size={16} color={colors.textMuted} />
          </Pressable>

          <SearchBar
            value={search}
            onChangeText={setSearch}
            placeholder="What service do you need?"
            onSubmitEditing={submitSearch}
            onClear={() => setSearch('')}
          />

          <View style={styles.slides}>
            {HERO_SLIDES.map((slide, index) => (
              <Pressable
                key={slide.key}
                accessibilityRole="button"
                accessibilityLabel={`Show ${slide.caption}`}
                onPress={() => goToSlide(index)}
                style={styles.slideHit}
              >
                <View
                  style={[
                    styles.slideDot,
                    {
                      backgroundColor: activeSlide === index ? colors.gold : colors.white,
                      opacity: activeSlide === index ? 1 : 0.45,
                      width: activeSlide === index ? 20 : 6,
                    },
                  ]}
                />
              </Pressable>
            ))}
          </View>
        </View>
      </View>

      <View style={styles.quickActions}>
        <QuickAction
          icon={<Search size={18} color={colors.primaryDark} />}
          title="Find a pro"
          subtitle="Browse services"
          onPress={() => router.push('/explore')}
        />
        <QuickAction
          icon={<ClipboardList size={18} color={colors.primaryDark} />}
          title="Post a request"
          subtitle="Get quick quotes"
          onPress={() => router.push('/request/new')}
        />
        <QuickAction
          icon={<ArrowRight size={18} color={colors.primaryDark} />}
          title="My requests"
          subtitle="Track progress"
          onPress={() => router.push('/requests')}
        />
      </View>

      <View style={[styles.trustStrip, { backgroundColor: colors.surfaceAlt, borderColor: colors.border }]}>
        <TrustPill icon={<ShieldCheck size={15} color={colors.primaryDark} />} label="Verified professionals" />
        <TrustPill icon={<BadgeCheck size={15} color={colors.primaryDark} />} label="Transparent quotes" />
        <TrustPill icon={<Star size={15} color={colors.primaryDark} />} label="Client reviews" />
      </View>

      <View>
        <SectionHeader
          title="Browse categories"
          subtitle="Start with a service type"
          action={
            <Pressable accessibilityRole="button" onPress={() => router.push('/explore')}>
              <Text style={[typography.small, { color: colors.primaryDark, fontWeight: '600' }]}>Explore</Text>
            </Pressable>
          }
        />
        {categories.isError ? (
          <ErrorState message="Categories could not be loaded." onRetry={refresh} />
        ) : (
          <>
            <SearchBar
              value={categoryQuery}
              onChangeText={setCategoryQuery}
              placeholder="Search categories"
              onClear={() => setCategoryQuery('')}
            />
            {categories.isLoading ? (
              <View style={styles.categories}>
                {[0, 1, 2, 3, 4, 5].map((index) => (
                  <View key={index} style={[styles.category, { backgroundColor: colors.surfaceAlt, borderColor: colors.border }]} />
                ))}
              </View>
            ) : filteredCategories.length ? (
              <View style={styles.categories}>
                {(categoryQuery ? filteredCategories : filteredCategories.slice(0, 8)).map((category) => (
                  <Pressable
                    key={category.id}
                    accessibilityRole="button"
                    accessibilityLabel={`Browse ${category.name}`}
                    onPress={() => router.push({ pathname: '/explore', params: { categoryId: category.id } })}
                    style={[styles.category, { backgroundColor: colors.surface, borderColor: colors.border }]}
                  >
                    <View style={[styles.categoryIcon, { backgroundColor: colors.primarySoft }]}>
                      <Wrench size={18} color={colors.primaryDark} />
                    </View>
                    <Text style={[typography.caption, { color: colors.text, textAlign: 'center' }]} numberOfLines={2}>
                      {category.name}
                    </Text>
                  </Pressable>
                ))}
              </View>
            ) : (
              <EmptyState
                title={categoryQuery ? 'No matching categories' : 'No categories yet'}
                message={categoryQuery ? 'Try a different search term.' : 'The service catalogue is being prepared.'}
              />
            )}
          </>
        )}
      </View>

      {personalizedSections.map((section) => (
        <View key={section.key}>
          <SectionHeader title={section.title} subtitle="Based on your activity" />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.horizontalCards}>
            {section.items.map((item) => (
              <Card
                key={item.id}
                onPress={() => router.push({ pathname: '/provider/[id]', params: { id: item.id } })}
                style={styles.miniCard}
              >
                <View style={styles.miniCardTop}>
                  <Sparkles size={16} color={colors.primary} />
                  <ArrowRight size={15} color={colors.textMuted} />
                </View>
                <Text style={[typography.bodyStrong, { color: colors.text }]} numberOfLines={2}>
                  {item.businessName ?? 'Provider'}
                </Text>
                <Text style={[typography.caption, { color: colors.textMuted }]}>View profile</Text>
              </Card>
            ))}
          </ScrollView>
        </View>
      ))}

      <View>
        <SectionHeader
          title={selectedLocation ? 'Nearby professionals' : 'Recommended professionals'}
          subtitle={selectedLocation ? 'Close to your selected location' : 'Set a location for nearby matches'}
          action={
            <Pressable accessibilityRole="button" onPress={() => router.push('/explore')}>
              <Text style={[typography.small, { color: colors.primaryDark, fontWeight: '600' }]}>View all</Text>
            </Pressable>
          }
        />
        {nearby.isError ? (
          <ErrorState message="Providers could not be loaded." onRetry={refresh} />
        ) : nearby.isLoading ? (
          <ListSkeleton rows={3} />
        ) : nearby.data?.items.length ? (
          <View style={{ gap: spacing.md }}>
            {nearby.data.items.map((provider) => (
              <ProviderCard
                key={provider.id}
                provider={provider}
                onPress={() => router.push({ pathname: '/provider/[id]', params: { id: provider.id } })}
              />
            ))}
          </View>
        ) : (
          <EmptyState
            title="No professionals yet"
            message="Try setting a location or browsing another category."
            actionLabel="Set location"
            onAction={() => router.push('/location')}
          />
        )}
      </View>

      <Card variant="elevated" style={[styles.promo, { backgroundColor: colors.primary, borderColor: colors.primaryDark }]}>
        <View style={[styles.promoIcon, { backgroundColor: colors.gold }]}>
          <ClipboardList size={22} color={colors.primaryDark} />
        </View>
        <View style={{ flex: 1, gap: spacing.xs }}>
          <Text style={[typography.h3, { color: colors.white }]}>Can't find the right pro?</Text>
          <Text style={[typography.small, { color: colors.white, opacity: 0.82 }]}>
            Describe the job once and receive quotes from nearby professionals.
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Post a request"
          onPress={() => router.push('/request/new')}
          style={[styles.promoButton, { backgroundColor: colors.gold }]}
        >
          <Text style={[typography.button, { color: colors.primaryDark }]}>Post request</Text>
        </Pressable>
      </Card>

      <View style={{ paddingBottom: spacing.xxl }}>
        <SectionHeader title="Top rated" subtitle="Highly reviewed by clients" />
        {featured.isError ? (
          <ErrorState message="Top rated professionals could not be loaded." onRetry={refresh} />
        ) : featured.isLoading ? (
          <ListSkeleton rows={2} />
        ) : featured.data?.items.length ? (
          <View style={{ gap: spacing.md }}>
            {featured.data.items.slice(0, 3).map((provider) => (
              <ProviderCard
                key={provider.id}
                provider={provider}
                onPress={() => router.push({ pathname: '/provider/[id]', params: { id: provider.id } })}
              />
            ))}
          </View>
        ) : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.xl },
  hero: {
    marginHorizontal: -spacing.lg,
    marginTop: -spacing.lg,
    padding: spacing.xl,
    gap: spacing.lg,
    overflow: 'hidden',
    borderBottomLeftRadius: radius.xl,
    borderBottomRightRadius: radius.xl,
  },
  heroImage: { position: 'absolute', top: 0, left: 0 },
  heroShade: {
    backgroundColor: 'rgba(2, 16, 13, 0.3)',
  },
  heroOrb: {
    position: 'absolute',
    width: 220,
    height: 220,
    borderRadius: 110,
    top: -110,
    right: -70,
  },
  heroRing: {
    position: 'absolute',
    width: 130,
    height: 130,
    borderRadius: 65,
    borderWidth: 1,
    bottom: 86,
    right: 28,
  },
  heroContent: { gap: spacing.lg, zIndex: 1 },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  eyebrowRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  eyebrowDot: { width: 6, height: 6, borderRadius: 3 },
  slideCaption: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginTop: spacing.xs },
  location: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderWidth: borderWidth.thin,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  slides: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs },
  slideHit: { minWidth: hit.compact, minHeight: hit.compact, alignItems: 'center', justifyContent: 'center' },
  slideDot: { height: 6, borderRadius: radius.pill },
  quickActions: { flexDirection: 'row', gap: spacing.sm },
  quickAction: { flex: 1, minWidth: 0, padding: spacing.md, gap: spacing.sm },
  quickIcon: { width: 38, height: 38, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
  trustStrip: {
    flexDirection: 'row',
    gap: spacing.sm,
    padding: spacing.sm,
    borderRadius: radius.lg,
    borderWidth: borderWidth.thin,
  },
  trustPill: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.pill,
    borderWidth: borderWidth.thin,
  },
  trustIcon: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  categories: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  category: {
    width: '31%',
    minHeight: 100,
    borderRadius: radius.md,
    borderWidth: borderWidth.thin,
    padding: spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
  },
  categoryIcon: { width: 40, height: 40, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
  horizontalCards: { gap: spacing.md, paddingVertical: spacing.xs },
  miniCard: { width: 168, gap: spacing.sm },
  miniCardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  promo: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, flexWrap: 'wrap' },
  promoIcon: { width: 48, height: 48, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  promoButton: { minHeight: hit.min, justifyContent: 'center', paddingHorizontal: spacing.md, borderRadius: radius.md },
});
