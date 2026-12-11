import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Image as ExpoImage } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import {
  CalendarDays,
  Check,
  ChevronRight,
  CircleCheck,
  Clock3,
  CreditCard,
  Flag,
  ImagePlus,
  MessageCircle,
  Sparkles,
  Star,
  X,
} from '@/src/components/icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState, type ReactNode } from 'react';
import { Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { Text } from '@/src/components/ui/Typography';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Avatar } from '@/src/components/ui/Badges';
import { AppScreenHeader } from '@/src/components/ui/AppScreenHeader';
import { Button } from '@/src/components/ui/Button';
import { Card, SectionHeader } from '@/src/components/ui/Card';
import { FormInput } from '@/src/components/ui/FormInput';
import { Notice } from '@/src/components/ui/Notice';
import { Screen } from '@/src/components/ui/Screen';
import { ErrorState } from '@/src/components/ui/States';
import { filesApi } from '@/src/services/api/endpoints/files';
import { messagingApi } from '@/src/services/api/endpoints/messaging';
import { requestsApi } from '@/src/services/api/endpoints/requests';
import { toApiError } from '@/src/services/api/errors';
import { BOOKING_JOURNEY_STEPS, bookingJourneyStep } from '@/src/utils/booking-journey';
import { useI18n, type TranslationKey } from '@/src/i18n';
import { useMoneyLabel } from '@/src/components/domain/Pricing';
import { useTheme } from '@/src/theme/ThemeProvider';
import { radius, spacing, typography } from '@/src/theme/metrics';
import { formatBusinessName, formatDate, formatDisplayName, formatServiceTitle, formatTime } from '@/src/utils/format';

type ReviewValues = {
  rating: string;
  qualityRating?: string;
  communicationRating?: string;
  professionalismRating?: string;
  valueRating?: string;
  comment?: string;
};

const bookingStatusKeys: Record<string, TranslationKey> = {
  REQUESTED: 'booking.statusPending',
  QUOTED: 'booking.statusPending',
  NEGOTIATING: 'booking.statusPending',
  ACCEPTED: 'booking.statusAccepted',
  CONFIRMED: 'booking.statusConfirmed',
  IN_PROGRESS: 'booking.statusInProgress',
  COMPLETED: 'booking.statusCompleted',
  CANCELLED: 'booking.statusCancelled',
  DISPUTED: 'booking.statusDisputed',
  EXPIRED: 'booking.statusExpired',
};

const SUB_RATINGS = [
  { field: 'qualityRating', label: 'booking.review.quality' },
  { field: 'communicationRating', label: 'booking.review.communication' },
  { field: 'professionalismRating', label: 'booking.review.professionalism' },
  { field: 'valueRating', label: 'booking.review.value' },
] as const;

function StarInput({ value, onChange, label }: { value: number; onChange: (n: number) => void; label: string }) {
  const { colors } = useTheme();
  const { t } = useI18n();
  return (
    <View style={styles.starInput}>
      <View style={styles.starInputHeader}>
        <Text style={[typography.bodyStrong, { color: colors.text }]}>{label}</Text>
        <Text style={[typography.caption, { color: colors.textMuted }]}>{value ? `${value} / 5` : t('booking.review.notSelected')}</Text>
      </View>
      <View style={styles.starRow}>
        {[1, 2, 3, 4, 5].map((n) => (
          <Pressable
            key={n}
            accessibilityRole="button"
            accessibilityLabel={t('booking.review.starAccessibility', { label, count: n })}
            onPress={() => onChange(n)}
            style={styles.starHit}
          >
            <Star size={30} color={n <= value ? colors.gold : colors.borderStrong} fill={n <= value ? colors.gold : 'transparent'} />
          </Pressable>
        ))}
      </View>
    </View>
  );
}

function DetailRow({ label, value, icon, mono = false }: { label: string; value: string; icon?: ReactNode; mono?: boolean }) {
  const { colors } = useTheme();
  return (
    <View style={styles.detailRow}>
      <View style={styles.detailLabel}>
        {icon}
        <Text style={[typography.caption, { color: colors.textMuted }]}>{label}</Text>
      </View>
      <Text
        style={[typography.body, { color: colors.text, flex: 1, textAlign: 'right', fontFamily: mono ? 'monospace' : undefined }]}
        numberOfLines={mono ? 1 : 3}
        selectable={mono}
      >
        {value}
      </Text>
    </View>
  );
}

