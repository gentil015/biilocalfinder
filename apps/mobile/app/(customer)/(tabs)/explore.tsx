import { useI18n, type TranslationKey } from '@/src/i18n';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  Bookmark,
  Check,
  ChevronRight,
  LayoutList,
  Map as MapIcon,
  MapPin,
  Navigation,
  Scale,
  SlidersHorizontal,
  Sparkles,
} from '@/src/components/icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Image, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '@/src/components/ui/Typography';
import MapView, { Marker } from 'react-native-maps';
import { ProviderCard } from '@/src/components/domain/ProviderCard';
import { ServiceCard } from '@/src/components/domain/ServiceCard';
import { MarketplaceCategoryCard } from '@/src/components/marketplace/MarketplaceCategoryCard';
import { BottomSheet } from '@/src/components/ui/BottomSheet';
import { Button } from '@/src/components/ui/Button';
import { SectionHeader } from '@/src/components/ui/Card';
import { Chip } from '@/src/components/ui/Chip';
import { IconButton } from '@/src/components/ui/IconButton';
import { Input } from '@/src/components/ui/Input';
import { ListSkeleton } from '@/src/components/ui/Skeleton';
import { Screen } from '@/src/components/ui/Screen';
import { SearchableChips } from '@/src/components/ui/SearchableChips';
import { SearchBar } from '@/src/components/ui/SearchBar';
import { SegmentedControl } from '@/src/components/ui/SegmentedControl';
import { EmptyState, ErrorState } from '@/src/components/ui/States';
import { MARKETPLACE_CATEGORIES, MARKETPLACE_HERO_IMAGE, type MarketplaceCategory } from '@/src/constants/marketplace';
import { useCategories, useProviderSearch, useServiceSearch, useServices } from '@/src/hooks/queries';
import { useCurrentLocation } from '@/src/hooks/useLocation';
import { useAppStore } from '@/src/stores/app.store';
import { useTheme } from '@/src/theme/ThemeProvider';
import { elevation } from '@/src/theme/elevation';
import { radius, spacing, typography } from '@/src/theme/metrics';
import { discoveryApi, type ProviderSearchParams } from '@/src/services/api/endpoints/discovery';
import { parityCustomerApi } from '@/src/services/api/endpoints/parity-customer';
import { toApiError } from '@/src/services/api/errors';

const SORTS: { labelKey: TranslationKey; value: string }[] = [
  { labelKey: 'explore.sort.recommended', value: 'recommended' },
  { labelKey: 'explore.sort.nearest', value: 'nearest' },
  { labelKey: 'explore.sort.topRated', value: 'highest_rated' },
  { labelKey: 'explore.sort.lowestPrice', value: 'lowest_price' },
  { labelKey: 'explore.sort.mostExperienced', value: 'most_experienced' },
  { labelKey: 'explore.sort.availableNow', value: 'available_now' },
];

type ExploreParams = {
  q?: string;
  city?: string;
  categoryId?: string;
  serviceId?: string;
  verifiedOnly?: string;
  sort?: string;
  radiusKm?: string;
  minRating?: string;
  minPrice?: string;
  maxPrice?: string;
  minExperience?: string;
  availableNow?: string;
  attributes?: string;
};

type CategoryAttribute = {
  id: string;
  name: string;
  slug: string;
  type: string;
  isFilterable?: boolean;
  options: string[];
};

function asString(v: string | string[] | undefined) { return Array.isArray(v) ? v[0] : v; }
function asBool(v: string | string[] | undefined) { return asString(v) === 'true'; }
function hasParsedCriteria(parsed: { chips?: Array<{ key: string; value: string }> }): boolean {
  return (parsed.chips ?? []).some((chip) => !(chip.key === 'urgency' && chip.value === 'normal'));
}
function asNumber(v: string): number | undefined {
  if (!v.trim()) return undefined;
  const parsed = Number(v);
  return Number.isFinite(parsed) ? parsed : undefined;
}
function clampNumber(value: number | undefined, min: number, max: number, fallback?: number): number | undefined {
  if (value === undefined) return fallback;
  return Math.min(max, Math.max(min, value));
}
function clampNumberString(value: string | undefined, min: number, max: number, fallback?: number): string {
  if (value === undefined || !value.trim()) return fallback === undefined ? '' : String(fallback);
  return String(clampNumber(asNumber(value), min, max, fallback));
}
function parseAttributes(v: string | string[] | undefined): Record<string, string> {
  const raw = asString(v);
  if (!raw) return {};
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return Object.fromEntries(
      Object.entries(parsed as Record<string, unknown>)
        .filter((entry): entry is [string, string] => typeof entry[1] === 'string' && entry[1].length > 0),
    );
  } catch {
    return {};
  }
}
function stringifyAttributes(attributes: Record<string, string>): string | undefined {
  return Object.keys(attributes).length ? JSON.stringify(attributes) : undefined;
}
function asCategoryAttributes(value: unknown[] | undefined): CategoryAttribute[] {
  return (value ?? []).flatMap((item) => {
    if (!item || typeof item !== 'object') return [];
    const raw = item as Record<string, unknown>;
    if (raw.isFilterable !== true || typeof raw.slug !== 'string' || typeof raw.name !== 'string') return [];
    const options = Array.isArray(raw.options) ? raw.options.filter((option): option is string => typeof option === 'string') : [];
    return [{
      id: typeof raw.id === 'string' ? raw.id : raw.slug,
      name: raw.name,
      slug: raw.slug,
      type: typeof raw.type === 'string' ? raw.type : 'TEXT',
      isFilterable: true,
      options,
    }];
  });
}

