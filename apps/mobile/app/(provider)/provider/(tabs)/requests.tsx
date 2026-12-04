import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { RefreshCw } from '@/src/components/icons';
import { useState } from 'react';
import { Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { Text } from '@/src/components/ui/Typography';
import { RequestCard } from '@/src/components/domain/RequestCard';
import { AppScreenHeader } from '@/src/components/ui/AppScreenHeader';
import { Button } from '@/src/components/ui/Button';
import { Card, SectionHeader } from '@/src/components/ui/Card';
import { IconButton } from '@/src/components/ui/IconButton';
import { Notice, type NoticeTone } from '@/src/components/ui/Notice';
import { Screen } from '@/src/components/ui/Screen';
import { ListSkeleton } from '@/src/components/ui/Skeleton';
import { EmptyState, ErrorState } from '@/src/components/ui/States';
import { queryKeys, useIncomingRequests } from '@/src/hooks/queries';
import { useI18n, type TranslationKey } from '@/src/i18n';
import { requestsApi } from '@/src/services/api/endpoints/requests';
import { toApiError } from '@/src/services/api/errors';
import { useTheme } from '@/src/theme/ThemeProvider';
import { spacing } from '@/src/theme/metrics';
import type { ServiceRequestItem } from '@/src/types/api';

type RequestSection = 'new' | 'reviewing' | 'conversations' | 'confirmed' | 'completed';

const SECTIONS: RequestSection[] = ['new', 'reviewing', 'conversations', 'confirmed', 'completed'];

const SECTION_TITLES: Record<RequestSection, TranslationKey> = {
  new: 'provider.requests.section.new',
  reviewing: 'provider.requests.section.reviewing',
  conversations: 'provider.requests.section.conversations',
  confirmed: 'provider.requests.section.confirmed',
  completed: 'provider.requests.section.completed',
};

const SECTION_EMPTY: Record<RequestSection, TranslationKey> = {
  new: 'provider.requests.section.new.empty',
  reviewing: 'provider.requests.section.reviewing.empty',
  conversations: 'provider.requests.section.conversations.empty',
  confirmed: 'provider.requests.section.confirmed.empty',
  completed: 'provider.requests.section.completed.empty',
};

function sectionFor(request: ServiceRequestItem): RequestSection {
  const status = request.status;
  const bookingStatus = request.booking?.status;
  const quotes = request.quotes ?? [];

  if (
    bookingStatus === 'COMPLETED' ||
    bookingStatus === 'CANCELLED' ||
    status === 'CANCELLED' ||
    status === 'EXPIRED'
  ) {
    return 'completed';
  }
  if (request.booking || status === 'ACCEPTED' || status === 'BOOKED' || quotes.some((quote) => quote.status === 'ACCEPTED')) {
    return 'confirmed';
  }
  if (status === 'NEGOTIATING' || quotes.some((quote) => quote.status !== 'PENDING')) {
    return 'conversations';
  }
  if (status === 'QUOTED' || quotes.length > 0) {
    return 'reviewing';
  }
  return 'new';
}

export default function ProviderRequestsScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { t } = useI18n();
  const { colors, spacing, radius, typography, borderWidth, elevation, hit, layout } = useTheme();
  const [removedIds, setRemovedIds] = useState<string[]>([]);
  const [notice, setNotice] = useState<{ message: string; tone: NoticeTone } | null>(null);
  const [actionError, setActionError] = useState<{ id: string; message: string } | null>(null);
  const requests = useIncomingRequests();
  const items = (requests.data ?? []).filter((request) => !removedIds.includes(request.id));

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
  const emptyCardStyle = [
    {
      backgroundColor: colors.surfaceAlt,
      borderColor: colors.border,
      borderWidth: borderWidth.thin,
      borderRadius: radius.lg,
    },
    elevation.subtle,
  ];

  return (
    <Screen
      refreshControl={
        <RefreshControl
          refreshing={requests.isFetching}
          onRefresh={() => void requests.refetch()}
          tintColor={colors.primary}
        />
      }
      contentStyle={{ gap: spacing.lg, paddingBottom: spacing.xxl, maxWidth: layout.maxContentWidth, width: '100%' }}
    >
      <AppScreenHeader
        eyebrow={t('provider.requests.eyebrow')}
        title={t('provider.requests.title')}
        subtitle={t('provider.requests.description')}
        back={false}
        large
        action={
          <IconButton
            icon={<RefreshCw size={19} />}
            label={t('provider.requests.refresh')}
            size={hit.min}
            onPress={() => void requests.refetch()}
            disabled={requests.isFetching}
          />
        }
      />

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
        <View style={{ gap: spacing.xxl }}>
          {SECTIONS.map((section) => {
            const sectionItems = items.filter((request) => sectionFor(request) === section);
            return (
              <View key={section} style={{ gap: spacing.md }}>
                <SectionHeader title={t(SECTION_TITLES[section])} />
                {sectionItems.length ? (
                  <View style={{ gap: spacing.md }}>
                    {sectionItems.map((request) => (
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
                    <EmptyState title={t(SECTION_EMPTY[section])} message={t('provider.requests.emptyBody')} />
                  </Card>
                )}
              </View>
            );
          })}
        </View>
      )}

      <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/provider/services' })} style={styles.footer}>
        <Text style={[typography.caption, { color: colors.textMuted }]}>{t('provider.requests.manageServices')}</Text>
        <Text style={[typography.small, { color: colors.primaryDark }]}>{t('provider.requests.manageServicesAction')} →</Text>
      </Pressable>
    </Screen>
  );
}

const styles = StyleSheet.create({
  actionGroup: { gap: spacing.xs },
  actionRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  actionButton: { flexGrow: 1, flexBasis: 120 },
  footer: { alignItems: 'center', gap: 4, paddingVertical: 4 },
});
