import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { RefreshCw } from '@/src/components/icons';
import { useState } from 'react';
import { Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { Text } from '@/src/components/ui/Typography';
import { RequestCard } from '@/src/components/domain/RequestCard';
import { Button } from '@/src/components/ui/Button';
import { Card, SectionHeader } from '@/src/components/ui/Card';
import { HeroIconButton, HeroStat, HeroStats, ProviderHero } from '@/src/components/layout/ProviderHero';
import { Notice, type NoticeTone } from '@/src/components/ui/Notice';
import { Screen } from '@/src/components/ui/Screen';
import { SegmentedControl } from '@/src/components/ui/SegmentedControl';
import { ListSkeleton } from '@/src/components/ui/Skeleton';
import { EmptyState, ErrorState } from '@/src/components/ui/States';
import { queryKeys, useIncomingRequests } from '@/src/hooks/queries';
import { useI18n, type TranslationKey } from '@/src/i18n';
import { requestsApi } from '@/src/services/api/endpoints/requests';
import { toApiError } from '@/src/services/api/errors';
import { useTheme } from '@/src/theme/ThemeProvider';
import { borderWidth, radius, spacing, typography } from '@/src/theme/metrics';
import type { ServiceRequestItem } from '@/src/types/api';

type RequestGroup = 'new' | 'active' | 'confirmed' | 'history';

const GROUPS: RequestGroup[] = ['new', 'active', 'confirmed', 'history'];

const GROUP_LABEL: Record<RequestGroup, TranslationKey> = {
  new: 'provider.requests.tab.new',
  active: 'provider.requests.tab.active',
  confirmed: 'provider.requests.tab.confirmed',
  history: 'provider.requests.tab.history',
};

const GROUP_EMPTY: Record<RequestGroup, TranslationKey> = {
  new: 'provider.requests.section.new.empty',
  active: 'provider.requests.section.conversations.empty',
  confirmed: 'provider.requests.section.confirmed.empty',
  history: 'provider.requests.section.completed.empty',
};

function groupFor(request: ServiceRequestItem): RequestGroup {
  const status = request.status;
  const bookingStatus = request.booking?.status;
  const quotes = request.quotes ?? [];

  if (
    bookingStatus === 'COMPLETED' ||
    bookingStatus === 'CANCELLED' ||
    status === 'CANCELLED' ||
    status === 'EXPIRED'
  ) {
    return 'history';
  }
  if (request.booking || status === 'ACCEPTED' || status === 'BOOKED' || quotes.some((quote) => quote.status === 'ACCEPTED')) {
    return 'confirmed';
  }
  if (status === 'QUOTED' || status === 'NEGOTIATING' || quotes.length > 0) {
    return 'active';
  }
  return 'new';
}

export default function ProviderRequestsScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { t } = useI18n();
  const { colors, spacing, radius, typography, borderWidth } = useTheme();
  const [tab, setTab] = useState<RequestGroup>('new');
  const [removedIds, setRemovedIds] = useState<string[]>([]);
  const [notice, setNotice] = useState<{ message: string; tone: NoticeTone } | null>(null);
  const [actionError, setActionError] = useState<{ id: string; message: string } | null>(null);
  const requests = useIncomingRequests();
  const items = (requests.data ?? []).filter((request) => !removedIds.includes(request.id));
  const groups = GROUPS.reduce(
    (result, group) => {
      result[group] = items.filter((request) => groupFor(request) === group);
      return result;
    },
    {} as Record<RequestGroup, ServiceRequestItem[]>,
  );

  const decline = useMutation({
    mutationFn: (id: string) => requestsApi.decline(id),
    onSuccess: async (_result, id) => {
      setRemovedIds((current) => [...current, id]);
      setActionError(null);
      setNotice({ message: t('requestActions.declined'), tone: 'success' });
      await queryClient.invalidateQueries({ queryKey: queryKeys.incomingRequests });
    },
    onError: (error, id) => {
      setNotice(null);
      setActionError({ id, message: toApiError(error).message || t('requestActions.error') });
    },
  });

  const decliningId = decline.isPending ? decline.variables : undefined;
  const emptyCardStyle = {
    backgroundColor: colors.surfaceAlt,
    borderColor: colors.border,
    borderWidth: borderWidth.thin,
    borderRadius: radius.lg,
  };

  return (
    <Screen
      padded={false}
      refreshControl={
        <RefreshControl
          refreshing={requests.isFetching}
          onRefresh={() => void requests.refetch()}
          tintColor={colors.primary}
        />
      }
      contentStyle={{ paddingBottom: spacing.xxxl }}
    >
      <ProviderHero
        eyebrow={t('provider.requests.eyebrow')}
        title={t('provider.requests.title')}
        subtitle={t('provider.requests.description')}
        action={
          <HeroIconButton
            icon={<RefreshCw size={20} color={colors.white} />}
            label={t('provider.requests.refresh')}
            onPress={() => void requests.refetch()}
            disabled={requests.isFetching}
          />
        }
      >
        <HeroStats>
          <HeroStat value={groups.new.length} label={t('provider.requests.tab.new')} />
          <HeroStat value={groups.active.length} label={t('provider.requests.tab.active')} />
          <HeroStat value={groups.confirmed.length} label={t('provider.requests.tab.confirmed')} />
        </HeroStats>
      </ProviderHero>

      <View style={styles.body}>
        <Notice message={notice?.message ?? null} tone={notice?.tone ?? 'info'} />

        {requests.isError ? (
          <ErrorState message={t('provider.requests.error')} onRetry={() => void requests.refetch()} />
        ) : requests.isLoading ? (
          <ListSkeleton rows={4} />
        ) : items.length === 0 ? (
          <Card variant="muted" style={emptyCardStyle}>
            <EmptyState title={t('provider.requests.title')} message={t('provider.requests.emptyBody')} />
          </Card>
        ) : (
          <>
            <SegmentedControl
              options={GROUPS.map((group) => ({
                label: t(GROUP_LABEL[group]),
                value: group,
                count: groups[group].length,
              }))}
              value={tab}
              onChange={setTab}
            />

            {groups[tab].length ? (
              <View style={{ gap: spacing.md }}>
                <SectionHeader title={t(GROUP_LABEL[tab])} subtitle={t('provider.requests.description')} />
                {groups[tab].map((request) => (
                  <RequestCard
                    key={request.id}
                    request={request}
                    onPress={() => router.push({ pathname: '/provider/request/[id]', params: { id: request.id } })}
                    action={
                      <View style={styles.actionGroup}>
                        <View style={styles.actionRow}>
                          <Button
                            label={t('requestActions.accept')}
                            size="sm"
                            style={styles.actionButton}
                            onPress={() => router.push({ pathname: '/provider/request/[id]', params: { id: request.id } })}
                          />
                          <Button
                            label={t('requestActions.discuss')}
                            size="sm"
                            variant="secondary"
                            style={styles.actionButton}
                            onPress={() => router.push('/messages')}
                          />
                          <Button
                            label={decliningId === request.id ? t('requestActions.declining') : t('requestActions.cantHelp')}
                            size="sm"
                            variant="ghost"
                            style={styles.actionButton}
                            loading={decliningId === request.id}
                            disabled={Boolean(decliningId)}
                            onPress={() => {
                              setNotice(null);
                              setActionError(null);
                              decline.mutate(request.id);
                            }}
                          />
                        </View>
                        {actionError?.id === request.id ? <Notice message={actionError.message} tone="error" /> : null}
                      </View>
                    }
                  />
                ))}
              </View>
            ) : (
              <Card variant="muted" style={emptyCardStyle}>
                <EmptyState title={t(GROUP_LABEL[tab])} message={t(GROUP_EMPTY[tab])} />
              </Card>
            )}
          </>
        )}

        <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/provider/services' })} style={styles.footer}>
          <Text style={[typography.caption, { color: colors.textMuted }]}>{t('provider.requests.manageServices')}</Text>
          <Text style={[typography.small, { color: colors.primaryDark }]}>{t('provider.requests.manageServicesAction')} →</Text>
        </Pressable>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: spacing.lg, paddingTop: spacing.xl, gap: spacing.lg },
  actionGroup: { gap: spacing.xs },
  actionRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  actionButton: { flexGrow: 1, flexBasis: 120 },
  footer: { alignItems: 'center', gap: 4, paddingVertical: 4 },
});
