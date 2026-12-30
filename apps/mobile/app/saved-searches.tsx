import { useI18n } from '@/src/i18n';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bookmark, Trash2 } from '@/src/components/icons';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Switch, View } from 'react-native';
import { Text } from '@/src/components/ui/Typography';
import { AppScreenHeader } from '@/src/components/ui/AppScreenHeader';
import { Badge } from '@/src/components/ui/Badges';
import { Button } from '@/src/components/ui/Button';
import { RoleGuardLoading } from '@/src/components/layout/RoleGuardLoading';
import { Card, SectionHeader } from '@/src/components/ui/Card';
import { ConfirmDialog } from '@/src/components/ui/ConfirmDialog';
import { Input } from '@/src/components/ui/Input';
import { Notice, type NoticeTone } from '@/src/components/ui/Notice';
import { Screen } from '@/src/components/ui/Screen';
import { SearchableChips } from '@/src/components/ui/SearchableChips';
import { Skeleton } from '@/src/components/ui/Skeleton';
import { EmptyState, ErrorState } from '@/src/components/ui/States';
import { useToast } from '@/src/components/ui/Toast';
import { discoveryApi } from '@/src/services/api/endpoints/discovery';
import { parityCustomerApi, type SavedSearch } from '@/src/services/api/endpoints/parity-customer';
import { toApiError } from '@/src/services/api/errors';
import { useRoleGuard } from '@/src/hooks/useRoleGuard';
import { useTheme } from '@/src/theme/ThemeProvider';
import { spacing, typography } from '@/src/theme/metrics';
import { formatDate } from '@/src/utils/format';

type CategoryOption = { id: string; name: string };

const browseRoute: Href = '/explore';

function paramValue(value: string | string[] | undefined): string {
  return typeof value === 'string' ? value : '';
}

function flattenCategories(categories: Array<CategoryOption & { children?: CategoryOption[] | null }>): CategoryOption[] {
  return categories.flatMap((category) => [
    { id: category.id, name: category.name },
    ...flattenCategories(category.children ?? []),
  ]);
}

