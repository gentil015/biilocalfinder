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
} from 'lucide-react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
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
import { useTheme } from '@/src/theme/ThemeProvider';
import { radius, spacing, typography } from '@/src/theme/metrics';
import { formatDate, formatMoney, formatTime, humanize, statusLabel } from '@/src/utils/format';

const reviewSchema = z.object({
  rating: z.string().min(1, 'Choose a rating').refine((value) => Number(value) >= 1 && Number(value) <= 5, 'Choose a rating'),
  qualityRating: z.string().optional(),
  communicationRating: z.string().optional(),
  professionalismRating: z.string().optional(),
  valueRating: z.string().optional(),
  comment: z.string().max(2000).optional(),
});
type ReviewValues = z.infer<typeof reviewSchema>;

const BOOKING_STEPS = ['Accepted', 'Confirmed', 'In progress', 'Completed'];
const BOOKING_STATUS_STEP: Record<string, number> = {
  REQUESTED: 0,
  QUOTED: 0,
  NEGOTIATING: 0,
  ACCEPTED: 0,
  CONFIRMED: 1,
  IN_PROGRESS: 2,
  COMPLETED: 3,
  CANCELLED: -1,
};

const SUB_RATINGS = [
  { field: 'qualityRating', label: 'Quality' },
  { field: 'communicationRating', label: 'Communication' },
  { field: 'professionalismRating', label: 'Professionalism' },
  { field: 'valueRating', label: 'Value' },
] as const;

function bookingGuidance(status: string, isProvider: boolean): { title: string; detail: string } {
  switch (status) {
    case 'ACCEPTED':
      return isProvider
        ? { title: 'Confirm this booking', detail: 'The quote is accepted. Confirm the booking so the schedule is locked in.' }
        : { title: 'Waiting for confirmation', detail: 'Your quote is accepted. Confirm the details with your professional before work begins.' };
    case 'CONFIRMED':
      return { title: 'Ready to go', detail: 'The schedule is confirmed. Your professional will mark the job in progress when work starts.' };
    case 'IN_PROGRESS':
      return { title: 'Work is underway', detail: 'Your professional is working on the job. Message them if anything changes.' };
    case 'COMPLETED':
      return { title: 'Job complete', detail: 'The booking is finished. Clients can leave a review to help other people choose well.' };
    case 'CANCELLED':
      return { title: 'Booking cancelled', detail: 'This booking is closed. If something went wrong, you can report an issue.' };
    default:
      return { title: 'Booking details', detail: 'Review the agreed details and use the actions below if you need help.' };
  }
}

