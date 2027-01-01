import { useI18n, type TranslationKey } from '@/src/i18n';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { CalendarDays, ChevronRight, FileText, Tag, Users } from '@/src/components/icons';
import { useMemo, useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '@/src/components/ui/Typography';
import { UsualPrice } from '@/src/components/domain/PriceGuide';
import { ENOUGH_PROVIDERS, GoogleBusinesses } from '@/src/components/domain/GoogleBusinesses';
import { ProviderCard } from '@/src/components/domain/ProviderCard';
import { ServiceCard } from '@/src/components/domain/ServiceCard';
import { useMoneyLabel } from '@/src/components/domain/Pricing';
import { AppScreenHeader } from '@/src/components/ui/AppScreenHeader';
import { Badge } from '@/src/components/ui/Badges';
import { Button } from '@/src/components/ui/Button';
import { Card, SectionHeader } from '@/src/components/ui/Card';
import { Chip } from '@/src/components/ui/Chip';
import { ListSkeleton } from '@/src/components/ui/Skeleton';
import { TradePicture } from '@/src/components/domain/TradeTile';
import { Screen } from '@/src/components/ui/Screen';
import { EmptyState, ErrorState } from '@/src/components/ui/States';
import { useProviderSearch, useService, useServices } from '@/src/hooks/queries';
import { useAppStore } from '@/src/stores/app.store';
import { useTheme } from '@/src/theme/ThemeProvider';
import { radius, spacing, typography } from '@/src/theme/metrics';

const SORTS: { labelKey: TranslationKey; value: string }[] = [
  { labelKey: 'explore.sort.recommended', value: 'recommended' },
  { labelKey: 'explore.sort.topRated', value: 'highest_rated' },
  { labelKey: 'explore.sort.lowestPrice', value: 'lowest_price' },
  { labelKey: 'explore.sort.nearest', value: 'nearest' },
];

const STEPS: { titleKey: TranslationKey; bodyKey: TranslationKey }[] = [
  { titleKey: 'service.step1.title', bodyKey: 'service.step1.body' },
  { titleKey: 'service.step2.title', bodyKey: 'service.step2.body' },
  { titleKey: 'service.step3.title', bodyKey: 'service.step3.body' },
];

export default function ServiceDetailScreen() {
  const { t, locale, workName, workTitle } = useI18n();
  const params = useLocalSearchParams<{ id?: string }>();
  const id = Array.isArray(params.id) ? params.id[0] : params.id;
  const router = useRouter();
  const { colors } = useTheme();
  const money = useMoneyLabel();
  const selectedLocation = useAppStore((state) => state.selectedLocation);
  const [sort, setSort] = useState<string>('recommended');
  const [verifiedOnly, setVerifiedOnly] = useState(false);

  const service = useService(id);
  const related = useServices(service.data?.categoryId);

  const providerParams = useMemo(
    () => ({
      serviceId: id,
      sort,
      verifiedOnly: verifiedOnly || undefined,
      lat: selectedLocation?.latitude,
      lng: selectedLocation?.longitude,
      radiusKm: selectedLocation ? 50 : undefined,
      limit: 20,
    }),
    [id, sort, verifiedOnly, selectedLocation],
  );
  const providers = useProviderSearch(providerParams);

  const categoryLabel = [service.data?.category?.parent?.name, service.data?.category?.name]
    .filter(Boolean)
    .map((name) => workTitle(name))
    .join(' › ');
  const relatedServices = (related.data ?? []).filter((item) => item.id !== id).slice(0, 8);
  const title = service.data ? workTitle(service.data.name) : t("catalog.service");
  const providerCount = service.data?.providerCount ?? 0;

  const requestService = () => {
    if (!service.data) return;
    router.push({
      pathname: '/request/new',
      params: {
        serviceId: service.data.id,
        title: service.data.name,
        ...(service.data.description ? { description: service.data.description } : {}),
      },
    });
  };

  return (
    <Screen contentStyle={styles.root}>
      <AppScreenHeader title={t("catalog.service")} eyebrow={categoryLabel || t("ui.marketplace")} back />

      {service.isError ? (
        <ErrorState message={t("ui.this-service-could-not-be")} onRetry={() => void service.refetch()} />
      ) : service.isPending || !service.data ? (
        <ListSkeleton rows={4} />
      ) : (
        <>
          <View style={styles.hero}>
            <View style={[styles.picture, { backgroundColor: colors.surface }]}>
              <TradePicture of={[service.data.category?.name, service.data.name]} size={204} />
            </View>
            <View style={styles.heroTop}>
              <Badge label={workName(service.data.category?.name) || t("catalog.service")} tone="accent" />
            </View>
            <View style={styles.heroText}>
              <Text style={[typography.h1, { color: colors.text }]}>{title}</Text>
              <Text style={[typography.body, { color: colors.textSecondary }]}>
                {(locale === 'en' && service.data.description) || t('service.find')}
              </Text>
            </View>
            <View style={styles.stats}>
              <Stat
                icon={<Users size={15} color={colors.primaryDark} />}
                label={t(providerCount === 1 ? 'catalog.professionalCountOne' : 'catalog.professionalCount', { count: providerCount })}
              />
              <Stat
                icon={<Tag size={15} color={colors.primaryDark} />}
                label={
                  service.data.startingPrice != null
                    ? t('pricing.fromAmount', { amount: money(service.data.startingPrice, service.data.currency) })
                    : t("ui.quotes-on-request")
                }
              />
            </View>
            <Button
              label={t("pricing.requestService")}
              icon={<FileText size={16} />}
              onPress={requestService}
              fullWidth
            />
          </View>
          <UsualPrice serviceId={id} />

          <View style={styles.section}>
            <SectionHeader
              title={t("ui.available-professionals")}
              subtitle={
                providerCount
                  ? t(providerCount === 1 ? 'catalog.professionalCountOne' : 'catalog.professionalCount', { count: providerCount })
                  : t("ui.post-a-request-and-matching-professionals-wi")
              }
            />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
              {SORTS.map((option) => (
                <Chip
                  key={option.value}
                  label={t(option.labelKey)}
                  selected={sort === option.value}
                  onPress={() => setSort(option.value)}
                />
              ))}
              <Chip
                label={t("ui.verified-only")}
                selected={verifiedOnly}
                onPress={() => setVerifiedOnly((value) => !value)}
              />
            </ScrollView>

            {providers.isError ? (
              <ErrorState
                message={t("ui.professionals-could-not-be-loaded")}
                onRetry={() => void providers.refetch()}
              />
            ) : providers.isLoading ? (
              <ListSkeleton rows={3} />
            ) : providers.data?.items.length ? (
              <View style={styles.providerList}>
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
                title={t("ui.no-professionals-listed-yet")}
                message={t("ui.this-service-is-in-demand")}
                actionLabel={t("pricing.requestService")}
                onAction={requestService}
              />
            )}
            {providers.data && !providers.isPlaceholderData && !providers.isError && !verifiedOnly && providers.data.items.length < ENOUGH_PROVIDERS ? (
              <GoogleBusinesses search={{ serviceId: id, lat: selectedLocation?.latitude, lng: selectedLocation?.longitude }} need={title} place={selectedLocation?.label} askBii />
            ) : null}
          </View>

          <View style={styles.section}>
            <SectionHeader
              title={t("ui.how-it-works")}
              subtitle={t("ui.a-clear-path-from-your")}
            />
            <Card style={styles.steps}>
              {STEPS.map((step, index) => (
                <View key={step.titleKey} style={styles.step}>
                  <View style={[styles.stepNumber, { backgroundColor: colors.night }]}>
                    <Text style={[typography.caption, { color: colors.white, fontWeight: '700' }]}>
                      {index + 1}
                    </Text>
                  </View>
                  <View style={styles.stepText}>
                    <Text style={[typography.bodyStrong, { color: colors.text }]}>{t(step.titleKey)}</Text>
                    <Text style={[typography.small, { color: colors.textSecondary }]}>{t(step.bodyKey)}</Text>
                  </View>
                </View>
              ))}
            </Card>
          </View>

          {relatedServices.length ? (
            <View style={styles.section}>
              <SectionHeader
                title={t("ui.related-services")}
                subtitle={workName(service.data.category?.name)}
              />
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.relatedRow}>
                {relatedServices.map((item) => (
                  <ServiceCard
                    key={item.id}
                    service={item}
                    variant="compact"
                    onPress={() => router.push({ pathname: '/service/[id]', params: { id: item.id } })}
                  />
                ))}
              </ScrollView>
            </View>
          ) : null}

          <Card variant="flat" style={[styles.footerNote, { backgroundColor: colors.surfaceAlt }]}>
            <CalendarDays size={18} color={colors.primary} />
            <View style={styles.footerText}>
              <Text style={[typography.bodyStrong, { color: colors.text }]}>{t("ui.flexible-scheduling")}</Text>
              <Text style={[typography.small, { color: colors.textSecondary }]}>
                {t("ui.choose-your-preferred-date-and")}
              </Text>
            </View>
            <ChevronRight size={18} color={colors.textMuted} />
          </Card>
        </>
      )}
    </Screen>
  );
}

function Stat({ icon, label }: { icon: ReactNode; label: string }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.stat, { backgroundColor: colors.surfaceAlt, borderColor: colors.border }]}>
      {icon}
      <Text style={[typography.caption, { color: colors.textSecondary, fontWeight: '600' }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.lg },
  hero: { gap: spacing.md },
  heroTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  picture: { height: 204, borderRadius: radius.xl, overflow: 'hidden', alignItems: 'center' },
  heroText: { gap: spacing.sm },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  stat: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  section: { gap: spacing.sm },
  steps: { gap: spacing.md },
  step: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  stepNumber: { width: 28, height: 28, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  stepText: { flex: 1, gap: 2 },
  chips: { gap: spacing.sm, paddingRight: spacing.md, flexGrow: 0 },
  providerList: { gap: spacing.md },
  relatedRow: { gap: spacing.md, paddingRight: spacing.md, flexGrow: 0 },
  footerNote: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  footerText: { flex: 1, gap: 2 },
});