function AttributeFilterInput({
  attribute,
  value,
  onChange,
}: {
  attribute: CategoryAttribute;
  value: string | undefined;
  onChange: (value: string | undefined) => void;
}) {
  const { t } = useI18n();
  const { colors } = useTheme();
  if (attribute.type === 'BOOLEAN') {
    return (
      <View style={styles.attributeRow}>
        <Text style={[typography.small, { color: colors.textSecondary, flex: 1 }]}>{attribute.name}</Text>
        <View style={styles.sheetChips}>
          {
            [
              { label: t("catalog.yes"), value: 'true' },
              { label: t('common.no'), value: 'false' },
            ].map((option) => (
            <Chip
              key={option.value}
              label={option.label}
              selected={value === option.value}
              onPress={() => onChange(value === option.value ? undefined : option.value)}
            />
          ))}
        </View>
      </View>
    );
  }
  if (attribute.type === 'SELECT' || attribute.type === 'MULTI_SELECT') {
    return (
      <View style={styles.attributeBlock}>
        <Text style={[typography.small, { color: colors.textSecondary }]}>{attribute.name}</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.attributeChips}>
          {attribute.options.map((option) => (
            <Chip
              key={option}
              label={option}
              selected={value === option}
              onPress={() => onChange(value === option ? undefined : option)}
            />
          ))}
        </ScrollView>
      </View>
    );
  }
  return (
    <Input
      label={attribute.name}
      value={value ?? ''}
      onChangeText={(text) => onChange(text || undefined)}
      keyboardType={attribute.type === 'NUMBER' || attribute.type === 'PRICE' ? 'numeric' : 'default'}
      placeholder={attribute.options?.join(', ')}
    />
  );
}