function StarInput({ value, onChange, label }: { value: number; onChange: (n: number) => void; label: string }) {
  const { colors } = useTheme();
  return (
    <View style={styles.starInput}>
      <View style={styles.starInputHeader}>
        <Text style={[typography.bodyStrong, { color: colors.text }]}>{label}</Text>
        <Text style={[typography.caption, { color: colors.textMuted }]}>{value ? `${value} / 5` : 'Not selected'}</Text>
      </View>
      <View style={styles.starRow}>
        {[1, 2, 3, 4, 5].map((n) => (
          <Pressable
            key={n}
            accessibilityRole="button"
            accessibilityLabel={`${label} ${n} star${n === 1 ? '' : 's'}`}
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
  const [notice, setNotice] = useState<string | null>(null);
  const [reviewPhotos, setReviewPhotos] = useState<Array<{ storageKey: string; url: string; uploading?: boolean }>>([]);
  const booking = useQuery({ queryKey: ['booking', id], queryFn: () => requestsApi.booking(id!) });
  const reviewState = useQuery({ queryKey: ['booking-review', id], queryFn: () => requestsApi.bookingReview(id!) });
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
        setNotice(toApiError(error).message);
      }
    }
  };

  const statusMutation = useMutation({
    mutationFn: (status: string) => requestsApi.updateBookingStatus(id!, status),
    onSuccess: async () => {
      await Promise.all([queryClient.invalidateQueries({ queryKey: ['booking', id] }), queryClient.invalidateQueries({ queryKey: ['bookings'] })]);
      setNotice('Booking status updated.');
    },
    onError: (error) => setNotice(toApiError(error).message),
  });

  const messageMutation = useMutation({
    mutationFn: (providerId: string) => messagingApi.createConversation(providerId),
    onSuccess: (conversation) => router.push({ pathname: '/messages/[id]', params: { id: conversation.id } }),
    onError: (error) => setNotice(toApiError(error).message),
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
      setNotice('Thank you for your review.');
    },
    onError: (error) => setNotice(toApiError(error).message),
  });

  const refresh = async () => {
    await Promise.all([booking.refetch(), reviewState.refetch()]);
  };

  if (booking.isLoading) {
    return (
      <Screen>
        <AppScreenHeader title="Booking" />
        <Text style={[typography.body, { color: colors.textMuted }]}>Loading booking…</Text>
      </Screen>
    );
  }
  if (booking.isError || !booking.data) {
    return (
      <Screen>
        <AppScreenHeader title="Booking" />
        <ErrorState message="Booking not found." onRetry={() => void booking.refetch()} />
      </Screen>
    );
  }

  const data = booking.data;
  const isProvider = data.viewerRole === 'PROVIDER';
  const history = [...((data.statusHistory ?? []) as Array<{ fromStatus?: string; status?: string; toStatus?: string; note?: string | null; createdAt: string }>)].reverse();
  const assignedUser = data.assignedMembership?.user;
  const assignedName = [assignedUser?.firstName, assignedUser?.lastName].filter(Boolean).join(' ');
  const counterpartName = isProvider
    ? [data.client?.firstName, data.client?.lastName].filter(Boolean).join(' ') || 'Client'
    : data.provider?.businessName ?? 'Professional';
  const counterpartAvatar = isProvider ? data.client?.avatarUrl : data.provider?.avatarUrl;
  const currentStep = BOOKING_STATUS_STEP[data.status] ?? 0;
  const guidance = bookingGuidance(data.status, isProvider);
  const scheduledLabel = data.scheduledAt
    ? `${formatDate(data.scheduledAt)} · ${formatTime(data.scheduledAt) || 'Time to be confirmed'}`
    : formatDate(data.createdAt);
  const contactLabel = [data.contact?.phone, data.contact?.email].filter(Boolean).join(' · ');
  const noticeTone = notice?.includes('updated') || notice?.includes('Thank') ? 'success' : notice ? 'error' : 'info';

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
      <AppScreenHeader title="Booking details" subtitle={data.request?.title ?? 'Service booking'} />

      <View style={[styles.hero, { backgroundColor: colors.primary }]}>
        <View style={styles.heroTop}>
          <Text style={[typography.eyebrow, { color: colors.gold }]}>BOOKING</Text>
          <View style={[styles.heroPill, { backgroundColor: colors.goldSoft }]}>
            <Text style={[typography.caption, { color: colors.primaryDark, fontWeight: '700' }]}>
              {statusLabel.booking(data.status)}
            </Text>
          </View>
        </View>
        <Text style={[typography.h1, { color: colors.textOnPrimary }]}>{data.request?.title ?? 'Service booking'}</Text>
        <View style={styles.counterpart}>
          <Avatar uri={counterpartAvatar} name={counterpartName} size={44} />
          <View style={styles.counterpartCopy}>
            <Text style={[typography.caption, { color: colors.textOnPrimary, opacity: 0.78 }]}>
              {isProvider ? 'Client' : 'Service provider'}
            </Text>
            <Text style={[typography.bodyStrong, { color: colors.textOnPrimary }]} numberOfLines={1}>{counterpartName}</Text>
          </View>
        </View>
        <View style={styles.heroStats}>
          <View style={[styles.heroStat, { backgroundColor: colors.goldSoft }]}>
            <CalendarDays size={16} color={colors.primaryDark} />
            <Text style={[typography.caption, { color: colors.primaryDark, opacity: 0.78 }]}>Scheduled</Text>
            <Text style={[typography.small, { color: colors.primaryDark, fontWeight: '700' }]} numberOfLines={2}>{scheduledLabel}</Text>
          </View>
          <View style={[styles.heroStat, { backgroundColor: colors.goldSoft }]}>
            <CreditCard size={16} color={colors.primaryDark} />
            <Text style={[typography.caption, { color: colors.primaryDark, opacity: 0.78 }]}>Agreed price</Text>
            <Text style={[typography.small, { color: colors.primaryDark, fontWeight: '700' }]} numberOfLines={2}>
              {formatMoney(data.agreedPrice, data.currency)}
            </Text>
          </View>
        </View>
      </View>

      <Notice message={notice} tone={noticeTone} />

      <Card style={styles.guideCard}>
        <View style={styles.guideHeading}>
          <View style={[styles.guideIcon, { backgroundColor: colors.primarySoft }]}>
            <Sparkles size={18} color={colors.primaryDark} />
          </View>
          <View style={styles.guideCopy}>
            <Text style={[typography.eyebrow, { color: colors.primary }]}>WHAT HAPPENS NOW</Text>
            <Text style={[typography.h3, { color: colors.text }]}>{guidance.title}</Text>
            <Text style={[typography.small, { color: colors.textSecondary }]}>{guidance.detail}</Text>
          </View>
        </View>
        <View style={styles.progressRow}>
          {BOOKING_STEPS.map((label, index) => (
            <View key={label} style={styles.progressStep}>
              <View
                style={[
                  styles.progressBar,
                  { backgroundColor: data.status !== 'CANCELLED' && index <= currentStep ? colors.primary : colors.border },
                ]}
              />
              <Text
                style={[
                  typography.caption,
                  { color: data.status !== 'CANCELLED' && index <= currentStep ? colors.primaryDark : colors.textMuted, fontSize: 10 },
                ]}
                numberOfLines={2}
              >
                {label}
              </Text>
            </View>
          ))}
        </View>
      </Card>

      <Card>
        <SectionHeader title="Quick actions" subtitle="Common things you may need for this booking" />
        <View style={styles.actionRow}>
          {!isProvider && data.providerId ? (
            <Button
              label="Message"
              variant="secondary"
              icon={<MessageCircle size={16} color={colors.primaryDark} />}
              loading={messageMutation.isPending}
              onPress={() => messageMutation.mutate(data.providerId!)}
              style={styles.actionButton}
            />
          ) : null}
          <Button
            label="Report issue"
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
          <Text style={[typography.small, { color: colors.primaryDark, fontWeight: '600', flex: 1 }]}>View original request</Text>
          <ChevronRight size={16} color={colors.primary} />
        </Pressable>
      </Card>

      <Card>
        <SectionHeader title="Agreement" subtitle="The details for this service" />
        <View style={styles.details}>
          <DetailRow label="Scheduled" value={scheduledLabel} icon={<CalendarDays size={15} color={colors.textMuted} />} />
          <DetailRow label="Agreed price" value={formatMoney(data.agreedPrice, data.currency)} icon={<CreditCard size={15} color={colors.textMuted} />} />
          <DetailRow label="Created" value={formatDate(data.createdAt)} icon={<Clock3 size={15} color={colors.textMuted} />} />
          <DetailRow label="Booking ID" value={data.id} mono />
          {contactLabel ? <DetailRow label="Contact" value={contactLabel} icon={<MessageCircle size={15} color={colors.textMuted} />} /> : null}
          {assignedName ? <DetailRow label="Assigned member" value={assignedName} /> : null}
          {data.paymentArrangementNote ? <DetailRow label="Payment note" value={data.paymentArrangementNote} /> : null}
          {data.note && data.note !== data.paymentArrangementNote ? <DetailRow label="Note" value={data.note} /> : null}
        </View>
      </Card>

      <Card>
        <SectionHeader title="Status timeline" subtitle="Newest updates first" />
        <View style={styles.timeline}>
          {history.length ? history.map((event, index) => {
            const status = event.status ?? event.toStatus ?? '';
            const label = status ? statusLabel.booking(status) : humanize('STATUS_UPDATED');
            const fromStatus = event.fromStatus;
            const changeLabel = fromStatus ? `${statusLabel.booking(fromStatus)} → ${label}` : label;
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
                  {index === 0 ? <Text style={[typography.caption, { color: colors.primary }]}>Latest update</Text> : null}
                  {event.note ? <Text style={[typography.small, { color: colors.textSecondary }]}>{event.note}</Text> : null}
                </View>
              </View>
            );
          }) : (
            <Text style={[typography.small, { color: colors.textMuted }]}>No status history yet.</Text>
          )}
        </View>
      </Card>

      {isProvider && ['ACCEPTED', 'CONFIRMED', 'IN_PROGRESS'].includes(data.status) ? (
        <Card>
          <SectionHeader title="Update status" subtitle="Move this booking to the next stage" />
          <View style={styles.statusActions}>
            {data.status === 'ACCEPTED' ? <Button label="Confirm" size="sm" onPress={() => statusMutation.mutate('CONFIRMED')} loading={statusMutation.isPending} /> : null}
            {data.status === 'CONFIRMED' ? <Button label="Start work" size="sm" onPress={() => statusMutation.mutate('IN_PROGRESS')} loading={statusMutation.isPending} /> : null}
            {data.status === 'IN_PROGRESS' ? <Button label="Complete" size="sm" onPress={() => statusMutation.mutate('COMPLETED')} loading={statusMutation.isPending} /> : null}
            <Button label="Cancel" size="sm" variant="danger" onPress={() => statusMutation.mutate('CANCELLED')} loading={statusMutation.isPending} />
          </View>
        </Card>
      ) : null}

      {!isProvider && reviewState.isError ? (
        <ErrorState message="Review status could not be loaded." onRetry={() => void reviewState.refetch()} />
      ) : !isProvider && data.status === 'COMPLETED' && reviewState.data?.canReview ? (
        <Card style={styles.reviewCard}>
          <SectionHeader title="Leave a review" subtitle="Tell others how the service went" />
          {reviewState.data.reviewDeadline ? (
            <View style={[styles.reviewDeadline, { backgroundColor: colors.primarySoft }]}>
              <CircleCheck size={16} color={colors.primaryDark} />
              <Text style={[typography.caption, { color: colors.primaryDark, flex: 1 }]}>
                You can review until {formatDate(reviewState.data.reviewDeadline)}
              </Text>
            </View>
          ) : null}
          <StarInput label="Overall rating" value={ratingValue} onChange={(n) => setValue('rating', String(n), { shouldValidate: true })} />
          <FormInput label="Comment" control={control} name="comment" multiline numberOfLines={4} placeholder="What went well? What should others know?" />
          <View style={styles.subratings}>
            {SUB_RATINGS.map((item) => (
              <View key={item.field} style={styles.subrating}>
                <FormInput label={`${item.label} (1-5)`} control={control} name={item.field} keyboardType="numeric" />
              </View>
            ))}
          </View>
          <Pressable accessibilityRole="button" onPress={() => void uploadReviewPhotos()} style={[styles.upload, { borderColor: colors.border, backgroundColor: colors.surfaceAlt }]}>
            <ImagePlus size={18} color={colors.primaryDark} />
            <Text style={[typography.small, { color: colors.primaryDark }]}>Add photos</Text>
          </Pressable>
          {reviewPhotos.length ? (
            <View style={styles.photoGrid}>
              {reviewPhotos.map((photo, index) => (
                <View key={`${photo.storageKey}-${index}`} style={styles.imageWrap}>
                  <ExpoImage source={{ uri: photo.url }} style={styles.image} contentFit="cover" />
                  {photo.uploading ? <View style={[styles.imageOverlay, { backgroundColor: colors.overlay }]}><Text style={[styles.overlayText, { color: colors.white }]}>…</Text></View> : null}
                  <Pressable accessibilityRole="button" accessibilityLabel="Remove review photo" onPress={() => setReviewPhotos((c) => c.filter((_, i) => i !== index))} style={[styles.remove, { backgroundColor: colors.danger }]}>
                    <X size={12} color={colors.white} />
                  </Pressable>
                </View>
              ))}
            </View>
          ) : null}
          <Button
            label="Submit review"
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
