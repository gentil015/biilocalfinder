import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { RequestCard } from '@/src/components/domain/RequestCard';
import { Button } from '@/src/components/ui/Button';
import { Chip } from '@/src/components/ui/Chip';
import { ConfirmDialog } from '@/src/components/ui/ConfirmDialog';
import { Notice } from '@/src/components/ui/Notice';
import { Screen } from '@/src/components/ui/Screen';
import { ListSkeleton } from '@/src/components/ui/Skeleton';
import { ErrorState } from '@/src/components/ui/States';
import { Text } from '@/src/components/ui/Typography';
import { queryKeys, useIncomingRequests } from '@/src/hooks/queries';
import { useI18n, type TranslationKey } from '@/src/i18n';
import { requestsApi } from '@/src/services/api/endpoints/requests';
import { toApiError } from '@/src/services/api/errors';
import { useTheme } from '@/src/theme/ThemeProvider';
import { spacing, typography } from '@/src/theme/metrics';
import type { ServiceRequestItem } from '@/src/types/api';
import { REQUEST_STAGES, requestStage, type RequestStage } from '@/src/utils/request-stage';

const LABEL: Record<RequestStage, TranslationKey> = {
  new: 'core.new',
  offered: 'core.offerSent',
  agreed: 'core.agreed',
  past: 'core.past',
};
const EMPTY: Record<RequestStage, TranslationKey> = {
  new: 'core.noNew',
  offered: 'core.noOffers',
  agreed: 'core.noAgreed',
  past: 'core.noPast',
};

export default function ProviderRequestsScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { t } = useI18n();
  const { colors } = useTheme();
  const requests = useIncomingRequests();
  const [stage, setStage] = useState<RequestStage>('new');
  const [skipping, setSkipping] = useState<ServiceRequestItem | null>(null);

  const skip = useMutation({
    mutationFn: (id: string) => requestsApi.decline(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.incomingRequests }),
    onSettled: () => setSkipping(null),
  });

  const all = requests.data ?? [];
  const visible = all.filter((request) => requestStage(request) === stage);

  const open = (request: ServiceRequestItem) =>
    request.booking
      ? router.push({ pathname: '/booking/[id]', params: { id: request.booking.id } })
      : router.push({ pathname: '/provider/request/[id]', params: { id: request.id } });

  return (
    <Screen
      contentStyle={styles.screen}
      refreshControl={
        <RefreshControl refreshing={requests.isRefetching} onRefresh={() => void requests.refetch()} tintColor={colors.primary} />
      }
    >
      <View style={styles.heading}>
        <Text accessibilityRole="header" style={[typography.h1, { color: colors.text }]}>{t('core.requests')}</Text>
        <Text style={[typography.small, { color: colors.textSecondary }]}>{t('core.requestsHint')}</Text>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {REQUEST_STAGES.map((option) => {
          const count = all.filter((request) => requestStage(request) === option).length;
          return (
            <Chip
              key={option}
              label={count > 0 ? `${t(LABEL[option])} (${count})` : t(LABEL[option])}
              selected={stage === option}
              onPress={() => setStage(option)}
            />
          );
        })}
      </ScrollView>

      {skip.isError ? <Notice message={toApiError(skip.error).message} tone="error" /> : null}
      {requests.isError ? (
        <ErrorState message={t('core.loadError')} onRetry={() => void requests.refetch()} />
      ) : requests.isLoading ? (
        <ListSkeleton rows={3} />
      ) : visible.length === 0 ? (
        <Text style={[typography.body, styles.empty, { color: colors.textMuted }]}>{t(EMPTY[stage])}</Text>
      ) : (
        visible.map((request) => (
          <RequestCard
            key={request.id}
            request={request}
            onPress={() => open(request)}
            action={
              <View style={styles.actions}>
                <Button
                  label={t(stage === 'new' ? 'core.sendPrice' : request.booking ? 'core.openBooking' : 'core.viewOffer')}
                  variant={stage === 'new' ? 'primary' : 'secondary'}
                  size="sm"
                  style={styles.action}
                  onPress={() => open(request)}
                />
                {request.conversationId && stage !== 'past' ? (
                  <Button
                    label={t('core.message')}
                    variant="secondary"
                    size="sm"
                    style={styles.action}
                    onPress={() => router.push({ pathname: '/messages/[id]', params: { id: request.conversationId! } })}
                  />
                ) : null}
                {stage === 'new' ? (
                  <Button label={t('core.skip')} variant="ghost" size="sm" onPress={() => setSkipping(request)} />
                ) : null}
              </View>
            }
          />
        ))
      )}

      <ConfirmDialog
        visible={skipping !== null}
        title={t('core.skipTitle')}
        message={t('core.skipBody')}
        confirmLabel={t('core.skipConfirm')}
        onConfirm={() => skipping && skip.mutate(skipping.id)}
        onCancel={() => setSkipping(null)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: { gap: spacing.lg, paddingBottom: spacing.xxxl },
  heading: { gap: spacing.xs },
  chips: { gap: spacing.sm },
  empty: { textAlign: 'center', paddingVertical: spacing.xxl },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  action: { flexGrow: 1 },
});
