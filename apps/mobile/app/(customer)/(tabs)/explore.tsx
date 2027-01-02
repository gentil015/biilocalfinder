import { useI18n, type TranslationKey } from '@/src/i18n';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  Bookmark,
  Check,
  ChevronRight,
  LayoutList,
  Map as MapIcon,
  MapPin,
  Scale,
  SlidersHorizontal,
  Sparkles,
} from '@/src/components/icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '@/src/components/ui/Typography';
import { ENOUGH_PROVIDERS, GoogleBusinesses } from '@/src/components/domain/GoogleBusinesses';
import { ProviderMap } from '@/src/components/domain/ProviderMap';
import { SearchedTrades } from '@/src/components/domain/SearchedTrades';
import { ProviderCard } from '@/src/components/domain/ProviderCard';
import { ServiceCard } from '@/src/components/domain/ServiceCard';
import { BottomSheet } from '@/src/components/ui/BottomSheet';
import { Button } from '@/src/components/ui/Button';
import { SectionHeader } from '@/src/components/ui/Card';
import { Chip } from '@/src/components/ui/Chip';
import { Fold } from '@/src/components/ui/Fold';
import { IconButton } from '@/src/components/ui/IconButton';
import { Input } from '@/src/components/ui/Input';
import { ListSkeleton } from '@/src/components/ui/Skeleton';
import { Screen } from '@/src/components/ui/Screen';
import { SearchableChips } from '@/src/components/ui/SearchableChips';
import { SearchBar } from '@/src/components/ui/SearchBar';
import { EmptyState, ErrorState } from '@/src/components/ui/States';
import { useCategories, useProviderSearch, useServiceSearch, useServices, useSignedIn } from '@/src/hooks/queries';
import { useCurrentLocation } from '@/src/hooks/useLocation';
import { useAppStore } from '@/src/stores/app.store';
import { useTheme } from '@/src/theme/ThemeProvider';
import { hit, radius, spacing, typography } from '@/src/theme/metrics';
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
  const { t, workName } = useI18n();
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
  const { t, workName } = useI18n();
  const params = useLocalSearchParams<ExploreParams>();
  const router = useRouter();
  const { colors } = useTheme();
  const selectedLocation = useAppStore((state) => state.selectedLocation);
  const { location: deviceLocation } = useCurrentLocation();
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
  const [comparing, setComparing] = useState(false);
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
    enabled: useSignedIn(),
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
  // A strict filter makes our own list short: that is no reason to show strangers.
  const strict = Boolean(verifiedOnly || availableNow || minRating || minPrice || maxPrice || minExperience || Object.keys(attributes).length);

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
    radiusKm !== '15' ? { key: 'radiusKm', label: `${radiusKm} km` } : null,
    minRating ? { key: 'minRating', label: t('explore.minRating', { rating: minRating }) } : null,
    minPrice ? { key: 'minPrice', label: t('explore.fromPrice', { price: minPrice }) } : null,
    maxPrice ? { key: 'maxPrice', label: t('explore.upToPrice', { price: maxPrice }) } : null,
    minExperience ? { key: 'minExperience', label: t('explore.years', { years: minExperience }) } : null,
    ...attributeChips,
  ].filter((c): c is { key: string; label: string } => Boolean(c));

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
    if (key === 'radiusKm') { setRadiusKm('15'); router.setParams({ radiusKm: '' }); }
    if (key === 'minRating') { setMinRating(''); router.setParams({ minRating: '' }); }
    if (key === 'minPrice') { setMinPrice(''); router.setParams({ minPrice: '' }); }
    if (key === 'maxPrice') { setMaxPrice(''); router.setParams({ maxPrice: '' }); }
    if (key === 'minExperience') { setMinExperience(''); router.setParams({ minExperience: '' }); }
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
      <View style={styles.top}>
        <View style={styles.searchRow}>
          <View style={styles.searchField}>
            <SearchBar
              value={query}
              onChangeText={setQuery}
              placeholder={t('core.searchPlaceholder')}
              onSubmitEditing={() => syncParams({ q: query.trim() || undefined })}
              onClear={() => { setQuery(''); setDebouncedQuery(''); router.setParams({ q: '' }); }}
            />
          </View>
          <IconButton
            icon={<SlidersHorizontal size={20} />}
            label={t('core.filters')}
            variant="primary"
            size={56}
            onPress={() => setShowFilters(true)}
            badgeCount={activeFilterCount || undefined}
          />
        </View>
        <Pressable accessibilityRole="button" onPress={() => router.push('/location')} style={styles.area}>
          <MapPin size={18} color={colors.primaryDark} />
          <Text style={[typography.small, { color: colors.text, flex: 1 }]} numberOfLines={1}>
            {selectedLocation || deviceLocation ? `${t('core.searchNear')}: ${locationLabel}` : t('core.setArea')}
          </Text>
          <ChevronRight size={16} color={colors.textMuted} />
        </Pressable>
        <View style={styles.searchRow}>
          <Text accessibilityRole="header" style={[typography.h1, { color: colors.text, flex: 1 }]}>
            {resultTab === 'services' ? t('core.services') : t('core.found')}
            {resultTab === 'services' ? ` (${serviceTotal})` : results.data ? ` (${results.data.total})` : ''}
          </Text>
          {resultTab === 'services' ? (
            <Button label={t('core.back')} variant="ghost" size="sm" onPress={() => setResultTab('all')} />
          ) : (
            <Button
              label={viewMode === 'map' ? t("ui.list") : t("ui.map")}
              icon={viewMode === 'map' ? <LayoutList size={16} color={colors.primaryDark} /> : <MapIcon size={16} color={colors.primaryDark} />}
              variant="secondary"
              size="sm"
              onPress={() => setViewMode(viewMode === 'map' ? 'list' : 'map')}
            />
          )}
        </View>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.activeFilters}>
        <Chip
          label={t('explore.verifiedOnly')}
          selected={verifiedOnly}
          onPress={() => { setVerifiedOnly(!verifiedOnly); router.setParams({ verifiedOnly: verifiedOnly ? '' : 'true' }); }}
        />
        <Chip
          label={t('ui.available-now')}
          selected={availableNow}
          onPress={() => { setAvailableNow(!availableNow); router.setParams({ availableNow: availableNow ? '' : 'true' }); }}
        />
        {activeChips.map((chip) => (
          <Chip key={chip.key} label={`${chip.label} ×`} selected onPress={() => clearFilter(chip.key)} tone="neutral" />
        ))}
      </ScrollView>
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
          {viewMode === 'map' ? (
            results.isError ? (
              <ErrorState
                message={t("ui.search-failed-check-your-connection")}
                onRetry={() => void results.refetch()}
              />
            ) : (
              <ProviderMap
                key={`${lat ?? ''},${lng ?? ''}`}
                providers={results.data?.items ?? []}
                start={{ latitude: lat ?? -1.9441, longitude: lng ?? 30.0619 }}
                onOpen={(id) => router.push({ pathname: '/provider/[id]', params: { id } })}
              />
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
                  {comparing ? <Pressable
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
                  </Pressable> : null}
                </View>
              );
            })
          ) : (
            <>
            {results.data?.trades?.length && !strict ? <SearchedTrades trades={results.data.trades} /> : <EmptyState
              title={serviceTotal ? t("ui.no-professionals-match-yet") : t("ui.no-professionals-found")}
              message={
                serviceTotal
                  ? t("ui.the-services-above-are-available-open-one-to")
                  : t("ui.try-a-broader-search-a-larger-radius-or-clea")
              }
              actionLabel={t('someone.send')}
              onAction={() => router.push({ pathname: '/find-someone', params: { ...(debouncedQuery ? { need: debouncedQuery } : {}), ...(selectedLocation?.label ? { place: selectedLocation.label } : {}) } })}
            />}
            <Button label={t("ui.clear-filters")} variant="secondary" onPress={clearAll} />
            </>
          )}

          {viewMode === 'list' && results.data && !results.isPlaceholderData && !results.isError && !strict && results.data.items.length < ENOUGH_PROVIDERS ? (
            <GoogleBusinesses search={{ q: debouncedQuery, categoryId, serviceId, lat, lng }} need={debouncedQuery} place={selectedLocation?.label} askBii={results.data.items.length > 0} />
          ) : null}

          {resultTab === 'all' && viewMode === 'list' && serviceTotal > 0 ? (
            <View style={styles.servicesSection}>
              <SectionHeader
                title={t("provider.services.title")}
                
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
        </View>
      )}

      {comparing ? (
        <View style={[styles.compareBar, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={[typography.bodyStrong, { color: colors.text }]}>{t('core.compare')}</Text>
            <Text style={[typography.caption, { color: colors.text }]}>
{compareIds.length} / 3
            </Text>
          </View>
          <Button label={t('messaging.cancel')} variant="ghost" size="sm" onPress={() => { setComparing(false); setCompareIds([]); }} />
          <Button
            label={t("ui.compare-now")}
            icon={<Check size={16} />}
            disabled={compareIds.length < 2}
            onPress={() => router.push({ pathname: '/compare', params: { ids: compareIds.join(',') } })}
          />
        </View>
      ) : null}

      <BottomSheet
        visible={showFilters}
        title={t('core.filters')}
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
          <View style={styles.filterSection}>
            <Text style={[typography.eyebrow, { color: colors.primary }]}>{t('explore.filter.category')}</Text>
            <SearchableChips
              options={(categories.data ?? []).map((category) => ({ id: category.id, label: workName(category.name) }))}
              selectedIds={categoryId ? [categoryId] : []}
              onSelect={(id) => { setCategoryId(categoryId === id ? undefined : id); setServiceId(undefined); }}
              onClear={() => { setCategoryId(undefined); setServiceId(undefined); }}
              clearLabel={t("ui.any")}
              placeholder={t("requests.simple.searchCategories")}
              emptyLabel={t("requests.simple.noCategories")}
            />
          </View>
          <Fold title={t('core.moreDetails')}>
          {categoryId && services.data?.length ? (
            <View style={styles.filterSection}>
              <Text style={[typography.eyebrow, { color: colors.primary }]}>{t('explore.filter.service')}</Text>
              <SearchableChips
                options={services.data.map((service) => ({ id: service.id, label: workName(service.name) }))}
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
                onPress={() => { setShowFilters(false); setResultTab('all'); setViewMode('list'); setComparing(true); }}
              />
            </View>
          </View>
          </Fold>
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
  top: { paddingHorizontal: spacing.lg, paddingTop: spacing.lg, gap: spacing.md },
  area: { minHeight: hit.min, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  root: { flex: 1, gap: spacing.lg, paddingBottom: spacing.sm },
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  searchField: { flex: 1 },
  activeFilters: { gap: spacing.sm, paddingHorizontal: spacing.lg, paddingBottom: spacing.xs, flexGrow: 0 },
  servicesSection: { gap: spacing.sm, paddingBottom: spacing.sm },
  serviceRow: { gap: spacing.md, paddingRight: spacing.md, flexGrow: 0 },
  notice: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xs },
  list: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xl, gap: spacing.lg },
  resultItem: { gap: spacing.sm },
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
  compareBar: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, borderTopWidth: 1, paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  sheetContent: { gap: spacing.lg },
  sheetChips: { gap: spacing.sm, paddingRight: spacing.md },
  filterSection: { gap: spacing.sm },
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
