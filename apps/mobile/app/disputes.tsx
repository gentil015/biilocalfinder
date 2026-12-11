import { useI18n } from '@/src/i18n';
import { useQuery } from '@tanstack/react-query';
import { Plus, Scale } from '@/src/components/icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Text } from '@/src/components/ui/Typography';
import { AppScreenHeader } from '@/src/components/ui/AppScreenHeader';
import { Badge } from '@/src/components/ui/Badges';
import { Button } from '@/src/components/ui/Button';
import { RoleGuardLoading } from '@/src/components/layout/RoleGuardLoading';
import { Card } from '@/src/components/ui/Card';
import { Screen } from '@/src/components/ui/Screen';
import { SegmentedControl } from '@/src/components/ui/SegmentedControl';
import { ListSkeleton } from '@/src/components/ui/Skeleton';
import { EmptyState, ErrorState } from '@/src/components/ui/States';
import { parityCustomerApi } from '@/src/services/api/endpoints/parity-customer';
import { useRoleGuard } from '@/src/hooks/useRoleGuard';
import { useTheme } from '@/src/theme/ThemeProvider';
import { spacing, typography } from '@/src/theme/metrics';
import { formatDate, humanize } from '@/src/utils/format';

type Filter = 'all' | 'open';

const OPEN_STATUSES = ['OPEN', 'RESPONDED', 'UNDER_REVIEW'];

function tone(status: string): 'warning' | 'success' | 'neutral' {
  if (OPEN_STATUSES.includes(status)) return 'warning';
  if (status === 'RESOLVED') return 'success';
  return 'neutral';
}

export default function DisputesScreen() {
  const { t } = useI18n();
  const { ready } = useRoleGuard(['CLIENT', 'PROVIDER']);
  const router = useRouter();
  const { colors } = useTheme();
  const [filter, setFilter] = useState<Filter>('all');
  const disputes = useQuery({ queryKey: ['disputes', 'mine'], queryFn: () => parityCustomerApi.myDisputes() });
  const all = disputes.data ?? [];
  const openCount = all.filter((dispute) => OPEN_STATUSES.includes(dispute.status)).length;
  const items = filter === 'open' ? all.filter((dispute) => OPEN_STATUSES.includes(dispute.status)) : all;

  if (!ready) return <RoleGuardLoading />;

  return (
    <Screen contentStyle={{ gap: spacing.lg }}>
      <AppScreenHeader
        title={t("ui.disputes")}
        eyebrow={t("ui.resolution-center")}
        subtitle={all.length ? `${openCount} open of ${all.length} total` : t("ui.structured-help-when-a-booking-goes-wrong")}
        action={
          <Button
            label={t("provider.requests.tab.new")}
            size="sm"
            variant="secondary"
            icon={<Plus size={14} color={colors.primaryDark} />}
            onPress={() => router.push('/disputes/new')}
          />
        }
      />
      <SegmentedControl<Filter>
        value={filter}
        onChange={setFilter}
        options={[
          { label: t("messaging.all"), value: 'all', count: all.length || undefined },
          { label: t("ui.open"), value: 'open', count: openCount || undefined },
        ]}
      />

      {disputes.isError ? (
        <ErrorState message={t("ui.disputes-could-not-be-loaded")} onRetry={() => void disputes.refetch()} />
      ) : disputes.isPending ? (
        <ListSkeleton rows={3} />
      ) : items.length ? (
        <View style={{ gap: spacing.sm }}>
          {items.map((dispute) => (
            <Card
              key={dispute.id}
              variant="elevated"
              onPress={() => router.push({ pathname: '/disputes/[id]', params: { id: dispute.id } })}
            >
              <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm }}>
                <View style={{ flex: 1, gap: 4 }}>
                  <Badge label={humanize(dispute.category)} />
                  <Text numberOfLines={2} style={[typography.bodyStrong, { color: colors.text }]}>
                    {dispute.reason}
                  </Text>
                  <Text style={[typography.caption, { color: colors.textMuted }]}>{t("ui.opened-2")} {formatDate(dispute.createdAt)}</Text>
                </View>
                <Badge label={humanize(dispute.status)} tone={tone(dispute.status)} />
              </View>
            </Card>
          ))}
        </View>
      ) : (
        <EmptyState
          icon={<Scale size={24} color={colors.primaryDark} />}
          title={filter === 'open' && all.length ? t("ui.no-open-disputes") : t("ui.no-disputes")}
          message={
            filter === 'open' && all.length
              ? t("ui.every-dispute-is-closed")
              : t("ui.if-a-booking-goes-wrong-open-a-dispute-to-st")
          }
          actionLabel={filter === 'open' && all.length ? t("messaging.showAll") : t("ui.open-a-dispute")}
          onAction={() => (filter === 'open' && all.length ? setFilter('all') : router.push('/disputes/new'))}
        />
      )}
    </Screen>
  );
}
