import { useI18n } from '@/src/i18n';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { MessageSquareReply, Star } from '@/src/components/icons';
import { useState } from 'react';
import { View } from 'react-native';
import { PastClientInvites } from '@/src/components/domain/PastClientInvites';
import { ReviewCard } from '@/src/components/domain/ReviewCard';
import { AppScreenHeader } from '@/src/components/ui/AppScreenHeader';
import { Badge } from '@/src/components/ui/Badges';
import { Button } from '@/src/components/ui/Button';
import { Card, SectionHeader } from '@/src/components/ui/Card';
import { Input } from '@/src/components/ui/Input';
import { Notice, type NoticeTone } from '@/src/components/ui/Notice';
import { Screen } from '@/src/components/ui/Screen';
import { RoleGuardLoading } from '@/src/components/layout/RoleGuardLoading';
import { Skeleton } from '@/src/components/ui/Skeleton';
import { EmptyState, ErrorState } from '@/src/components/ui/States';
import { useToast } from '@/src/components/ui/Toast';
import { useRoleGuard } from '@/src/hooks/useRoleGuard';
import { queryKeys, useInboxReviews } from '@/src/hooks/queries';
import { providerApi } from '@/src/services/api/endpoints/provider';
import { toApiError } from '@/src/services/api/errors';
import { useTheme } from '@/src/theme/ThemeProvider';
import { spacing } from '@/src/theme/metrics';

export default function ReviewsScreen() {
  const { t } = useI18n();
  const { ready } = useRoleGuard(['PROVIDER']);
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const { colors } = useTheme();
  const reviews = useInboxReviews();
  const [responses, setResponses] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<{ message: string; tone: NoticeTone } | null>(null);

  const respond = useMutation({
    mutationFn: ({ id, text }: { id: string; text: string }) => providerApi.respondToReview(id, text),
    onSuccess: async (_review, variables) => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.inboxReviews });
      setResponses((current) => {
        const next = { ...current };
        delete next[variables.id];
        return next;
      });
      setNotice({ message: t("ui.response-published"), tone: 'success' });
      showToast(t("ui.response-published"), 'success');
    },
    onError: (error) => setNotice({ message: toApiError(error).message, tone: 'error' }),
  });

  if (!ready) return <RoleGuardLoading />;

  return (
    <Screen contentStyle={{ gap: spacing.lg }}>
      <AppScreenHeader
        title={t("ui.reviews")}
        eyebrow={t("ui.reputation")}
        subtitle={reviews.data?.unanswered ? `${reviews.data.unanswered} waiting for a response` : t("ui.client-feedback-on-completed-bookings")}
        action={
          reviews.data?.unanswered ? (
            <Badge label={`${reviews.data.unanswered} to answer`} tone="warning" />
          ) : undefined
        }
      />
      <Notice message={notice?.message ?? null} tone={notice?.tone} />
      <PastClientInvites />
      {reviews.isError ? (
        <ErrorState message={t("ui.reviews-could-not-be-loaded")} onRetry={() => void reviews.refetch()} />
      ) : reviews.isPending ? (
        <View style={{ gap: spacing.md }}>
          <Skeleton height={160} />
          <Skeleton height={160} />
        </View>
      ) : reviews.data?.items.length ? (
        <View style={{ gap: spacing.lg }}>
          <SectionHeader title={t("ui.latest-reviews")} subtitle={t("ui.public-responses-appear-under-the")} />
          {reviews.data.items.map((review) => (
            <View key={review.id} style={{ gap: spacing.sm }}>
              <ReviewCard review={review} />
              {!review.response ? (
                <Card>
                  <Input
                    label={t("ui.public-response")}
                    value={responses[review.id] ?? ''}
                    onChangeText={(text) => setResponses((current) => ({ ...current, [review.id]: text }))}
                    placeholder={t("ui.thank-the-client-and-add")}
                    multiline
                    numberOfLines={3}
                  />
                  <Button
                    label={t("ui.publish-response")}
                    size="sm"
                    icon={<MessageSquareReply size={14} color={colors.textOnPrimary} />}
                    loading={respond.isPending && respond.variables?.id === review.id}
                    disabled={!responses[review.id]?.trim()}
                    onPress={() => {
                      const text = responses[review.id]?.trim();
                      if (!text) return;
                      setNotice(null);
                      respond.mutate({ id: review.id, text });
                    }}
                  />
                </Card>
              ) : null}
            </View>
          ))}
        </View>
      ) : (
        <EmptyState
          icon={<Star size={24} color={colors.primary} />}
          title={t("ui.no-reviews-yet")}
          message={t("ui.completed-bookings-can-be-reviewed")}
        />
      )}
    </Screen>
  );
}
