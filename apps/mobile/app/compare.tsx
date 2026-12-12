import { useI18n, type TranslationKey } from '@/src/i18n';
import { useQuery } from '@tanstack/react-query';
import { Scale } from '@/src/components/icons';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '@/src/components/ui/Typography';
import { AppScreenHeader } from '@/src/components/ui/AppScreenHeader';
import { AvailabilityDetails, Avatar, Badge } from '@/src/components/ui/Badges';
import { Button } from '@/src/components/ui/Button';
import { RoleGuardLoading } from '@/src/components/layout/RoleGuardLoading';
import { Card } from '@/src/components/ui/Card';
import { Screen } from '@/src/components/ui/Screen';
import { Skeleton } from '@/src/components/ui/Skeleton';
import { EmptyState, ErrorState } from '@/src/components/ui/States';
import { parityCustomerApi, type CompareProvider } from '@/src/services/api/endpoints/parity-customer';
import { useRoleGuard } from '@/src/hooks/useRoleGuard';
import { useTheme } from '@/src/theme/ThemeProvider';
import { spacing, typography } from '@/src/theme/metrics';
import { formatMoney } from '@/src/utils/format';
import { DEFAULT_CURRENCY } from '@/src/constants/config';

type CompareAvailability = NonNullable<CompareProvider['availability']> & { todayHours?: string | null };

const VERIFICATION_LABEL_KEY: Record<string, TranslationKey> = {
  UNVERIFIED: 'status.verification.unverified',
  PENDING: 'status.verification.pending',
  VERIFIED: 'status.verification.verified',
  REJECTED: 'status.verification.rejected',
  SUSPENDED: 'status.verification.suspended',
  EXPIRED: 'status.verification.expired',
};

const AVAILABILITY_LABEL_KEY: Record<string, TranslationKey> = {
  AVAILABLE: 'ui.available',
  BUSY: 'ui.busy',
  UNAVAILABLE: 'ui.unavailable',
};

type CompareRow = {
  key: string;
  labelKey: TranslationKey;
  render: (provider: CompareProvider, t: ReturnType<typeof useI18n>['t']) => ReactNode;
};

const ROWS: CompareRow[] = [
  {
    key: 'rating',
    labelKey: 'compare.rating',
    render: (provider, t) => (
      <CellText>
        {typeof provider.rating === 'number' && Number.isFinite(provider.rating) && provider.rating > 0
          ? `${provider.rating.toFixed(1)}${typeof provider.reviewCount === 'number' ? ` (${provider.reviewCount})` : ''}`
          : '—'}
      </CellText>
    ),
  },
  {
    key: 'reviews',
    labelKey: 'compare.reviews',
    render: (provider, t) => (
      <CellText>{typeof provider.reviewCount === 'number' ? String(provider.reviewCount) : '—'}</CellText>
    ),
  },
  {
    key: 'verifiedReviews',
    labelKey: 'compare.verifiedReviews',
    render: (provider, t) => (
      <CellText>{provider.verifiedReviewCount != null ? String(provider.verifiedReviewCount) : '—'}</CellText>
    ),
  },
  {
    key: 'responseRate',
    labelKey: 'compare.responseRate',
    render: (provider, t) => {
      const percentage = provider.responseRateSummary?.percentage;
      return <CellText>{percentage != null ? `${Math.round(percentage)}%` : '—'}</CellText>;
    },
  },
  {
    key: 'jobs',
    labelKey: 'compare.completedJobs',
    render: (provider, t) => (
      <CellText>{typeof provider.completedJobCount === 'number' ? String(provider.completedJobCount) : '—'}</CellText>
    ),
  },
  {
    key: 'experience',
    labelKey: 'compare.experience',
    render: (provider, t) => (
      <CellText>{typeof provider.yearsOfExperience === 'number' ? t('compare.years', { count: provider.yearsOfExperience }) : '—'}</CellText>
    ),
  },
  {
    key: 'verification',
    labelKey: 'compare.verification',
    render: (provider, t) => (
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
        <Badge
          label={t(VERIFICATION_LABEL_KEY[provider.verificationStatus ?? 'UNVERIFIED'] ?? 'status.verification.unverified')}
          tone={provider.verificationStatus === 'VERIFIED' ? 'success' : 'neutral'}
        />
        {provider.adminVerified ? <Badge label={t('compare.adminVerified')} tone="accent" /> : null}
      </View>
    ),
  },
  {
    key: 'price',
    labelKey: 'compare.startingPrice',
    render: (provider, t) => <CellText>{formatMoney(provider.startingPrice, provider.currency ?? DEFAULT_CURRENCY, t('common.priceOnRequest'))}</CellText>,
  },
  {
    key: 'availability',
    labelKey: 'compare.availability',
    render: (provider, t) => {
      const availability = provider.availability as CompareAvailability | null | undefined;
      const status = provider.availabilityStatus;
      return (
        <View style={styles.availabilityCell}>
          {status ? (
            <Badge
              label={t(AVAILABILITY_LABEL_KEY[status] ?? 'ui.unavailable')}
              tone={status === 'AVAILABLE' ? 'success' : status === 'BUSY' ? 'warning' : 'neutral'}
            />
          ) : null}
          <AvailabilityDetails
            nextAvailableLabel={availability?.nextAvailableLabel}
            todayHours={availability?.todayHours}
          />
        </View>
      );
    },
  },
];