export default function BookingDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { colors } = useTheme();
  const { t } = useI18n();
  const money = useMoneyLabel();
  const [notice, setNotice] = useState<{ text: string; tone: 'success' | 'error' | 'info' } | null>(null);
  const [reviewPhotos, setReviewPhotos] = useState<Array<{ storageKey: string; url: string; uploading?: boolean }>>([]);
  const booking = useQuery({ queryKey: ['booking', id], queryFn: () => requestsApi.booking(id!) });
  const reviewState = useQuery({ queryKey: ['booking-review', id], queryFn: () => requestsApi.bookingReview(id!) });
  const reviewSchema = useMemo(
    () =>
      z.object({
        rating: z
          .string()
          .min(1, t('booking.review.chooseRating'))
          .refine((value) => Number(value) >= 1 && Number(value) <= 5, t('booking.review.chooseRating')),
        qualityRating: z.string().optional(),
        communicationRating: z.string().optional(),
        professionalismRating: z.string().optional(),
        valueRating: z.string().optional(),
        comment: z.string().max(2000).optional(),
      }),
    [t],
  );
  const { control, handleSubmit, setValue, watch } = useForm<ReviewValues>({
    resolver: zodResolver(reviewSchema),
    defaultValues: { rating: '', qualityRating: '', communicationRating: '', professionalismRating: '', valueRating: '', comment: '' },
  });
  const ratingValue = Number(watch('rating') || 0);

  const uploadReviewPhotos = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: true, selectionLimit: 5, quality: 0.7 });
    if (result.canceled) return;
    for (const asset of result.assets.slice(0, 5 - reviewPhotos.length)) {
      const temp = `${Date.now()}-${Math.random()}`;
      setReviewPhotos((c) => [...c, { storageKey: temp, url: asset.uri, uploading: true }]);
      try {
        const uploaded = await filesApi.uploadReviewPhoto(asset);
        setReviewPhotos((c) => c.map((p) => p.storageKey === temp ? { storageKey: uploaded.storageKey, url: uploaded.url } : p));
      } catch (error) {
        setReviewPhotos((c) => c.filter((p) => p.storageKey !== temp));
        setNotice({ text: toApiError(error).message, tone: 'error' });
      }
    }
  };

  const statusMutation = useMutation({
    mutationFn: (status: string) => requestsApi.updateBookingStatus(id!, status),
    onSuccess: async (_data, status) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['booking', id] }),
        queryClient.invalidateQueries({ queryKey: ['bookings'] }),
        queryClient.invalidateQueries({ queryKey: ['negotiation', id] }),
      ]);
      setNotice({ text: status === 'CONFIRMED' ? t('pricing.bookingConfirmed') : t('booking.statusUpdated'), tone: 'success' });
    },
    onError: (error) => setNotice({ text: toApiError(error).message, tone: 'error' }),
  });

  const messageMutation = useMutation({
    mutationFn: (providerId: string) => messagingApi.createConversation(providerId),
    onSuccess: (conversation) => router.push({ pathname: '/messages/[id]', params: { id: conversation.id } }),
    onError: (error) => setNotice({ text: toApiError(error).message, tone: 'error' }),
  });

  const reviewMutation = useMutation({
    mutationFn: (values: ReviewValues) =>
      requestsApi.createReview(id!, {
        rating: Number(values.rating),
        qualityRating: values.qualityRating ? Number(values.qualityRating) : undefined,
        communicationRating: values.communicationRating ? Number(values.communicationRating) : undefined,
        professionalismRating: values.professionalismRating ? Number(values.professionalismRating) : undefined,
        valueRating: values.valueRating ? Number(values.valueRating) : undefined,
        comment: values.comment || undefined,
        photoKeys: reviewPhotos.length ? reviewPhotos.map((photo) => photo.storageKey) : undefined,
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['booking-review', id] });
      setNotice({ text: t('booking.reviewThanks'), tone: 'success' });
    },
    onError: (error) => setNotice({ text: toApiError(error).message, tone: 'error' }),
  });

  const refresh = async () => {
    await Promise.all([booking.refetch(), reviewState.refetch()]);
  };

  if (booking.isLoading) {
    return (
      <Screen>
        <AppScreenHeader title={t('booking.title')} />
        <Text style={[typography.body, { color: colors.textMuted }]}>{t('booking.loading')}</Text>
      </Screen>
    );
  }
  if (booking.isError || !booking.data) {
    return (
      <Screen>
        <AppScreenHeader title={t('booking.title')} />
        <ErrorState message={t('booking.notFound')} onRetry={() => void booking.refetch()} />
      </Screen>
    );
  }

  const data = booking.data;
  const isProvider = data.viewerRole === 'PROVIDER';
  const history = [...((data.statusHistory ?? []) as Array<{ fromStatus?: string; status?: string; toStatus?: string; note?: string | null; createdAt: string }>)].reverse();
  const assignedUser = data.assignedMembership?.user;
  const assignedName = formatDisplayName([assignedUser?.firstName, assignedUser?.lastName].filter(Boolean).join(' '));
  const counterpartName = isProvider
    ? formatDisplayName([data.client?.firstName, data.client?.lastName].filter(Boolean).join(' ') || t('booking.client'))
    : formatBusinessName(data.provider?.businessName ?? t('booking.provider'));
  const requestTitle = formatServiceTitle(data.request?.title ?? t('booking.fallbackTitle'));
  const counterpartAvatar = isProvider ? data.client?.avatarUrl : data.provider?.avatarUrl;
  const currentStep = bookingJourneyStep(data.status);
  const statusCopyKey = (status: string): TranslationKey => {
    if (status in bookingStatusKeys) return bookingStatusKeys[status];
    return 'booking.statusPending';
  };
  const guidance: { title: string; detail: string } = (() => {
    switch (data.status) {
      case 'ACCEPTED':
        return { title: t('booking.guideAcceptedTitle'), detail: t('booking.guideAcceptedBody') };
      case 'CONFIRMED':
        return { title: t('booking.guideConfirmedTitle'), detail: t('booking.guideConfirmedBody') };
      case 'IN_PROGRESS':
        return { title: t('booking.guideInProgressTitle'), detail: t('booking.guideInProgressBody') };
      case 'COMPLETED':
        return { title: t('booking.guideCompletedTitle'), detail: t('booking.guideCompletedBody') };
      case 'CANCELLED':
        return { title: t('booking.guideCancelledTitle'), detail: t('booking.guideCancelledBody') };
      default:
        return { title: t('booking.guideDefaultTitle'), detail: t('booking.guideDefaultBody') };
    }
  })();
  const scheduledLabel = data.scheduledAt
    ? `${formatDate(data.scheduledAt)} · ${formatTime(data.scheduledAt) || t('booking.timeTbc')}`
    : formatDate(data.createdAt);
  const contactLabel = [data.contact?.phone, data.contact?.email].filter(Boolean).join(' · ');
  const agreedPriceLabel = money(
    data.agreement?.finalPrice ?? data.agreedPrice ?? null,
    data.agreement?.currency ?? data.currency ?? null,
  );

  return (
    <Screen
      refreshControl={
        <RefreshControl
          refreshing={booking.isFetching && !booking.isLoading}
          onRefresh={() => void refresh()}
          tintColor={colors.primary}
        />
      }
      contentStyle={styles.content}
    >
      <AppScreenHeader title={t('booking.detailsTitle')} subtitle={requestTitle} />

      <View style={[styles.hero, { backgroundColor: colors.primary }]}>
        <View style={styles.heroTop}>
          <Text style={[typography.eyebrow, { color: colors.gold }]}>{t('booking.heroEyebrow')}</Text>
          <View style={[styles.heroPill, { backgroundColor: colors.goldSoft }]}>
            <Text style={[typography.caption, { color: colors.primaryDark, fontWeight: '700' }]}>
              {t(statusCopyKey(data.status))}
            </Text>
          </View>
        </View>
        <Text style={[typography.h1, { color: colors.textOnPrimary }]} numberOfLines={2}>{requestTitle}</Text>
        <View style={styles.counterpart}>
          <Avatar uri={counterpartAvatar} name={counterpartName} size={44} />
          <View style={styles.counterpartCopy}>
            <Text style={[typography.caption, { color: colors.textOnPrimary, opacity: 0.78 }]}>
              {isProvider ? t('booking.client') : t('booking.provider')}
            </Text>
            <Text style={[typography.bodyStrong, { color: colors.textOnPrimary }]} numberOfLines={1}>{counterpartName}</Text>
          </View>
        </View>
        <View style={styles.heroStats}>
          <View style={[styles.heroStat, { backgroundColor: colors.goldSoft }]}>
            <CalendarDays size={16} color={colors.primaryDark} />
            <Text style={[typography.caption, { color: colors.primaryDark, opacity: 0.78 }]}>{t('booking.scheduled')}</Text>
            <Text style={[typography.small, { color: colors.primaryDark, fontWeight: '700' }]} numberOfLines={2}>{scheduledLabel}</Text>
          </View>
          <View style={[styles.heroStat, { backgroundColor: colors.goldSoft }]}>
            <CreditCard size={16} color={colors.primaryDark} />
            <Text style={[typography.caption, { color: colors.primaryDark, opacity: 0.78 }]}>{t('booking.price')}</Text>
            <Text style={[typography.small, { color: colors.primaryDark, fontWeight: '700' }]} numberOfLines={2}>
              {agreedPriceLabel}
            </Text>
          </View>
        </View>
      </View>

      <Notice message={notice?.text ?? null} tone={notice?.tone ?? 'info'} />

      {data.status === 'ACCEPTED' ? (
        <Card>
          <SectionHeader title={t('pricing.priceAgreed')} subtitle={t('pricing.conditions')} />
          <View style={styles.agreementSummary}>
            <Text style={[typography.caption, { color: colors.textMuted }]}>{t('pricing.finalAmount')}</Text>
            <Text style={[typography.h2, { color: colors.text }]}>{agreedPriceLabel}</Text>
            <Text style={[typography.small, { color: colors.textSecondary }]}>
              {data.agreement?.conditions || t('pricing.noConditions')}
            </Text>
            <Button
              label={t('pricing.confirmBooking')}
              onPress={() => statusMutation.mutate('CONFIRMED')}
              loading={statusMutation.isPending}
              fullWidth
            />
          </View>
        </Card>
      ) : null}

      <Card style={styles.guideCard}>
        <View style={styles.guideHeading}>
          <View style={[styles.guideIcon, { backgroundColor: colors.primarySoft }]}>
            <Sparkles size={18} color={colors.primaryDark} />
          </View>
          <View style={styles.guideCopy}>
            <Text style={[typography.eyebrow, { color: colors.primary }]}>{t('booking.guideEyebrow')}</Text>
            <Text style={[typography.h3, { color: colors.text }]}>{guidance.title}</Text>
            <Text style={[typography.small, { color: colors.textSecondary }]}>{guidance.detail}</Text>
          </View>
        </View>
        <View style={styles.progressRow}>
          {BOOKING_JOURNEY_STEPS.map((labelKey, index) => (
            <View key={labelKey} style={styles.progressStep}>
              <View
                style={[
                  styles.progressBar,
                  { backgroundColor: index <= currentStep ? colors.primary : colors.border },
                ]}
              />
              <Text
                style={[
                  typography.caption,
                  { color: index <= currentStep ? colors.primaryDark : colors.textMuted, fontSize: 10 },
                ]}
                numberOfLines={2}
              >
                {t(labelKey)}
              </Text>
            </View>
          ))}
        </View>
      </Card>

      <Card>
        <SectionHeader title={t('booking.quickActions.title')} subtitle={t('booking.quickActions.subtitle')} />
        <View style={styles.actionRow}>
          {!isProvider && data.providerId ? (
            <Button
              label={t('booking.quickActions.message')}
              variant="secondary"
              icon={<MessageCircle size={16} color={colors.primaryDark} />}
              loading={messageMutation.isPending}
              onPress={() => messageMutation.mutate(data.providerId!)}
              style={styles.actionButton}
            />
          ) : null}
          <Button
            label={t('booking.quickActions.reportIssue')}
            variant="ghost"
            icon={<Flag size={16} color={colors.primaryDark} />}
            onPress={() => router.push({ pathname: '/disputes/new', params: { bookingId: data.id } })}
            style={styles.actionButton}
          />
        </View>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push({ pathname: '/request/[id]', params: { id: data.requestId } })}
          style={styles.linkRow}
        >
          <Text style={[typography.small, { color: colors.primaryDark, fontWeight: '600', flex: 1 }]}>{t('booking.quickActions.viewRequest')}</Text>
          <ChevronRight size={16} color={colors.primary} />
        </Pressable>
      </Card>

      <Card>
        <SectionHeader title={t('booking.agreement.title')} subtitle={t('booking.agreement.subtitle')} />
        <View style={styles.details}>
          <DetailRow label={t('booking.scheduled')} value={scheduledLabel} icon={<CalendarDays size={15} color={colors.textMuted} />} />
          <DetailRow label={t('booking.price')} value={agreedPriceLabel} icon={<CreditCard size={15} color={colors.textMuted} />} />
          <DetailRow label={t('booking.agreement.created')} value={formatDate(data.createdAt)} icon={<Clock3 size={15} color={colors.textMuted} />} />
          <DetailRow label={t('booking.agreement.id')} value={data.id} mono />
          {contactLabel ? <DetailRow label={t('booking.agreement.contact')} value={contactLabel} icon={<MessageCircle size={15} color={colors.textMuted} />} /> : null}
          {assignedName ? <DetailRow label={t('booking.agreement.assignedMember')} value={assignedName} /> : null}
          {data.paymentArrangementNote ? <DetailRow label={t('booking.agreement.paymentNote')} value={data.paymentArrangementNote} /> : null}
          {data.note && data.note !== data.paymentArrangementNote ? <DetailRow label={t('booking.agreement.note')} value={data.note} /> : null}
        </View>
      </Card>

      <Card>
        <SectionHeader title={t('booking.timeline.title')} subtitle={t('booking.timeline.subtitle')} />
        <View style={styles.timeline}>
          {history.length ? history.map((event, index) => {
            const status = event.status ?? event.toStatus ?? '';
            const label = status ? t(statusCopyKey(status)) : t('booking.timelineUpdated');
            const fromStatus = event.fromStatus;
            const changeLabel = fromStatus ? `${t(statusCopyKey(fromStatus))} → ${label}` : label;
            return (
              <View key={`${status}-${event.createdAt}-${index}`} style={styles.timelineRow}>
                <View style={styles.timelineRail}>
                  <View style={[styles.timelineDot, { backgroundColor: index === 0 ? colors.primary : colors.borderStrong }]}>
                    {index === 0 ? <Check size={12} color={colors.white} /> : null}
                  </View>
                  {index < history.length - 1 ? <View style={[styles.timelineLine, { backgroundColor: colors.border }]} /> : null}
                </View>
                <View style={styles.timelineCopy}>
                  <View style={styles.timelineHeading}>
                    <Text style={[typography.bodyStrong, { color: colors.text, flex: 1 }]}>{changeLabel}</Text>
                    <Text style={[typography.caption, { color: colors.textMuted }]}>{formatDate(event.createdAt)}</Text>
                  </View>
                  {index === 0 ? <Text style={[typography.caption, { color: colors.primary }]}>{t('booking.timeline.latest')}</Text> : null}
                  {event.note ? <Text style={[typography.small, { color: colors.textSecondary }]}>{event.note}</Text> : null}
                </View>
              </View>
            );
          }) : (
            <Text style={[typography.small, { color: colors.textMuted }]}>{t('booking.timeline.empty')}</Text>
          )}
        </View>
      </Card>

      {isProvider && ['CONFIRMED', t("ui.in-progress")].includes(data.status) ? (
        <Card>
          <SectionHeader title={t('booking.status.title')} subtitle={t('booking.status.subtitle')} />
          <View style={styles.statusActions}>
            {data.status === 'CONFIRMED' ? <Button label={t('booking.status.start')} size="sm" onPress={() => statusMutation.mutate('IN_PROGRESS')} loading={statusMutation.isPending} /> : null}
            {data.status === t("ui.in-progress-2") ? <Button label={t('booking.status.complete')} size="sm" onPress={() => statusMutation.mutate('COMPLETED')} loading={statusMutation.isPending} /> : null}
            <Button label={t('booking.status.cancel')} size="sm" variant="danger" onPress={() => statusMutation.mutate('CANCELLED')} loading={statusMutation.isPending} />
          </View>
        </Card>
      ) : null}

      {!isProvider && reviewState.isError ? (
        <ErrorState message={t('booking.review.statusError')} onRetry={() => void reviewState.refetch()} />
      ) : !isProvider && data.status === 'COMPLETED' && reviewState.data?.canReview ? (
        <Card style={styles.reviewCard}>
          <SectionHeader title={t('booking.review.title')} subtitle={t('booking.review.subtitle')} />
          {reviewState.data.reviewDeadline ? (
            <View style={[styles.reviewDeadline, { backgroundColor: colors.primarySoft }]}>
              <CircleCheck size={16} color={colors.primaryDark} />
              <Text style={[typography.caption, { color: colors.primaryDark, flex: 1 }]}>
                {t('booking.review.deadline', { date: formatDate(reviewState.data.reviewDeadline) })}
              </Text>
            </View>
          ) : null}
          <StarInput label={t('booking.review.overall')} value={ratingValue} onChange={(n) => setValue('rating', String(n), { shouldValidate: true })} />
          <FormInput label={t('booking.review.comment')} control={control} name="comment" multiline numberOfLines={4} placeholder={t('booking.review.commentPlaceholder')} />
          <View style={styles.subratings}>
            {SUB_RATINGS.map((item) => (
              <View key={item.field} style={styles.subrating}>
                <FormInput label={t('booking.review.subratingLabel', { label: t(item.label) })} control={control} name={item.field} keyboardType="numeric" />
              </View>
            ))}
          </View>
          <Pressable accessibilityRole="button" onPress={() => void uploadReviewPhotos()} style={[styles.upload, { borderColor: colors.border, backgroundColor: colors.surfaceAlt }]}>
            <ImagePlus size={18} color={colors.primaryDark} />
            <Text style={[typography.small, { color: colors.primaryDark }]}>{t('booking.review.addPhotos')}</Text>
          </Pressable>
          {reviewPhotos.length ? (
            <View style={styles.photoGrid}>
              {reviewPhotos.map((photo, index) => (
                <View key={`${photo.storageKey}-${index}`} style={styles.imageWrap}>
                  <ExpoImage source={{ uri: photo.url }} style={styles.image} contentFit="cover" />
                  {photo.uploading ? <View style={[styles.imageOverlay, { backgroundColor: colors.overlay }]}><Text style={[styles.overlayText, { color: colors.white }]}>…</Text></View> : null}
                  <Pressable accessibilityRole="button" accessibilityLabel={t('booking.review.removePhoto')} onPress={() => setReviewPhotos((c) => c.filter((_, i) => i !== index))} style={[styles.remove, { backgroundColor: colors.danger }]}>
                    <X size={12} color={colors.white} />
                  </Pressable>
                </View>
              ))}
            </View>
          ) : null}
          <Button
            label={t('booking.review.submit')}
            onPress={handleSubmit((values) => reviewMutation.mutate(values))}
            loading={reviewMutation.isPending}
            disabled={!ratingValue || reviewPhotos.some((p) => p.uploading)}
            fullWidth
          />
        </Card>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.lg, paddingBottom: spacing.xxl },
  hero: {
    padding: spacing.lg,
    borderRadius: radius.xl,
    gap: spacing.md,
  },
  heroTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  heroPill: { paddingHorizontal: spacing.md, paddingVertical: spacing.xs, borderRadius: radius.pill },
  counterpart: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  counterpartCopy: { flex: 1, gap: 2 },
  heroStats: { flexDirection: 'row', gap: spacing.sm },
  heroStat: { flex: 1, minWidth: 0, padding: spacing.md, borderRadius: radius.md, gap: 2 },
  agreementSummary: { gap: spacing.sm },
  guideCard: { gap: spacing.lg },
  guideHeading: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  guideIcon: { width: 38, height: 38, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
  guideCopy: { flex: 1, gap: 3 },
  progressRow: { flexDirection: 'row', gap: spacing.xs },
  progressStep: { flex: 1, minWidth: 0, gap: 5 },
  progressBar: { height: 4, borderRadius: 2 },
  actionRow: { flexDirection: 'row', gap: spacing.sm },
  actionButton: { flex: 1 },
  linkRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingTop: spacing.sm },
  details: { gap: spacing.sm },
  detailRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: spacing.md },
  detailLabel: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, flexShrink: 0 },
  timeline: { gap: spacing.md },
  timelineRow: { flexDirection: 'row', gap: spacing.md },
  timelineRail: { width: 14, alignItems: 'center' },
  timelineDot: { width: 14, height: 14, borderRadius: 7, alignItems: 'center', justifyContent: 'center' },
  timelineLine: { width: 2, flex: 1, minHeight: 24, marginTop: 4 },
  timelineCopy: { flex: 1, gap: 3 },
  timelineHeading: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  statusActions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  reviewCard: { gap: spacing.md },
  reviewDeadline: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.md, borderRadius: radius.md },
  starInput: { gap: spacing.sm },
  starInputHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  starRow: { flexDirection: 'row', gap: spacing.xs },
  starHit: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  subratings: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  subrating: { width: '48%' },
  upload: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm, minHeight: 48, borderWidth: 1, borderStyle: 'dashed', borderRadius: radius.md },
  photoGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  imageWrap: { position: 'relative' },
  image: { width: 64, height: 64, borderRadius: radius.sm },
  imageOverlay: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', borderRadius: radius.sm },
  overlayText: { fontSize: 12, fontWeight: '700' },
  remove: { position: 'absolute', top: -6, right: -6, width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
});
