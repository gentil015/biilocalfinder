import { useI18n, type TranslationKey } from '@/src/i18n';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Switch, View } from 'react-native';
import { Text } from '@/src/components/ui/Typography';
import { AppScreenHeader } from '@/src/components/ui/AppScreenHeader';
import { Button } from '@/src/components/ui/Button';
import { RoleGuardLoading } from '@/src/components/layout/RoleGuardLoading';
import { Card, SectionHeader } from '@/src/components/ui/Card';
import { Input } from '@/src/components/ui/Input';
import { Notice, type NoticeTone } from '@/src/components/ui/Notice';
import { Screen } from '@/src/components/ui/Screen';
import { SearchableChips } from '@/src/components/ui/SearchableChips';
import { SegmentedControl } from '@/src/components/ui/SegmentedControl';
import { Skeleton } from '@/src/components/ui/Skeleton';
import { EmptyState, ErrorState } from '@/src/components/ui/States';
import { discoveryApi } from '@/src/services/api/endpoints/discovery';
import {
  parityCustomerApi,
  type PersonalizationPreferences,
  type UpdatePersonalizationPreferencesDto,
} from '@/src/services/api/endpoints/parity-customer';
import { toApiError } from '@/src/services/api/errors';
import { useRoleGuard } from '@/src/hooks/useRoleGuard';
import { useTheme } from '@/src/theme/ThemeProvider';
import { spacing, typography } from '@/src/theme/metrics';

type ToggleKey = 'personalizationEnabled' | 'locationBasedEnabled' | 'recentlyViewedEnabled';
type InterestFilter = 'all' | 'category' | 'service';
type CategoryOption = { id: string; name: string };

const TOGGLES: Array<{ key: ToggleKey; labelKey: TranslationKey; descriptionKey: TranslationKey }> = [
  {
    key: 'personalizationEnabled',
    labelKey: 'personalization.recommendations.title',
    descriptionKey: 'personalization.recommendations.body',
  },
  {
    key: 'locationBasedEnabled',
    labelKey: 'personalization.location.title',
    descriptionKey: 'personalization.location.body',
  },
  {
    key: 'recentlyViewedEnabled',
    labelKey: 'personalization.recent.title',
    descriptionKey: 'personalization.recent.body',
  },
];

const INTEREST_CEILING = 30;

function flattenCategories(categories: Array<CategoryOption & { children?: CategoryOption[] | null }>): CategoryOption[] {
  return categories.flatMap((category) => [
    { id: category.id, name: category.name },
    ...flattenCategories(category.children ?? []),
  ]);
}

function selectedLabel(ids: string[], options: CategoryOption[]): string {
  if (!ids.length) return 'All';
  return ids
    .map((id) => options.find((option) => option.id === id)?.name)
    .filter(Boolean)
    .join(', ');
}

function strength(score: number) {
  const level = Math.max(0, Math.min(5, Math.ceil((score / INTEREST_CEILING) * 5)));
  const label = level >= 4 ? 'Strong' : level >= 2 ? 'Growing' : level > 0 ? 'Light' : 'New';
  return { level, label };
}