export default function SavedSearchesScreen() {
  const { t, workName } = useI18n();
  const { ready } = useRoleGuard(['CLIENT', 'PROVIDER']);
  const params = useLocalSearchParams<{
    name?: string;
    q?: string;
    city?: string;
    categoryId?: string;
    serviceId?: string;
    verifiedOnly?: string;
    maxPrice?: string;
  }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const { colors } = useTheme();
  const [name, setName] = useState(paramValue(params.name) || paramValue(params.q));
  const [categoryId, setCategoryId] = useState(paramValue(params.categoryId));
  const [serviceId, setServiceId] = useState(paramValue(params.serviceId));
  const [city, setCity] = useState(paramValue(params.city));
  const [verifiedOnly, setVerifiedOnly] = useState(paramValue(params.verifiedOnly) === 'true');
  const [maxPrice, setMaxPrice] = useState(paramValue(params.maxPrice));
  const [notice, setNotice] = useState<{ message: string; tone: NoticeTone } | null>(null);
  const [pendingDelete, setPendingDelete] = useState<SavedSearch | null>(null);

  const saved = useQuery({ queryKey: ['saved-searches'], queryFn: () => parityCustomerApi.savedSearches() });
  const categories = useQuery({ queryKey: ['saved-searches', 'categories'], queryFn: () => discoveryApi.categories() });
  const services = useQuery({
    queryKey: ['saved-searches', 'services', categoryId],
    queryFn: () => discoveryApi.services(categoryId || undefined),
  });

  const invalidate = async () => {
    await queryClient.invalidateQueries({ queryKey: ['saved-searches'] });
  };

  const create = useMutation({
    mutationFn: () =>
      parityCustomerApi.createSavedSearch({
        name: name.trim(),
        categoryId: categoryId || undefined,
        serviceId: serviceId || undefined,
        city: city.trim() || undefined,
        verifiedOnly,
        maxPrice: maxPrice && Number.isFinite(Number(maxPrice)) ? Number(maxPrice) : undefined,
      }),
    onSuccess: async () => {
      setName('');
      setCategoryId('');
      setServiceId('');
      setCity('');
      setVerifiedOnly(false);
      setMaxPrice('');
      setNotice({ message: t("ui.search-saved"), tone: 'success' });
      showToast(t("ui.search-saved"), 'success');
      await invalidate();
    },
    onError: (error) => setNotice({ message: toApiError(error).message, tone: 'error' }),
  });

  const remove = useMutation({
    mutationFn: (id: string) => parityCustomerApi.deleteSavedSearch(id),
    onSuccess: async () => {
      setPendingDelete(null);
      showToast(t("ui.saved-search-removed"), 'success');
      await invalidate();
    },
    onError: (error) => setNotice({ message: toApiError(error).message, tone: 'error' }),
  });

  const submit = () => {
    if (name.trim().length < 2) {
      setNotice({ message: t("ui.give-this-search-a-name"), tone: 'error' });
      return;
    }
    if (!categoryId && !serviceId && !city.trim()) {
      setNotice({ message: t("ui.add-at-least-a-category"), tone: 'error' });
      return;
    }
    setNotice(null);
    create.mutate();
  };

  const rerun = (search: SavedSearch) => {
    const q = search.service?.name ?? search.category?.name ?? search.city ?? '';
    router.push({
      pathname: '/explore',
      params: {
        q: q || undefined,
        categoryId: search.categoryId ?? '',
        serviceId: search.serviceId ?? '',
        verifiedOnly: search.verifiedOnly ? 'true' : 'false',
        maxPrice: search.maxPrice ? String(search.maxPrice) : undefined,
      },
    });
  };

  const categoryOptions = categories.data ? flattenCategories(categories.data) : [];

  if (!ready) return <RoleGuardLoading />;

  return (
    <Screen contentStyle={{ gap: spacing.lg }}>
      <AppScreenHeader
        title={t("ui.saved-searches")}
        eyebrow={t("ui.explore-shortcuts")}
        subtitle={t("ui.prefilled-from-the-filters-you")}
      />
      <Notice message={notice?.message ?? null} tone={notice?.tone} />

      <Card>
        <SectionHeader title={t("ui.save-a-search")} subtitle={t("ui.get-notified-when-a-new")} />
        <Input label={t("ui.name")} value={name} onChangeText={setName} placeholder={t("ui.e-g-plumbers-in-kigali")} />
        {categories.isError ? (
          <ErrorState message={t("ui.categories-could-not-be-loaded")} onRetry={() => void categories.refetch()} />
        ) : categories.isPending ? (
          <Skeleton height={40} />
        ) : categoryOptions.length ? (
          <View style={{ gap: spacing.sm }}>
            <Text style={[typography.bodyStrong, { color: colors.text }]}>{t("ui.category")}</Text>
            <SearchableChips
              options={categoryOptions.map((category) => ({ id: category.id, label: workName(category.name) }))}
              selectedIds={categoryId ? [categoryId] : []}
              onSelect={(id) => { setCategoryId(id); setServiceId(''); }}
              onClear={() => { setCategoryId(''); setServiceId(''); }}
              clearLabel={t("ui.any")}
              placeholder={t("requests.simple.searchCategories")}
              emptyLabel={t("requests.simple.noCategories")}
            />
          </View>
        ) : null}
        {categoryId ? (
          services.isError ? (
            <ErrorState message={t("provider.services.loadServicesError")} onRetry={() => void services.refetch()} />
          ) : services.isPending ? (
            <Skeleton height={40} />
          ) : services.data?.length ? (
            <View style={{ gap: spacing.sm }}>
              <Text style={[typography.bodyStrong, { color: colors.text }]}>{t("catalog.service")}</Text>
              <SearchableChips
                options={services.data.map((service) => ({ id: service.id, label: workName(service.name) }))}
                selectedIds={serviceId ? [serviceId] : []}
                onSelect={setServiceId}
                onClear={() => setServiceId('')}
                clearLabel={t("ui.any")}
                placeholder={t("provider.services.searchPlaceholder")}
                emptyLabel={t("provider.services.emptySearch")}
              />
            </View>
          ) : (
            <Notice message={t("ui.no-services-for-this-category")} tone="info" />
          )
        ) : null}
        <Input label={t("ui.city-optional")} value={city} onChangeText={setCity} placeholder={t("ui.kigali")} />
        <Input label={t("ui.max-price-optional")} value={maxPrice} onChangeText={setMaxPrice} keyboardType="numeric" placeholder={t("ui.any-price")} />
        <View style={styles.switchRow}>
          <Text style={[typography.small, { color: colors.textSecondary }]}>{t("ui.verified-providers-only")}</Text>
          <Switch
            value={verifiedOnly}
            accessibilityLabel={t("ui.verified-providers-only")}
            onValueChange={setVerifiedOnly}
          />
        </View>
        <Button label={t("ui.save-search")} onPress={submit} loading={create.isPending} fullWidth />
      </Card>

      <View style={{ gap: spacing.sm }}>
        <SectionHeader title={t("ui.your-saved-searches")} subtitle={t("ui.re-run-a-search-or")} />
        {saved.isError ? (
          <ErrorState message={t("ui.saved-searches-could-not-be")} onRetry={() => void saved.refetch()} />
        ) : saved.isPending ? (
          <View style={{ gap: spacing.sm }}>
            <Skeleton height={72} />
            <Skeleton height={72} />
          </View>
        ) : saved.data?.length ? (
          saved.data.map((search) => {
            const facets = [workName(search.category?.name), workName(search.service?.name), search.city, search.verifiedOnly ? t("ui.verified-only") : null].filter(Boolean);
            const deleting = remove.isPending && remove.variables === search.id;
            return (
              <Card key={search.id} variant="elevated">
                <Text style={[typography.bodyStrong, { color: colors.text }]}>{search.name}</Text>
                <Text style={[typography.caption, { color: colors.textMuted }]}>{facets.join(' · ') || t("ui.all-providers")}</Text>
                <Text style={[typography.caption, { color: colors.textMuted }]}>{formatDate(search.createdAt)}</Text>
                <View style={styles.actions}>
                  <Badge label={search.maxPrice ? `Up to ${search.maxPrice}` : t("ui.any-price")} />
                  <Button label={t("ui.re-run")} variant="secondary" size="sm" onPress={() => rerun(search)} />
                  <Button
                    label={t("provider.services.delete")}
                    variant="danger"
                    size="sm"
                    icon={<Trash2 size={14} />}
                    loading={deleting}
                    onPress={() => setPendingDelete(search)}
                  />
                </View>
              </Card>
            );
          })
        ) : (
          <EmptyState
            icon={<Bookmark size={24} color={colors.primary} />}
            title={t("ui.no-saved-searches-yet")}
            message={t("ui.save-a-search-above-and")}
            actionLabel={t("messaging.browseProviders")}
            onAction={() => router.push(browseRoute)}
          />
        )}
      </View>

      <ConfirmDialog
        visible={Boolean(pendingDelete)}
        title={t("ui.delete-saved-search")}
        message={`"${pendingDelete?.name ?? ''}" will be removed from your saved searches.`}
        confirmLabel={t("provider.services.delete")}
        destructive
        loading={remove.isPending}
        onConfirm={() => pendingDelete && remove.mutate(pendingDelete.id)}
        onCancel={() => setPendingDelete(null)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  switchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  actions: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginTop: 8 },
});