function CellText({ children }: { children: ReactNode }) {
  const { colors } = useTheme();
  return <Text style={[typography.small, { color: colors.text }]}>{children}</Text>;
}

const browseRoute: Href = '/explore';

export default function CompareScreen() {
  const { t } = useI18n();
  const { ready } = useRoleGuard(['CLIENT', 'PROVIDER']);
  const params = useLocalSearchParams<{ ids?: string }>();
  const router = useRouter();
  const { colors, borderWidth } = useTheme();
  const ids = (typeof params.ids === 'string' ? params.ids : '')
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean);
  const comparison = useQuery({
    queryKey: ['compare', ids.join(',')],
    queryFn: () => parityCustomerApi.compareProviders(ids),
    enabled: ids.length >= 2,
  });

  if (!ready) return <RoleGuardLoading />;

  return (
    <Screen contentStyle={{ gap: spacing.lg }}>
      <AppScreenHeader
        title={t("ui.compare-providers")}
        eyebrow={t("ui.side-by-side")}
        subtitle={
          ids.length >= 2
            ? t('compare.selectedCount', { count: ids.length })
            : t('ui.choose-at-least-two-providers-2')
        }
      />

      {ids.length < 2 ? (
        <EmptyState
          icon={<Scale size={24} color={colors.primaryDark} />}
          title={t("ui.nothing-to-compare-yet")}
          message={t("ui.choose-at-least-two-providers")}
          actionLabel={t("messaging.browseProviders")}
          onAction={() => router.push(browseRoute)}
        />
      ) : comparison.isError ? (
        <ErrorState message={t("ui.comparison-could-not-be-loaded")} onRetry={() => void comparison.refetch()} />
      ) : comparison.isPending ? (
        <View style={{ gap: spacing.sm }}>
          <Skeleton height={64} />
          {ROWS.map((row) => (
            <Skeleton key={row.key} height={48} />
          ))}
        </View>
      ) : !comparison.data?.length ? (
        <EmptyState
          title={t("ui.no-providers-to-compare")}
          message={t("ui.one-of-these-providers-is")}
          actionLabel={t("messaging.browseProviders")}
          onAction={() => router.push(browseRoute)}
        />
      ) : (
        <View style={{ gap: spacing.md }}>
          <Text style={[typography.small, { color: colors.textMuted }]}>
            {comparison.data.length} {t("ui.providers-compared-scroll-sideways-to")}
          </Text>
          <ScrollView horizontal showsHorizontalScrollIndicator contentContainerStyle={styles.table}>
            <Card variant="muted" style={styles.tableCard}>
              <View style={[styles.row, { borderBottomColor: colors.border, borderBottomWidth: borderWidth.thin }]}>
                <View style={styles.labelCell}>
                  <Text style={[typography.caption, { color: colors.textMuted }]}>{t("provider.requests.eyebrow")}</Text>
                </View>
                {comparison.data.map((provider) => (
                  <PressableCell
                    key={provider.id}
                    label={`Open ${provider.businessName}`}
                    onPress={() => router.push({ pathname: '/provider/[id]', params: { id: provider.id } })}
                  >
                    <Avatar uri={provider.avatarUrl} name={provider.businessName} size={40} />
                    <View style={{ gap: 2, flex: 1 }}>
                      <Text style={[typography.bodyStrong, { color: colors.primaryDark }]} numberOfLines={2}>
                        {provider.businessName}
                      </Text>
                      {provider.city ? (
                        <Text style={[typography.caption, { color: colors.textMuted }]}>{provider.city}</Text>
                      ) : null}
                    </View>
                  </PressableCell>
                ))}
              </View>
              {ROWS.map((row) => (
                <View key={row.key} style={[styles.row, { borderBottomColor: colors.border, borderBottomWidth: borderWidth.thin }]}>
                  <View style={styles.labelCell}>
                    <Text style={[typography.caption, { color: colors.textSecondary }]}>{t(row.labelKey)}</Text>
                  </View>
                  {comparison.data.map((provider) => (
                    <View key={provider.id} style={styles.cell}>
                      {row.render(provider, t)}
                    </View>
                  ))}
                </View>
              ))}
            </Card>
          </ScrollView>
          <Button label={t("ui.browse-more-providers")} variant="secondary" onPress={() => router.push(browseRoute)} />
        </View>
      )}
    </Screen>
  );
}

function PressableCell({
  label,
  onPress,
  children,
}: {
  label: string;
  onPress: () => void;
  children: ReactNode;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.cell, styles.cellContent, pressed && styles.pressed]}
    >
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  table: { gap: 0 },
  tableCard: { padding: 0, gap: 0 },
  row: { flexDirection: 'row' },
  labelCell: { width: 116, padding: 12, justifyContent: 'center' },
  cell: { width: 190, minHeight: 56, padding: 12, justifyContent: 'center', gap: 6 },
  cellContent: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  availabilityCell: { gap: spacing.xs },
  pressed: { opacity: 0.75 },
});