export default function PersonalizationSettingsScreen() {
  const { t, workName } = useI18n();
  const { ready } = useRoleGuard(['CLIENT', 'PROVIDER']);
  const router = useRouter();
  const queryClient = useQueryClient();
  const { colors, radius, borderWidth } = useTheme();
  const initialized = useRef(false);
  const [prefs, setPrefs] = useState<PersonalizationPreferences | null>(null);
  const [preferredCategories, setPreferredCategories] = useState<string[]>([]);
  const [preferredServices, setPreferredServices] = useState<string[]>([]);
  const [priceMin, setPriceMin] = useState('');
  const [priceMax, setPriceMax] = useState('');
  const [radiusKm, setRadiusKm] = useState('');
  const [interestFilter, setInterestFilter] = useState<InterestFilter>('all');
  const [notice, setNotice] = useState<{ message: string; tone: NoticeTone } | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  const preferences = useQuery({ queryKey: ['personalization', 'preferences'], queryFn: () => parityCustomerApi.preferences() });
  const interests = useQuery({ queryKey: ['personalization', 'interests'], queryFn: () => parityCustomerApi.interests() });
  const categories = useQuery({ queryKey: ['personalization', 'categories'], queryFn: () => discoveryApi.categories() });
  const services = useQuery({
    queryKey: ['personalization', 'services'],
    queryFn: () => discoveryApi.services(),
  });

  useEffect(() => {
    if (!preferences.data || initialized.current) return;
    initialized.current = true;
    setPrefs(preferences.data);
    setPreferredCategories(preferences.data.preferredCategories ?? []);
    setPreferredServices(preferences.data.preferredServices ?? []);
    setPriceMin(preferences.data.preferredPriceMin?.toString() ?? '');
    setPriceMax(preferences.data.preferredPriceMax?.toString() ?? '');
    setRadiusKm(preferences.data.preferredSearchRadiusKm?.toString() ?? '');
  }, [preferences.data]);

  const patch = useMutation({
    mutationFn: (dto: UpdatePersonalizationPreferencesDto) => parityCustomerApi.updatePreferences(dto),
    onSuccess: async (data) => {
      setPrefs(data);
      setNotice({ message: t("ui.preferences-saved"), tone: 'success' });
      setSaveError(null);
      await queryClient.invalidateQueries({ queryKey: ['personalization'] });
    },
    onError: (error) => {
      setNotice(null);
      setSaveError(toApiError(error).message);
    },
  });

  const toggle = (key: ToggleKey, value: boolean) => {
    if (!prefs) return;
    const previous = prefs;
    setPrefs({ ...previous, [key]: value });
    const dto: UpdatePersonalizationPreferencesDto =
      key === 'personalizationEnabled'
        ? { personalizationEnabled: value }
        : key === 'locationBasedEnabled'
          ? { locationBasedEnabled: value }
          : { recentlyViewedEnabled: value };
    patch.mutate(dto, { onError: () => setPrefs(previous) });
  };

  const toggleCategory = (id: string) => {
    const previous = preferredCategories;
    const next = previous.includes(id) ? previous.filter((item) => item !== id) : [...previous, id];
    setPreferredCategories(next);
    patch.mutate({ preferredCategories: next }, { onError: () => setPreferredCategories(previous) });
  };

  const toggleService = (id: string) => {
    const previous = preferredServices;
    const next = previous.includes(id) ? previous.filter((item) => item !== id) : [...previous, id];
    setPreferredServices(next);
    patch.mutate({ preferredServices: next }, { onError: () => setPreferredServices(previous) });
  };

  const parseOptional = (value: string): number | null | undefined => {
    if (!value.trim()) return null;
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : undefined;
  };

  const saveFilters = () => {
    if (priceMin.trim() && !Number.isFinite(Number(priceMin))) {
      setSaveError(t('personalization.price.minError'));
      return;
    }
    if (priceMax.trim() && !Number.isFinite(Number(priceMax))) {
      setSaveError(t('personalization.price.maxError'));
      return;
    }
    if (radiusKm.trim() && !Number.isFinite(Number(radiusKm))) {
      setSaveError(t('personalization.radius.error'));
      return;
    }
    setSaveError(null);
    patch.mutate({
      preferredPriceMin: parseOptional(priceMin),
      preferredPriceMax: parseOptional(priceMax),
      preferredSearchRadiusKm: parseOptional(radiusKm),
    });
  };

  const categoryOptions = categories.data ? flattenCategories(categories.data) : [];
  const serviceOptions = services.data ?? [];
  const loading = preferences.isPending || interests.isPending || categories.isPending || services.isPending;
  const visibleInterests = (interests.data ?? []).filter((interest) =>
    interestFilter === 'all' ? true : interestFilter === 'category' ? Boolean(interest.categoryId) : Boolean(interest.serviceId),
  );

  if (!ready) return <RoleGuardLoading />;

  return (
    <Screen contentStyle={{ gap: spacing.lg }}>
      <AppScreenHeader
        title={t("ui.personalization")}
        eyebrow={t("settings.preferences")}
        subtitle={t("ui.recommendations-and-search-defaults")}
      />
      <Notice message={notice?.message ?? null} tone={notice?.tone} />
      <Notice message={saveError} tone="error" />

      {(preferences.isError || interests.isError || categories.isError || services.isError) && !prefs ? (
        <ErrorState
          message={t("ui.personalization-settings-could-not-be")}
          onRetry={() => {
            if (preferences.isError) void preferences.refetch();
            if (interests.isError) void interests.refetch();
            if (categories.isError) void categories.refetch();
            if (services.isError) void services.refetch();
          }}
        />
      ) : loading ? (
        <View style={{ gap: spacing.sm }}>
          <Skeleton height={72} />
          <Skeleton height={120} />
          <Skeleton height={180} />
        </View>
      ) : !prefs ? (
        <ErrorState title={t("ui.no-preferences")} message={t("ui.sign-in-to-manage-personalization")} onRetry={() => router.push('/(auth)/login')} />
      ) : (
        <>
          <Card>
            <SectionHeader
              title={t("ui.recommendations")}
              subtitle={t('personalization.activeCount', {
              active: TOGGLES.filter((item) => prefs[item.key]).length,
              total: TOGGLES.length,
            })}
            />
            {TOGGLES.map((item) => (
              <View key={item.key} style={styles.toggleRow}>
                <View style={{ flex: 1, gap: spacing.xs }}>
                  <Text style={[typography.bodyStrong, { color: colors.text }]}>{t(item.labelKey)}</Text>
                  <Text style={[typography.caption, { color: colors.textMuted }]}>{t(item.descriptionKey)}</Text>
                </View>
                <Switch
                  value={Boolean(prefs[item.key])}
                  accessibilityLabel={t(item.labelKey)}
                  disabled={patch.isPending}
                  onValueChange={(value) => toggle(item.key, value)}
                />
              </View>
            ))}
          </Card>

          <Card>
            <SectionHeader title={t("ui.preferred-categories")} subtitle={t("ui.chosen-categories-save-automatically-and")} />
            <Text style={[typography.caption, { color: colors.textMuted }]}>{t("ui.selected-2")} {selectedLabel(preferredCategories, categoryOptions)}</Text>
            {categories.isError ? (
              <ErrorState message={t("ui.categories-could-not-be-loaded")} onRetry={() => void categories.refetch()} />
            ) : categoryOptions.length ? (
              <SearchableChips
                options={categoryOptions.map((category) => ({ id: category.id, label: workName(category.name) }))}
                selectedIds={preferredCategories}
                onSelect={toggleCategory}
                disabled={patch.isPending}
                placeholder={t("requests.simple.searchCategories")}
                emptyLabel={t("requests.simple.noCategories")}
              />
            ) : (
              <EmptyState title={t("ui.no-categories")} message={t("ui.categories-are-not-available-yet")} />
            )}
          </Card>

          <Card>
            <SectionHeader title={t("ui.preferred-services")} subtitle={t("ui.these-services-save-automatically-and")} />
            <Text style={[typography.caption, { color: colors.textMuted }]}>{t("ui.selected-2")} {selectedLabel(preferredServices, serviceOptions)}</Text>
            {services.isError ? (
              <ErrorState message={t("provider.services.loadServicesError")} onRetry={() => void services.refetch()} />
            ) : serviceOptions.length ? (
              <SearchableChips
                options={serviceOptions.map((service) => ({ id: service.id, label: workName(service.name) }))}
                selectedIds={preferredServices}
                onSelect={toggleService}
                disabled={patch.isPending}
                placeholder={t("provider.services.searchPlaceholder")}
                emptyLabel={t("provider.services.emptySearch")}
              />
            ) : (
              <EmptyState title={t("ui.no-services")} message={t("ui.services-are-not-available-yet")} />
            )}
          </Card>

          <Card>
            <SectionHeader title={t("ui.search-defaults")} subtitle={t("ui.used-when-filters-are-not")} />
            <Input label={t("ui.minimum-price")} value={priceMin} onChangeText={setPriceMin} keyboardType="numeric" placeholder={t("common.optional")} />
            <Input label={t("ui.maximum-price")} value={priceMax} onChangeText={setPriceMax} keyboardType="numeric" placeholder={t("common.optional")} />
            <Input label={t("ui.search-radius-km")} value={radiusKm} onChangeText={setRadiusKm} keyboardType="numeric" placeholder={t("common.optional")} />
            <Button label={t("ui.save-defaults")} onPress={saveFilters} loading={patch.isPending} fullWidth />
          </Card>

          <View style={{ gap: spacing.sm }}>
            <SectionHeader title={t("ui.your-interests")} subtitle={t("ui.learned-from-your-activity-and")} />
            <SegmentedControl<InterestFilter>
              value={interestFilter}
              onChange={setInterestFilter}
              options={[
                { label: t("messaging.all"), value: 'all' },
                { label: t("ui.categories"), value: 'category' },
                { label: t("provider.services.title"), value: 'service' },
              ]}
            />
            {interests.isError ? (
              <ErrorState message={t("ui.interests-could-not-be-loaded")} onRetry={() => void interests.refetch()} />
            ) : visibleInterests.length ? (
              visibleInterests.map((interest, index) => {
                const { level, label } = strength(interest.effectiveScore);
                return (
                  <Card key={`${interest.categoryId ?? interest.serviceId ?? 'interest'}-${index}`}>
                    <View style={styles.interestRow}>
                      <View style={{ flex: 1, gap: spacing.xs }}>
                        <Text style={[typography.bodyStrong, { color: colors.text }]}>
                          {workName(interest.serviceName ?? interest.categoryName) || t("ui.interest-2")}
                        </Text>
                        <Text style={[typography.caption, { color: colors.textMuted }]}>
                          {interest.serviceName ? t("catalog.service") : t("ui.category")} · {label} {t("ui.interest")}
                        </Text>
                      </View>
                      <View
                        accessibilityLabel={t('ui.interestStrength', { level })}
                        style={styles.strength}
                      >
                        {Array.from({ length: 5 }, (_, position) => (
                          <View
                            key={position}
                            style={[
                              styles.strengthBar,
                              {
                                backgroundColor: position < level ? colors.primary : colors.surfaceMuted,
                                borderRadius: radius.pill,
                                borderWidth: borderWidth.hairline,
                                borderColor: colors.border,
                              },
                            ]}
                          />
                        ))}
                      </View>
                    </View>
                  </Card>
                );
              })
            ) : (
              <EmptyState title={t("ui.no-interests-yet")} message={t("ui.browse-providers-and-services-to")} />
            )}
          </View>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  toggleRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
  interestRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  strength: { flexDirection: 'row', gap: 3, alignItems: 'center' },
  strengthBar: { width: 10, height: 20 },
});