export default function ExploreScreen() {
  const { t } = useI18n();
  const params = useLocalSearchParams<ExploreParams>();
  const router = useRouter();
  const { colors } = useTheme();
  const selectedLocation = useAppStore((state) => state.selectedLocation);
  const { location: deviceLocation, refresh: refreshLocation } = useCurrentLocation();
  const initialQuery = asString(params.q) || asString(params.city) || '';
  const [query, setQuery] = useState(initialQuery);
  const [debouncedQuery, setDebouncedQuery] = useState(initialQuery);
  const [sort, setSort] = useState<string>(asString(params.sort) ?? 'recommended');
  const [categoryId, setCategoryId] = useState<string | undefined>(asString(params.categoryId));
  const [serviceId, setServiceId] = useState<string | undefined>(asString(params.serviceId));
  const [verifiedOnly, setVerifiedOnly] = useState(asBool(params.verifiedOnly));
  const [radiusKm, setRadiusKm] = useState(asString(params.radiusKm) ?? '15');
  const [minRating, setMinRating] = useState(asString(params.minRating) ?? '');
  const [minPrice, setMinPrice] = useState(asString(params.minPrice) ?? '');
  const [maxPrice, setMaxPrice] = useState(asString(params.maxPrice) ?? '');
  const [minExperience, setMinExperience] = useState(asString(params.minExperience) ?? '');
  const [availableNow, setAvailableNow] = useState(asBool(params.availableNow));
  const [attributes, setAttributes] = useState<Record<string, string>>(() => parseAttributes(params.attributes));
  const [viewMode, setViewMode] = useState<'list' | 'map'>('list');
  const [resultTab, setResultTab] = useState<'all' | 'providers' | 'services'>('all');
  const [showFilters, setShowFilters] = useState(false);
  const [showAi, setShowAi] = useState(false);
  const [aiMessage, setAiMessage] = useState('');
  const [aiConsent, setAiConsent] = useState(false);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const seededFromPreferences = useRef(false);
  const explicitRadius = asString(params.radiusKm) !== undefined;
  const explicitMinPrice = asString(params.minPrice) !== undefined;
  const explicitMaxPrice = asString(params.maxPrice) !== undefined;
  const categories = useCategories();
  const services = useServices(categoryId);
  const categoryAttributes = useQuery({
    queryKey: ['category-attributes', categoryId ?? null],
    queryFn: () => discoveryApi.categoryAttributes(categoryId!),
    enabled: Boolean(categoryId),
  });
  const preferences = useQuery({
    queryKey: ['personalization', 'preferences'],
    queryFn: () => parityCustomerApi.preferences(),
  });

  useEffect(() => {
    const next = asString(params.q) || asString(params.city) || '';
    setQuery(next);
    setDebouncedQuery(next);
  }, [params.q, params.city]);
  useEffect(() => { setCategoryId(asString(params.categoryId)); }, [params.categoryId]);
  useEffect(() => { setServiceId(asString(params.serviceId)); }, [params.serviceId]);
  useEffect(() => { setVerifiedOnly(asBool(params.verifiedOnly)); }, [params.verifiedOnly]);
  useEffect(() => { if (asString(params.sort)) setSort(asString(params.sort)!); }, [params.sort]);
  useEffect(() => { if (asString(params.radiusKm)) setRadiusKm(asString(params.radiusKm)!); }, [params.radiusKm]);
  useEffect(() => { setMinRating(asString(params.minRating) ?? ''); }, [params.minRating]);
  useEffect(() => { setMinPrice(asString(params.minPrice) ?? ''); }, [params.minPrice]);
  useEffect(() => { setMaxPrice(asString(params.maxPrice) ?? ''); }, [params.maxPrice]);
  useEffect(() => { setMinExperience(asString(params.minExperience) ?? ''); }, [params.minExperience]);
  useEffect(() => { setAvailableNow(asBool(params.availableNow)); }, [params.availableNow]);
  useEffect(() => { setAttributes(parseAttributes(params.attributes)); }, [params.attributes]);

  useEffect(() => {
    if (seededFromPreferences.current || !preferences.data) return;
    seededFromPreferences.current = true;
    if (!explicitRadius && preferences.data.preferredSearchRadiusKm != null) setRadiusKm(String(preferences.data.preferredSearchRadiusKm));
    if (!explicitMinPrice && preferences.data.preferredPriceMin != null) setMinPrice(String(preferences.data.preferredPriceMin));
    if (!explicitMaxPrice && preferences.data.preferredPriceMax != null) setMaxPrice(String(preferences.data.preferredPriceMax));
  }, [preferences.data, explicitRadius, explicitMinPrice, explicitMaxPrice]);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(query.trim()), 350);
    return () => clearTimeout(timer);
  }, [query]);

  const lat = selectedLocation?.latitude ?? deviceLocation?.latitude;
  const lng = selectedLocation?.longitude ?? deviceLocation?.longitude;
  const locationLabel = selectedLocation?.label ?? (deviceLocation ? t("ui.current-location") : t("ui.set-your-location"));
  const searchParams: ProviderSearchParams = useMemo(
    () => ({
      q: debouncedQuery || undefined,
      categoryId,
      serviceId,
      lat,
      lng,
      radiusKm: clampNumber(asNumber(radiusKm), 1, 200, 15)!,
      minRating: clampNumber(asNumber(minRating), 0, 5),
      minPrice: clampNumber(asNumber(minPrice), 0, Number.MAX_SAFE_INTEGER),
      maxPrice: clampNumber(asNumber(maxPrice), 0, Number.MAX_SAFE_INTEGER),
      minExperience: clampNumber(asNumber(minExperience), 0, Number.MAX_SAFE_INTEGER),
      availableNow: availableNow || undefined,
      verifiedOnly: verifiedOnly || undefined,
      sort,
      attributes: Object.keys(attributes).length ? attributes : undefined,
      limit: 30,
    }),
    [debouncedQuery, categoryId, serviceId, lat, lng, radiusKm, minRating, minPrice, maxPrice, minExperience, availableNow, verifiedOnly, sort, attributes],
  );
  const results = useProviderSearch(searchParams);

  const serviceSearchEnabled = Boolean(debouncedQuery.trim() || categoryId);
  const serviceSearchParams = useMemo(
    () => ({ q: debouncedQuery.trim() || undefined, categoryId, limit: resultTab === 'services' ? 50 : 8 }),
    [debouncedQuery, categoryId, resultTab],
  );
  const serviceResults = useServiceSearch(serviceSearchParams);

  useEffect(() => {
    if (!serviceSearchEnabled && resultTab !== 'all') setResultTab('all');
  }, [serviceSearchEnabled, resultTab]);

  const routeParams = (patch: Record<string, string | undefined> = {}) => {
    const next = {
      q: debouncedQuery || undefined,
      categoryId,
      serviceId,
      verifiedOnly: verifiedOnly ? 'true' : undefined,
      sort: sort !== 'recommended' ? sort : undefined,
      radiusKm: radiusKm !== '15' ? radiusKm : undefined,
      minRating: minRating || undefined,
      minPrice: minPrice || undefined,
      maxPrice: maxPrice || undefined,
      minExperience: minExperience || undefined,
      availableNow: availableNow ? 'true' : undefined,
      attributes: stringifyAttributes(attributes),
      ...patch,
    };
    return Object.fromEntries(Object.entries(next).filter(([, v]) => v)) as Record<string, string>;
  };
  const syncParams = (patch: Record<string, string | undefined>) => router.setParams(routeParams(patch));
  const aiSearch = useMutation({
    mutationFn: (message: string) =>
      parityCustomerApi.parseSearch({
        message,
        lat,
        lng,
        radiusKm: clampNumber(asNumber(radiusKm), 1, 200, 15)!,
        consentToProcess: aiConsent,
      }),
    onSuccess: async (parsed, message) => {
      const nextQ = parsed.filters.q ?? (hasParsedCriteria(parsed) ? '' : message);
      const nextCategory = parsed.filters.categoryId ?? categoryId;
      const nextService = parsed.filters.serviceId ?? serviceId;
      const nextRadius = clampNumberString(
        parsed.filters.radiusKm !== undefined ? String(parsed.filters.radiusKm) : radiusKm,
        1,
        200,
        15,
      );
      const nextSort = parsed.filters.sort && SORTS.some((option) => option.value === parsed.filters.sort) ? parsed.filters.sort : sort;
      const nextMinRating = clampNumberString(
        parsed.filters.minRating !== undefined ? String(parsed.filters.minRating) : minRating,
        0,
        5,
      );
      const nextMinPrice = clampNumberString(
        parsed.filters.minPrice !== undefined ? String(parsed.filters.minPrice) : minPrice,
        0,
        Number.MAX_SAFE_INTEGER,
      );
      const nextMaxPrice = clampNumberString(
        parsed.filters.maxPrice !== undefined ? String(parsed.filters.maxPrice) : maxPrice,
        0,
        Number.MAX_SAFE_INTEGER,
      );
      const nextMinExperience = clampNumberString(
        parsed.filters.minExperience !== undefined ? String(parsed.filters.minExperience) : minExperience,
        0,
        Number.MAX_SAFE_INTEGER,
      );
      const nextAvailableNow = parsed.filters.availableNow ?? availableNow;
      const nextVerifiedOnly = parsed.filters.verifiedOnly ?? verifiedOnly;
      const nextAttributes = parsed.attributes ?? attributes;
      setQuery(nextQ);
      setDebouncedQuery(nextQ);
      setCategoryId(nextCategory);
      setServiceId(nextService);
      setRadiusKm(nextRadius);
      setSort(nextSort);
      setMinRating(nextMinRating);
      setMinPrice(nextMinPrice);
      setMaxPrice(nextMaxPrice);
      setMinExperience(nextMinExperience);
      setAvailableNow(nextAvailableNow);
      setVerifiedOnly(nextVerifiedOnly);
      setAttributes(nextAttributes);
      setShowAi(false);
      setAiMessage('');
      setNotice(parsed.reply);
      router.setParams(Object.fromEntries(Object.entries({
        q: nextQ || undefined,
        categoryId: nextCategory,
        serviceId: nextService,
        verifiedOnly: nextVerifiedOnly ? 'true' : undefined,
        sort: nextSort !== 'recommended' ? nextSort : undefined,
        radiusKm: nextRadius !== '15' ? nextRadius : undefined,
        minRating: nextMinRating || undefined,
        minPrice: nextMinPrice || undefined,
        maxPrice: nextMaxPrice || undefined,
        minExperience: nextMinExperience || undefined,
        availableNow: nextAvailableNow ? 'true' : undefined,
        attributes: stringifyAttributes(nextAttributes),
      }).filter(([, v]) => v)) as Record<string, string>);
      void parityCustomerApi.recordInteraction({ type: 'SEARCH', entityType: 'SERVICE', metadata: { source: 'ai', message: parsed.reply } }).catch(() => undefined);
    },
    onError: (error) => setNotice(toApiError(error).message),
  });

  const submitAiSearch = () => {
    const message = aiMessage.trim();
    if (!message) return;
    if (!aiConsent) {
      setNotice(t('explore.aiConsent'));
      return;
    }
    aiSearch.mutate(message);
  };

  const toggleCompare = (id: string) => {
    setCompareIds((current) => {
      if (current.includes(id)) return current.filter((item) => item !== id);
      if (current.length >= 3) { setNotice(t('explore.compareLimit')); return current; }
      return [...current, id];
    });
  };

  const applyLocation = async () => {
    const next = await refreshLocation();
    if (next) await useAppStore.getState().setSelectedLocation(next);
  };

  const attributeChips = Object.entries(attributes).map(([slug, value]) => ({ key: `attribute:${slug}`, label: `${slug}: ${value}` }));
  const activeSortLabel = SORTS.find((option) => option.value === sort)
    ? t(SORTS.find((option) => option.value === sort)!.labelKey)
    : t('ui.recommended');
  const serviceTotal = serviceResults.data?.total ?? 0;
  const openService = (service: { id: string }) =>
    router.push({ pathname: '/service/[id]', params: { id: service.id } });
  const activeFilterCount = [
    categoryId, serviceId, verifiedOnly ? '1' : undefined, radiusKm !== '15' ? '1' : undefined,
    minRating || undefined, minPrice || undefined, maxPrice || undefined, minExperience || undefined,
    availableNow ? '1' : undefined, sort !== 'recommended' ? '1' : undefined, ...Object.keys(attributes),
  ].filter(Boolean).length;
  const activeChips = [
    sort !== 'recommended' ? { key: 'sort', label: activeSortLabel } : null,
    categoryId ? { key: 'categoryId', label: categories.data?.find((c) => c.id === categoryId)?.name ?? 'Category' } : null,
    serviceId ? { key: 'serviceId', label: services.data?.find((s) => s.id === serviceId)?.name ?? 'Service' } : null,
    verifiedOnly ? { key: 'verifiedOnly', label: t('explore.verifiedOnly') } : null,
    radiusKm !== '15' ? { key: 'radiusKm', label: `${radiusKm} km` } : null,
    minRating ? { key: 'minRating', label: t('explore.minRating', { rating: minRating }) } : null,
    minPrice ? { key: 'minPrice', label: t('explore.fromPrice', { price: minPrice }) } : null,
    maxPrice ? { key: 'maxPrice', label: t('explore.upToPrice', { price: maxPrice }) } : null,
    minExperience ? { key: 'minExperience', label: t('explore.years', { years: minExperience }) } : null,
    availableNow ? { key: 'availableNow', label: t('explore.sort.availableNow') } : null,
    ...attributeChips,
  ].filter((c): c is { key: string; label: string } => Boolean(c));

  const selectedCategory = categories.data?.find((category) => category.id === categoryId);
  const activeMarketplaceSlug = selectedCategory
    ? MARKETPLACE_CATEGORIES.find(
        (category) =>
          category.slug === selectedCategory.slug ||
          category.name.toLowerCase() === selectedCategory.name.toLowerCase(),
      )?.slug
    : MARKETPLACE_CATEGORIES.find(
        (category) => category.query.toLowerCase() === debouncedQuery.trim().toLowerCase(),
      )?.slug;

  const selectMarketplaceCategory = (category: MarketplaceCategory) => {
    const matched = categories.data?.find(
      (item) =>
        item.slug === category.slug ||
        item.name.toLowerCase() === category.name.toLowerCase(),
    );
    setServiceId(undefined);
    if (matched) {
      const nextCategoryId = categoryId === matched.id ? undefined : matched.id;
      setCategoryId(nextCategoryId);
      setQuery('');
      setDebouncedQuery('');
      router.setParams({ q: '', categoryId: nextCategoryId ?? '', serviceId: '' });
      return;
    }
    const nextQuery =
      debouncedQuery.trim().toLowerCase() === category.query.toLowerCase() ? '' : category.query;
    setCategoryId(undefined);
    setQuery(nextQuery);
    setDebouncedQuery(nextQuery);
    router.setParams({ q: nextQuery, categoryId: '', serviceId: '' });
  };

  const clearAll = () => {
    setQuery(''); setDebouncedQuery(''); setCategoryId(undefined); setServiceId(undefined);
    setVerifiedOnly(false); setRadiusKm('15'); setSort('recommended');
    setMinRating(''); setMinPrice(''); setMaxPrice(''); setMinExperience('');
    setAvailableNow(false); setAttributes({});
    router.setParams({
      q: '', city: '', categoryId: '', serviceId: '', verifiedOnly: '', sort: '', radiusKm: '',
      minRating: '', minPrice: '', maxPrice: '', minExperience: '', availableNow: '', attributes: '',
    });
  };
  const clearFilter = (key: string) => {
    if (key === 'sort') { setSort('recommended'); router.setParams({ sort: '' }); }
    if (key === 'categoryId') { setCategoryId(undefined); setServiceId(undefined); router.setParams({ categoryId: '', serviceId: '' }); }
    if (key === 'serviceId') { setServiceId(undefined); router.setParams({ serviceId: '' }); }
    if (key === 'verifiedOnly') { setVerifiedOnly(false); router.setParams({ verifiedOnly: '' }); }
    if (key === 'radiusKm') { setRadiusKm('15'); router.setParams({ radiusKm: '' }); }
    if (key === 'minRating') { setMinRating(''); router.setParams({ minRating: '' }); }
    if (key === 'minPrice') { setMinPrice(''); router.setParams({ minPrice: '' }); }
    if (key === 'maxPrice') { setMaxPrice(''); router.setParams({ maxPrice: '' }); }
    if (key === 'minExperience') { setMinExperience(''); router.setParams({ minExperience: '' }); }
    if (key === 'availableNow') { setAvailableNow(false); router.setParams({ availableNow: '' }); }
    if (key.startsWith('attribute:')) {
      const slug = key.slice('attribute:'.length);
      const next = { ...attributes };
      delete next[slug];
      setAttributes(next);
      router.setParams({ attributes: stringifyAttributes(next) ?? '' });
    }
  };

  const saveSearch = () => {
    router.push({
      pathname: '/saved-searches',
      params: Object.fromEntries(Object.entries({
        q: debouncedQuery || undefined,
        categoryId,
        serviceId,
        verifiedOnly: verifiedOnly ? 'true' : undefined,
        sort: sort !== 'recommended' ? sort : undefined,
        radiusKm: radiusKm !== '15' ? radiusKm : undefined,
        maxPrice: maxPrice || undefined,
      }).filter(([, v]) => v)) as Record<string, string>,
    });
  };

  const filterableAttributes = asCategoryAttributes(categoryAttributes.data);

  return (
    <Screen
      scroll
      padded={false}
      contentStyle={styles.root}
      refreshControl={
        <RefreshControl
          refreshing={results.isFetching && !results.isLoading}
          onRefresh={() => void results.refetch()}
          tintColor={colors.primary}
        />
      }
    >
      <View style={[styles.hero, { backgroundColor: colors.primaryDark }, elevation.subtle]}>
        <Image source={{ uri: MARKETPLACE_HERO_IMAGE }} style={StyleSheet.absoluteFill} resizeMode="cover" />
        <View style={styles.heroOverlay} />
        <View style={styles.heroGlow} />
        <View style={styles.heroContent}>
          <View style={styles.brandRow}>
            <View style={styles.brandDot} />
            <Text style={[typography.eyebrow, { color: colors.white }]}>{t("welcome.brand")}</Text>
          </View>
          <View style={styles.heroCopy}>
            <Text style={[typography.h1, { color: colors.white }]}>{t("ui.find-trusted-local-help")}</Text>
            <Text style={[typography.small, styles.heroSubtitle]}>
              {t("ui.search-services-and-compare-professionals")}
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("ui.change-search-location")}
            onPress={() => router.push('/location')}
            style={({ pressed }) => [styles.location, pressed && styles.pressed]}
          >
            <View style={styles.locationIcon}>
              <MapPin size={16} color={colors.primaryDark} />
            </View>
            <View style={styles.locationText}>
              <Text style={[typography.caption, { color: colors.textMuted }]}>{t("ui.searching-near")}</Text>
              <Text style={[typography.small, { color: colors.text, fontWeight: '600' }]} numberOfLines={1}>
                {locationLabel}
              </Text>
            </View>
            <ChevronRight size={16} color={colors.textMuted} />
          </Pressable>
          <View style={styles.searchRow}>
            <View style={styles.searchField}>
              <SearchBar
                value={query}
                onChangeText={setQuery}
                placeholder={t("ui.search-providers-or-services")}
                onSubmitEditing={() => syncParams({ q: query.trim() || undefined })}
                onClear={() => { setQuery(''); setDebouncedQuery(''); router.setParams({ q: '' }); }}
              />
            </View>
            <IconButton
              icon={<SlidersHorizontal size={20} />}
              label={t("ui.search-filters-and-tools")}
              variant="surface"
              size={52}
              onPress={() => setShowFilters(true)}
              badgeCount={activeFilterCount || undefined}
            />
          </View>
        </View>
      </View>

      <View style={styles.categorySection}>
        <View style={styles.sectionHeadingRow}>
          <View style={styles.sectionHeadingCopy}>
            <Text style={[typography.h2, { color: colors.text }]}>{t("ui.browse-categories")}</Text>
            <Text style={[typography.caption, { color: colors.textMuted }]}>
              {t("ui.start-with-a-category-or")}
            </Text>
          </View>
          {activeMarketplaceSlug ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("ui.clear-category")}
              onPress={clearAll}
              hitSlop={8}
            >
              <Text style={[typography.small, { color: colors.primaryDark, fontWeight: '700' }]}>{t("ui.clear")}</Text>
            </Pressable>
          ) : null}
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categoryRail}>
          {MARKETPLACE_CATEGORIES.map((category) => (
            <MarketplaceCategoryCard
              key={category.slug}
              category={category}
              selected={activeMarketplaceSlug === category.slug}
              onPress={() => selectMarketplaceCategory(category)}
            />
          ))}
        </ScrollView>
      </View>

      <View style={styles.resultsWrap}>
        <View style={[styles.resultsToolbar, { backgroundColor: colors.surface, borderColor: colors.border }, elevation.subtle]}>
          <View style={styles.resultCopy}>
            <Text style={[typography.h3, { color: colors.text }]}>
              {resultTab === 'services'
                ? `${serviceTotal} service${serviceTotal === 1 ? '' : 's'} found`
                : results.data
                  ? serviceSearchEnabled
                    ? `${results.data.total} professional${results.data.total === 1 ? '' : 's'} · ${serviceTotal} service${serviceTotal === 1 ? '' : 's'}`
                    : `${results.data.total} professional${results.data.total === 1 ? '' : 's'} found`
                  : t("ui.searching")}
            </Text>
            <Text style={[typography.caption, { color: colors.textMuted }]} numberOfLines={2}>
              {activeSortLabel} {t("ui.within")} {radiusKm} {t("ui.km")} {locationLabel}
            </Text>
          </View>
          <View style={[styles.viewToggle, { backgroundColor: colors.surfaceAlt, borderColor: colors.border }]}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("ui.show-list-view")}
              accessibilityState={{ selected: viewMode === 'list' }}
              onPress={() => setViewMode('list')}
              style={[styles.viewToggleItem, viewMode === 'list' && { backgroundColor: colors.surface }]}
            >
              <LayoutList size={17} color={viewMode === 'list' ? colors.primaryDark : colors.textMuted} />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("ui.show-map-view")}
              accessibilityState={{ selected: viewMode === 'map' }}
              onPress={() => setViewMode('map')}
              style={[styles.viewToggleItem, viewMode === 'map' && { backgroundColor: colors.surface }]}
            >
              <MapIcon size={17} color={viewMode === 'map' ? colors.primaryDark : colors.textMuted} />
            </Pressable>
          </View>
        </View>
      </View>

      {serviceSearchEnabled ? (
        <View style={styles.tabsWrap}>
          <SegmentedControl
            options={[
              { label: t("messaging.all"), value: 'all' },
              { label: t("ui.professionals"), value: 'providers' },
              { label: t("provider.services.title"), value: 'services' },
            ]}
            value={resultTab}
            onChange={(value) => setResultTab(value as 'all' | 'providers' | 'services')}
          />
        </View>
      ) : null}

      {activeChips.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.activeFilters}>
          {activeChips.map((chip) => (
            <Chip key={chip.key} label={`${chip.label} ×`} selected onPress={() => clearFilter(chip.key)} tone="neutral" />
          ))}
        </ScrollView>
      ) : null}
      {notice ? <Text style={[styles.notice, typography.caption, { color: colors.primaryDark }]}>{notice}</Text> : null}

      {resultTab === 'services' ? (
        <View style={styles.list}>
          {serviceResults.isError ? (
            <ErrorState
              message={t("ui.services-could-not-be-loaded")}
              onRetry={() => void serviceResults.refetch()}
            />
          ) : serviceResults.isLoading ? (
            <ListSkeleton rows={4} />
          ) : serviceResults.data?.items.length ? (
            serviceResults.data.items.map((service) => (
              <ServiceCard key={service.id} service={service} onPress={() => openService(service)} />
            ))
          ) : (
            <EmptyState
              title={t("ui.no-services-found")}
              message={t("ui.try-a-different-wording-or")}
              actionLabel={t("ui.clear-search")}
              onAction={clearAll}
            />
          )}
        </View>
      ) : (
        <View style={styles.list}>
          {resultTab === 'all' && viewMode === 'list' && serviceTotal > 0 ? (
            <View style={styles.servicesSection}>
              <SectionHeader
                title={t("provider.services.title")}
                subtitle={t("ui.open-a-service-to-compare")}
                action={<Chip label={t("common.seeAll")} tone="neutral" onPress={() => setResultTab('services')} />}
              />
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.serviceRow}>
                {(serviceResults.data?.items ?? []).slice(0, 8).map((service) => (
                  <ServiceCard
                    key={service.id}
                    service={service}
                    variant="compact"
                    onPress={() => openService(service)}
                  />
                ))}
              </ScrollView>
            </View>
          ) : null}

          {viewMode === 'map' ? (
            results.isError ? (
              <ErrorState
                message={t("ui.search-failed-check-your-connection")}
                onRetry={() => void results.refetch()}
              />
            ) : (
              <MapView
                style={styles.map}
                initialRegion={{ latitude: lat ?? -1.9441, longitude: lng ?? 30.0619, latitudeDelta: 0.18, longitudeDelta: 0.18 }}
              >
                {results.data?.items
                  .filter((provider) => provider.latitude !== null && provider.longitude !== null)
                  .map((provider) => (
                    <Marker
                      key={provider.id}
                      coordinate={{ latitude: provider.latitude!, longitude: provider.longitude! }}
                      title={provider.businessName}
                      description={provider.rating ? `${provider.rating.toFixed(1)} ★` : undefined}
                      onCalloutPress={() => router.push({ pathname: '/provider/[id]', params: { id: provider.id } })}
                    />
                  ))}
              </MapView>
            )
          ) : results.isError ? (
            <ErrorState
              message={t("ui.search-failed-check-your-connection")}
              onRetry={() => void results.refetch()}
            />
          ) : results.isLoading ? (
            <ListSkeleton rows={4} />
          ) : results.data?.items.length ? (
            results.data.items.map((provider) => {
              const selected = compareIds.includes(provider.id);
              return (
                <View key={provider.id} style={styles.resultItem}>
                  <ProviderCard
                    provider={provider}
                    onPress={() => router.push({ pathname: '/provider/[id]', params: { id: provider.id } })}
                  />
                  <Pressable
                    accessibilityRole="checkbox"
                    accessibilityLabel={`${t('ui.add-to-compare')}: ${provider.businessName}`}
                    accessibilityState={{ checked: selected }}
                    onPress={() => toggleCompare(provider.id)}
                    style={[styles.compareToggle, {
                      backgroundColor: selected ? colors.primarySoft : colors.surfaceAlt,
                      borderColor: selected ? colors.primary : colors.border,
                    }]}
                  >
                    {selected ? <Check size={14} color={colors.primaryDark} /> : <Scale size={14} color={colors.textMuted} />}
                    <Text style={[typography.caption, { color: selected ? colors.primaryDark : colors.textMuted, fontWeight: '600' }]}>
                      {selected ? t("ui.added-to-compare") : t("ui.add-to-compare")}
                    </Text>
                  </Pressable>
                </View>
              );
            })
          ) : (
            <EmptyState
              title={serviceTotal ? t("ui.no-professionals-match-yet") : t("ui.no-professionals-found")}
              message={
                serviceTotal
                  ? t("ui.the-services-above-are-available-open-one-to")
                  : t("ui.try-a-broader-search-a-larger-radius-or-clea")
              }
              actionLabel={t("ui.clear-filters")}
              onAction={clearAll}
            />
          )}
        </View>
      )}

      {compareIds.length ? (
        <View style={[styles.compareBar, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={[typography.eyebrow, { color: colors.primary }]}>{t('explore.filter.compare')}</Text>
            <Text style={[typography.caption, { color: colors.text }]}>
              {compareIds.length} {t("ui.provider")}{compareIds.length === 1 ? '' : 's'} {t("ui.selected")}
            </Text>
          </View>
          <Button
            label={t("ui.compare-now")}
            icon={<Check size={16} color={colors.white} />}
            disabled={compareIds.length < 2}
            onPress={() => router.push({ pathname: '/compare', params: { ids: compareIds.join(',') } })}
          />
        </View>
      ) : null}

      <BottomSheet
        visible={showFilters}
        title={t("ui.filters-tools")}
        onClose={() => setShowFilters(false)}
        footer={
          <Button
            label={t("ui.show-results")}
            onPress={() => { syncParams({}); setShowFilters(false); }}
            fullWidth
          />
        }
      >
        <View style={styles.sheetContent}>
          <Text style={[typography.caption, { color: colors.textMuted }]}>
            {t("ui.narrow-your-results-then-use")}
          </Text>
          <View style={styles.filterSection}>
            <Text style={[typography.eyebrow, { color: colors.primary }]}>{t('explore.filter.location')}</Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => { setShowFilters(false); router.push('/location'); }}
              style={[styles.locationRow, { backgroundColor: colors.surfaceAlt, borderColor: colors.border }]}
            >
              <MapPin size={16} color={colors.primary} />
              <Text style={[typography.body, { color: colors.text, flex: 1 }]} numberOfLines={1}>{locationLabel}</Text>
              <Text style={[typography.caption, { color: colors.primaryDark, fontWeight: '600' }]}>{t("ui.change")}</Text>
            </Pressable>
            {!selectedLocation ? (
              <Button
                label={t("ui.use-my-location")}
                icon={<Navigation size={16} color={colors.primaryDark} />}
                variant="ghost"
                size="sm"
                onPress={() => void applyLocation()}
              />
            ) : null}
          </View>
          <View style={styles.filterSection}>
            <Text style={[typography.eyebrow, { color: colors.primary }]}>{t('explore.filter.sort')}</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.sheetChips}>
              {SORTS.map((option) => (
                <Chip
                  key={option.value}
                  label={t(option.labelKey)}
                  selected={sort === option.value}
                  onPress={() => setSort(option.value)}
                />
              ))}
            </ScrollView>
          </View>
          <View style={styles.filterSection}>
            <Text style={[typography.eyebrow, { color: colors.primary }]}>{t('explore.filter.view')}</Text>
            <SegmentedControl
              options={[{ label: t("ui.list"), value: 'list' }, { label: t("ui.map"), value: 'map' }]}
              value={viewMode}
              onChange={setViewMode}
            />
          </View>
          <View style={styles.filterSection}>
            <Text style={[typography.eyebrow, { color: colors.primary }]}>{t("ui.quick-tools")}</Text>
            <View style={styles.toolGrid}>
              <Button
                label={t("ui.ask-ai")}
                icon={<Sparkles size={16} color={colors.primaryDark} />}
                variant="secondary"
                size="sm"
                style={styles.toolButton}
                onPress={() => { setShowFilters(false); setShowAi(true); }}
              />
              <Button
                label={t("ui.save-search")}
                icon={<Bookmark size={16} color={colors.primaryDark} />}
                variant="secondary"
                size="sm"
                style={styles.toolButton}
                onPress={() => { setShowFilters(false); saveSearch(); }}
              />
              <Button
                label={t("ui.compare")}
                icon={<Scale size={16} color={colors.primaryDark} />}
                variant="secondary"
                size="sm"
                style={styles.toolButton}
                disabled={compareIds.length < 2}
                onPress={() => { setShowFilters(false); router.push({ pathname: '/compare', params: { ids: compareIds.join(',') } }); }}
              />
            </View>
          </View>
          <View style={styles.filterSection}>
            <Text style={[typography.eyebrow, { color: colors.primary }]}>{t('explore.filter.category')}</Text>
            <SearchableChips
              options={(categories.data ?? []).map((category) => ({ id: category.id, label: category.name }))}
              selectedIds={categoryId ? [categoryId] : []}
              onSelect={(id) => { setCategoryId(categoryId === id ? undefined : id); setServiceId(undefined); }}
              onClear={() => { setCategoryId(undefined); setServiceId(undefined); }}
              clearLabel={t("ui.any")}
              placeholder={t("requests.simple.searchCategories")}
              emptyLabel={t("requests.simple.noCategories")}
            />
          </View>
          {categoryId && services.data?.length ? (
            <View style={styles.filterSection}>
              <Text style={[typography.eyebrow, { color: colors.primary }]}>{t('explore.filter.service')}</Text>
              <SearchableChips
                options={services.data.map((service) => ({ id: service.id, label: service.name }))}
                selectedIds={serviceId ? [serviceId] : []}
                onSelect={(id) => setServiceId(serviceId === id ? undefined : id)}
                onClear={() => setServiceId(undefined)}
                clearLabel={t("ui.any")}
                placeholder={t("provider.services.searchPlaceholder")}
                emptyLabel={t("provider.services.emptySearch")}
              />
            </View>
          ) : null}
          <View style={styles.filterSection}>
            <Text style={[typography.eyebrow, { color: colors.primary }]}>{t("ui.search-range")}</Text>
            <View style={styles.filterGrid}>
              <View style={styles.filterField}><Input label={t("ui.radius-km")} value={radiusKm} onChangeText={setRadiusKm} keyboardType="numeric" placeholder="15" /></View>
              <View style={styles.filterField}><Input label={t("ui.min-rating")} value={minRating} onChangeText={setMinRating} keyboardType="numeric" placeholder="4" /></View>
              <View style={styles.filterField}><Input label={t("ui.min-price")} value={minPrice} onChangeText={setMinPrice} keyboardType="numeric" placeholder="0" /></View>
              <View style={styles.filterField}><Input label={t("ui.max-price")} value={maxPrice} onChangeText={setMaxPrice} keyboardType="numeric" placeholder={t("ui.any")} /></View>
              <View style={styles.filterField}><Input label={t("ui.min-years-exp")} value={minExperience} onChangeText={setMinExperience} keyboardType="numeric" placeholder="0" /></View>
            </View>
          </View>
          <View style={styles.filterSection}>
            <Text style={[typography.eyebrow, { color: colors.primary }]}>{t('explore.filter.availability')}</Text>
            <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: verifiedOnly }} onPress={() => setVerifiedOnly((v) => !v)} style={styles.checkRow}>
              <Text style={[typography.body, { color: colors.text, flex: 1 }]}>{t("ui.verified-providers-only")}</Text>
              <View style={[styles.checkbox, { backgroundColor: verifiedOnly ? colors.primary : colors.surfaceAlt, borderColor: colors.border }]} />
            </Pressable>
            <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: availableNow }} onPress={() => setAvailableNow((v) => !v)} style={styles.checkRow}>
              <Text style={[typography.body, { color: colors.text, flex: 1 }]}>{t("ui.available-now")}</Text>
              <View style={[styles.checkbox, { backgroundColor: availableNow ? colors.primary : colors.surfaceAlt, borderColor: colors.border }]} />
            </Pressable>
          </View>
          {categoryId && filterableAttributes.length ? (
            <View style={styles.filterSection}>
              <Text style={[typography.eyebrow, { color: colors.primary }]}>{t('explore.filter.attributes')}</Text>
              {filterableAttributes.map((attribute) => (
                <AttributeFilterInput
                  key={attribute.id}
                  attribute={attribute}
                  value={attributes[attribute.slug]}
                  onChange={(value) => {
                    const next = { ...attributes };
                    if (value === undefined) delete next[attribute.slug];
                    else next[attribute.slug] = value;
                    setAttributes(next);
                  }}
                />
              ))}
            </View>
          ) : null}
          <Button label={t("ui.clear-filters")} variant="ghost" onPress={clearAll} />
        </View>
      </BottomSheet>

      <BottomSheet visible={showAi} title={t("ui.ai-search")} onClose={() => setShowAi(false)}>
        <View style={styles.sheetContent}>
          <View style={[styles.aiIntro, { backgroundColor: colors.primarySoft }]}>
            <Sparkles size={18} color={colors.primaryDark} />
            <Text style={[typography.caption, { color: colors.primaryDark, flex: 1 }]}>
              {t("ui.describe-what-you-need-in")}
            </Text>
          </View>
          <Input
            label={t("ui.your-search")}
            value={aiMessage}
            onChangeText={setAiMessage}
            multiline
            numberOfLines={3}
            placeholder={t("ui.i-need-a-plumber-in")}
          />
          <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{ checked: aiConsent }}
            onPress={() => setAiConsent((current) => !current)}
            style={styles.checkRow}
          >
            <Text style={[typography.body, { color: colors.text, flex: 1 }]}>
              {t("ui.i-consent-to-ai-processing")}
            </Text>
            <View style={[styles.checkbox, { backgroundColor: aiConsent ? colors.primary : colors.surfaceAlt, borderColor: colors.border }]} />
          </Pressable>
          <Button
            label={t("ui.find-providers")}
            onPress={submitAiSearch}
            loading={aiSearch.isPending}
            disabled={!aiMessage.trim()}
            fullWidth
          />
        </View>
      </BottomSheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, gap: spacing.lg, paddingBottom: spacing.sm },
  hero: {
    padding: spacing.xl,
    paddingTop: spacing.lg,
    gap: spacing.lg,
    overflow: 'hidden',
    borderBottomLeftRadius: radius.xl,
    borderBottomRightRadius: radius.xl,
  },
  heroOverlay: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(4, 38, 29, 0.8)' },
  heroGlow: {
    position: 'absolute',
    width: 220,
    height: 220,
    borderRadius: 110,
    backgroundColor: 'rgba(216, 166, 78, 0.2)',
    top: -110,
    right: -60,
  },
  heroContent: { gap: spacing.lg },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  brandDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#B8893B' },
  heroCopy: { gap: spacing.xs },
  heroSubtitle: { color: 'rgba(255,255,255,0.82)', maxWidth: 320 },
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
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  searchField: { flex: 1 },
  categorySection: { gap: spacing.md },
  sectionHeadingRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  sectionHeadingCopy: { flex: 1, gap: 2 },
  categoryRail: { gap: spacing.md, paddingHorizontal: spacing.lg, paddingBottom: spacing.xs },
  resultsWrap: { paddingHorizontal: spacing.lg },
  resultsToolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: spacing.md,
  },
  resultCopy: { flex: 1, gap: 2 },
  viewToggle: { flexDirection: 'row', padding: 3, borderRadius: radius.pill, borderWidth: 1, gap: 2 },
  viewToggleItem: { width: 38, height: 34, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.86 },
  activeFilters: { gap: spacing.sm, paddingHorizontal: spacing.lg, paddingBottom: spacing.xs, flexGrow: 0 },
  tabsWrap: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xs },
  servicesSection: { gap: spacing.sm, paddingBottom: spacing.sm },
  serviceRow: { gap: spacing.md, paddingRight: spacing.md, flexGrow: 0 },
  notice: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xs },
  errorWrap: { paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  list: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xl, gap: spacing.md },
  resultItem: { gap: spacing.xs },
  compareToggle: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    borderWidth: 1,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  map: { height: 420, marginHorizontal: spacing.lg, marginBottom: spacing.lg, borderRadius: radius.lg },
  compareBar: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, borderTopWidth: 1, paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  sheetContent: { gap: spacing.lg },
  sheetChips: { gap: spacing.sm, paddingRight: spacing.md },
  filterSection: { gap: spacing.sm },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  toolGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  toolButton: { flex: 1, minWidth: 100 },
  checkRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm },
  checkbox: { width: 22, height: 22, borderRadius: radius.sm, borderWidth: 1 },
  filterGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  filterField: { width: '47%' },
  attributeRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  attributeBlock: { gap: spacing.sm },
  attributeChips: { gap: spacing.sm, flexGrow: 0 },
  aiIntro: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm, padding: spacing.md, borderRadius: radius.md },
});
