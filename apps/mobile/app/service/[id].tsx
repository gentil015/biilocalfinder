import { useLocalSearchParams, useRouter } from 'expo-router';
import { CalendarDays, ChevronRight, FileText, Sparkles, Tag, Users } from '@/src/components/icons';
import { useMemo, useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '@/src/components/ui/Typography';
import { ProviderCard } from '@/src/components/domain/ProviderCard';
import { ServiceCard } from '@/src/components/domain/ServiceCard';
import { useMoneyLabel } from '@/src/components/domain/Pricing';
import { AppScreenHeader } from '@/src/components/ui/AppScreenHeader';
import { Badge } from '@/src/components/ui/Badges';
import { Button } from '@/src/components/ui/Button';
import { Card, SectionHeader } from '@/src/components/ui/Card';
import { Chip } from '@/src/components/ui/Chip';
import { ListSkeleton } from '@/src/components/ui/Skeleton';
import { Screen } from '@/src/components/ui/Screen';
import { EmptyState, ErrorState } from '@/src/components/ui/States';
import { useProviderSearch, useService, useServices } from '@/src/hooks/queries';
import { useAppStore } from '@/src/stores/app.store';
import { useTheme } from '@/src/theme/ThemeProvider';
import { radius, spacing, typography } from '@/src/theme/metrics';
import { formatCategoryName, formatServiceTitle } from '@/src/utils/format';

const SORTS = [
  { label: 'Recommended', value: 'recommended' },
  { label: 'Top rated', value: 'highest_rated' },
  { label: 'Lowest price', value: 'lowest_price' },
  { label: 'Nearest', value: 'nearest' },
] as const;

const STEPS = [
  { title: 'Describe what you need', body: 'Share the details, date, and budget. It takes about a minute.' },
  { title: 'Compare quotes', body: 'Review offers from available professionals and ask questions.' },
  { title: 'Book with confidence', body: 'Agree on the terms and manage everything in the app.' },
];

export default function ServiceDetailScreen() {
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
    .map((name) => formatCategoryName(name))
    .join(' › ');
  const relatedServices = (related.data ?? []).filter((item) => item.id !== id).slice(0, 8);
  const title = service.data ? formatServiceTitle(service.data.name) : 'Service';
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
      <AppScreenHeader title="Service" eyebrow={categoryLabel || 'Marketplace'} back />

      {service.isError ? (
        <ErrorState message="This service could not be loaded." onRetry={() => void service.refetch()} />
      ) : service.isPending || !service.data ? (
        <ListSkeleton rows={4} />
      ) : (
        <>
          <Card variant="elevated" style={styles.hero}>
            <View style={styles.heroTop}>
              <View style={[styles.heroIcon, { backgroundColor: colors.primarySoft }]}>
                <Sparkles size={22} color={colors.primaryDark} />
              </View>
              <Badge label={service.data.category?.name ?? 'Service'} tone="accent" />
            </View>
            <View style={styles.heroText}>
              <Text style={[typography.h1, { color: colors.text }]}>{title}</Text>
              <Text style={[typography.body, { color: colors.textSecondary }]}>
                {service.data.description ??
                  `Find trusted professionals for ${title.toLowerCase()} and request quotes that fit your budget.`}
              </Text>
            </View>
            <View style={styles.stats}>
              <Stat
                icon={<Users size={15} color={colors.primaryDark} />}
                label={`${providerCount} professional${providerCount === 1 ? '' : 's'}`}
              />
              <Stat
                icon={<Tag size={15} color={colors.primaryDark} />}
                label={
                  service.data.startingPrice != null
                    ? `From ${money(service.data.startingPrice, service.data.currency)}`
                    : 'Quotes on request'
                }
              />
            </View>
            <Button
              label="Request this service"
              icon={<FileText size={16} color={colors.white} />}
              onPress={requestService}
              fullWidth
            />
          </Card>

          <View style={styles.section}>
            <SectionHeader
              title="How it works"
              subtitle="A clear path from your request to a confirmed booking."
            />
            <Card variant="muted" style={styles.steps}>
              {STEPS.map((step, index) => (
                <View key={step.title} style={styles.step}>
                  <View style={[styles.stepNumber, { backgroundColor: colors.primarySoft }]}>
                    <Text style={[typography.caption, { color: colors.primaryDark, fontWeight: '700' }]}>
                      {index + 1}
                    </Text>
                  </View>
                  <View style={styles.stepText}>
                    <Text style={[typography.bodyStrong, { color: colors.text }]}>{step.title}</Text>
                    <Text style={[typography.small, { color: colors.textSecondary }]}>{step.body}</Text>
                  </View>
                </View>
              ))}
            </Card>
          </View>

          <View style={styles.section}>
            <SectionHeader
              title="Available professionals"
              subtitle={
                providerCount
                  ? `${providerCount} professional${providerCount === 1 ? '' : 's'} offer this service`
                  : 'Post a request and matching professionals will send quotes'
              }
            />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
              {SORTS.map((option) => (
                <Chip
                  key={option.value}
                  label={option.label}
                  selected={sort === option.value}
                  onPress={() => setSort(option.value)}
                />
              ))}
              <Chip
                label="Verified only"
                selected={verifiedOnly}
                onPress={() => setVerifiedOnly((value) => !value)}
              />
            </ScrollView>

            {providers.isError ? (
              <ErrorState
                message="Professionals could not be loaded. Check your connection and try again."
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
                title="No professionals listed yet"
                message="This service is in demand — post a request and let matching professionals come to you."
                actionLabel="Request this service"
                onAction={requestService}
              />
            )}
          </View>

          {relatedServices.length ? (
            <View style={styles.section}>
              <SectionHeader
                title="Related services"
                subtitle={`More in ${service.data.category?.name ?? 'this category'}`}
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
              <Text style={[typography.bodyStrong, { color: colors.text }]}>Flexible scheduling</Text>
              <Text style={[typography.small, { color: colors.textSecondary }]}>
                Choose your preferred date and time. Professionals reply with availability and quotes.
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
  heroIcon: { width: 44, height: 44, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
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
