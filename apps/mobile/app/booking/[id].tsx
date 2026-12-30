import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Linking, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { ArrowLeft, CalendarDays, ImagePlus, MapPin, MessageCircle, Phone, Star, Wallet, X } from '@/src/components/icons';
import { AgainCard } from '@/src/components/domain/AgainCard';
import { JobJourney, useJobWords } from '@/src/components/domain/JobJourney';
import { OnTheWay } from '@/src/components/domain/OnTheWay';
import { BookingPromise } from '@/src/components/domain/Promise';
import { RegularCard } from '@/src/components/domain/RegularBooking';
import { useMoneyLabel } from '@/src/components/domain/Pricing';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { ConfirmDialog } from '@/src/components/ui/ConfirmDialog';
import { Fold } from '@/src/components/ui/Fold';
import { IconButton } from '@/src/components/ui/IconButton';
import { Input } from '@/src/components/ui/Input';
import { Notice } from '@/src/components/ui/Notice';
import { Screen } from '@/src/components/ui/Screen';
import { ListSkeleton } from '@/src/components/ui/Skeleton';
import { ErrorState } from '@/src/components/ui/States';
import { Text } from '@/src/components/ui/Typography';
import { useI18n } from '@/src/i18n';
import { useStatusLabels } from '@/src/i18n/status';
import { filesApi } from '@/src/services/api/endpoints/files';
import { messagingApi } from '@/src/services/api/endpoints/messaging';
import { requestsApi } from '@/src/services/api/endpoints/requests';
import { toApiError } from '@/src/services/api/errors';
import { useTheme } from '@/src/theme/ThemeProvider';
import { borderWidth, hit, radius, spacing, typography } from '@/src/theme/metrics';
import type { TranslationKey } from '@/src/i18n';
import { formatBusinessName, formatDisplayName, } from '@/src/utils/format';
import { bookedDay, travelDay } from '@/src/utils/now';
import { jobState, type JobStage } from '@/src/utils/job-journey';

const MAX_PHOTOS = 5;

const DETAILS = [
  { key: 'qualityRating', label: 'booking.review.quality' },
  { key: 'communicationRating', label: 'booking.review.communication' },
  { key: 'professionalismRating', label: 'booking.review.professionalism' },
  { key: 'valueRating', label: 'booking.review.value' },
] as const;

/** The one thing that moves the job forward, if this person can do it now. */
function nextAction(status: string, isProvider: boolean): { to: string; label: TranslationKey } | null {
  if (status === 'ACCEPTED') return { to: 'CONFIRMED', label: 'core.confirmBooking' };
  if (!isProvider) return null;
  if (status === 'CONFIRMED') return { to: 'IN_PROGRESS', label: 'core.startJob' };
  if (status === 'IN_PROGRESS') return { to: 'COMPLETED', label: 'core.markFinished' };
  return null;
}

/** What the provider reads at the top; the client's words come from the journey. */
const PROVIDER_WORDS: Partial<Record<JobStage, [TranslationKey, TranslationKey]>> = {
  agreed: ['core.workAgreed', 'core.workAgreedBody'],
  ready: ['core.workReady', 'core.workReadyBody'],
  working: ['core.workNow', 'core.workNowBody'],
  done: ['core.jobDone', 'core.workDoneBody'],
};

/** What to do now comes first; the agreement and history are underneath. */
export default function BookingScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { colors } = useTheme();
  const { t, date, workTitle } = useI18n();
  const statusLabels = useStatusLabels();
  const money = useMoneyLabel();
  const jobWords = useJobWords();
  const [cancelOpen, setCancelOpen] = useState(false);
  const booking = useQuery({ queryKey: ['booking', id], queryFn: () => requestsApi.booking(id),
    // A client who waits sees "on the way" without pulling the page down.
    refetchInterval: ({ state: { data: job } }) =>
      job?.viewerRole === 'CLIENT' && job.status === 'CONFIRMED' && !job.arrivedAt && travelDay(job.scheduledAt) ? 30_000 : false,
  });
  const review = useQuery({ queryKey: ['booking-review', id], queryFn: () => requestsApi.bookingReview(id) });

  const move = useMutation({
    mutationFn: (status: string) => requestsApi.updateBookingStatus(id, status),
    onSettled: () => setCancelOpen(false),
    onSuccess: () =>
      Promise.all(
        [['booking', id], ['booking-review', id], ['bookings'], ['requests'], ['negotiation', id]].map((queryKey) =>
          queryClient.invalidateQueries({ queryKey }),
        ),
      ),
  });
  const chat = useMutation({
    mutationFn: (providerId: string) => messagingApi.createConversation(providerId, booking.data?.requestId ?? booking.data?.serviceRequestId),
    onSuccess: (conversation) => router.push({ pathname: '/messages/[id]', params: { id: conversation.id } }),
  });

  const back = <IconButton icon={<ArrowLeft size={20} color={colors.text} />} label={t('core.back')} onPress={() => router.back()} />;
  if (booking.isLoading) return <Screen>{back}<ListSkeleton rows={3} /></Screen>;
  if (booking.isError || !booking.data) {
    return (
      <Screen>
        {back}
        <ErrorState message={t('booking.notFound')} onRetry={() => void booking.refetch()} />
      </Screen>
    );
  }

  const data = booking.data;
  const isProvider = data.viewerRole === 'PROVIDER';
  const otherSide = isProvider
    ? formatDisplayName([data.client?.firstName, data.client?.lastName].filter(Boolean).join(' '))
    : formatBusinessName(data.provider?.businessName ?? '');
  const action = nextAction(data.status, isProvider);
  const canCancel = data.status === 'ACCEPTED' || data.status === 'CONFIRMED';
  const failure = move.error ?? chat.error;
  const small = [typography.small, { color: colors.textSecondary }];
  const agreed = bookedDay(date, data.scheduledAt, data.serviceRequest);
  const day = agreed?.text;
  const wanted = data.serviceRequest?.preferredDate;
  const askedDay = wanted
    ? [date(wanted, { weekday: 'long', day: 'numeric', month: 'long' }), data.serviceRequest?.preferredTime].filter(Boolean).join(', ')
    : undefined;
  const state = jobState({ status: 'BOOKED' }, data.status);
  const words = jobWords(state, otherSide, day);
  const providerWords = isProvider ? PROVIDER_WORDS[state.stage] : undefined;
  // A question for the provider comes first; the rest is less urgent than the job.
  const toAnswer = isProvider && data.regular?.status === 'ASKED';
  const regular = <RegularCard key={`${id}-${data.regular?.status}`} booking={data} name={otherSide} />;
  const canReview = !isProvider && data.status === 'COMPLETED' && Boolean(review.data?.canReview);

  return (
    <Screen
      contentStyle={styles.page}
      refreshControl={
        <RefreshControl
          refreshing={booking.isRefetching}
          onRefresh={() => void Promise.all([booking.refetch(), review.refetch()])}
          tintColor={colors.primary}
        />
      }
    >
      {back}
      <View style={styles.tight}>
        <Text accessibilityRole="header" style={[typography.h1, { color: colors.text }]}>
          {workTitle(data.request?.title ?? t('booking.fallbackTitle'))}
        </Text>
        <Text style={[typography.body, { color: colors.textSecondary }]}>{otherSide}</Text>
      </View>

      {data.confirmedLater ? <Notice message={t('core.hireLater')} tone="info" /> : null}
      {toAnswer ? regular : null}
      <OnTheWay booking={data} name={otherSide} />
      <JobJourney
        state={state}
        title={providerWords ? t(providerWords[0]) : words.title}
        body={providerWords ? t(providerWords[1]) : canReview ? t('core.jobRateBody') : words.body}
      >
        {action ? <Button label={t(action.label)} loading={move.isPending} onPress={() => move.mutate(action.to)} fullWidth /> : null}
      </JobJourney>
      {failure ? <Notice message={toApiError(failure).message} tone="error" /> : null}
      {canReview ? <ReviewForm bookingId={id} onSent={() => void review.refetch()} /> : null}

      {!isProvider && data.status === 'COMPLETED' && data.providerId ? (
        <AgainCard
          bookingId={id}
          provider={otherSide}
          title={workTitle(data.request?.title ?? t('booking.fallbackTitle'))}
          ask={{
            providerId: data.providerId,
            ...(data.serviceRequest?.serviceId ? { serviceId: data.serviceRequest.serviceId } : {}),
            ...(data.serviceRequest?.serviceOfferingId ? { serviceOfferingId: data.serviceRequest.serviceOfferingId } : {}),
            ...(data.serviceRequest?.description ? { description: data.serviceRequest.description } : {}),
            ...(data.serviceRequest?.locationNote ? { locationLabel: data.serviceRequest.locationNote } : {}),
          }}
        />
      ) : null}

      {toAnswer ? null : regular}

      <View style={styles.contact}>
        {data.contact?.phone ? (
          <Button
            label={t('core.call')}
            icon={<Phone size={18} />}
            variant="secondary"
            onPress={() => void Linking.openURL(`tel:${data.contact!.phone!.replace(/[^\d+]/g, '')}`)}
            style={styles.contactButton}
          />
        ) : null}
        {!isProvider && data.providerId ? (
          <Button
            label={t('core.message')}
            icon={<MessageCircle size={18} />}
            variant="secondary"
            loading={chat.isPending}
            onPress={() => chat.mutate(data.providerId)}
            style={styles.contactButton}
          />
        ) : null}
      </View>

      <Card>
        <Fact icon={<CalendarDays size={20} color={colors.textMuted} />} label={t(day ? 'core.date' : isProvider ? 'core.day' : 'core.dayAsked')} value={day ?? askedDay ?? t('core.dateNotSet')} note={(agreed ? !agreed.timed : Boolean(askedDay)) && ['agreed', 'ready'].includes(state.stage) ? t('core.agreeTime') : undefined} />
        {data.quote?.place || data.serviceRequest?.locationNote ? (
          <Fact icon={<MapPin size={20} color={colors.textMuted} />} label={t('core.place')} value={(data.quote?.place || data.serviceRequest?.locationNote)!} />
        ) : null}
        <Fact
          icon={<Wallet size={20} color={colors.textMuted} />}
          label={t('core.agreedPrice')}
          value={money(data.agreement?.finalPrice ?? data.agreedPrice, data.agreement?.currency ?? data.currency)}
          note={isProvider ? undefined : t('core.payAfter')}
        />
        {data.agreement?.conditions ? <Text style={small}>{data.agreement.conditions}</Text> : null}
      </Card>

      <Card>
        <Fold title={t('core.moreDetails')}>
          {data.contact?.phone ? <Text style={small} selectable>{data.contact.phone}</Text> : null}
          {data.contact?.email ? <Text style={small} selectable>{data.contact.email}</Text> : null}
          {(data.statusHistory ?? []).map((event, index) => (
            <View key={`${event.createdAt}-${index}`} style={styles.row}>
              <Text style={[...small, styles.fill]}>{statusLabels.booking(event.toStatus)}</Text>
              <Text style={small}>{date(event.createdAt, { dateStyle: 'medium' })}</Text>
            </View>
          ))}
          <Button
            label={t(isProvider ? 'core.viewOffer' : 'core.youAsked')}
            variant="ghost"
            size="sm"
            onPress={() =>
              router.push({ pathname: isProvider ? '/provider/request/[id]' : '/request/[id]', params: { id: data.requestId } })
            }
          />
        </Fold>
      </Card>

      {isProvider ? null : (
        <BookingPromise
          job={{
            bookingId: id,
            status: data.status,
            providerId: data.providerId,
            serviceId: data.serviceRequest?.serviceId,
            description: data.serviceRequest?.description,
            place: data.serviceRequest?.locationNote,
          }}
        />
      )}
      <Button
        label={t('core.reportProblem')}
        variant="ghost"
        size="sm"
        onPress={() => router.push({ pathname: '/disputes/new', params: { bookingId: data.id } })}
      />
      {canCancel ? <Button label={t('core.cancelBooking')} variant="ghost" size="sm" onPress={() => setCancelOpen(true)} /> : null}
      <ConfirmDialog
        visible={cancelOpen}
        title={t('core.cancelTitle')}
        message={t('core.cancelBody')}
        confirmLabel={t('core.cancelBooking')}
        cancelLabel={t('core.back')}
        destructive
        loading={move.isPending}
        onConfirm={() => move.mutate('CANCELLED')}
        onCancel={() => setCancelOpen(false)}
      />
    </Screen>
  );
}

function Fact({ icon, label, value, note }: { icon: ReactNode; label: string; value: string; note?: string }) {
  const { colors } = useTheme();
  return (
    <View style={styles.fact}>
      {icon}
      <View style={styles.fill}>
        <Text style={[typography.small, { color: colors.textMuted }]}>{label}</Text>
        <Text style={[typography.bodyStrong, { color: colors.text }]}>{value}</Text>
        {note ? <Text style={[typography.small, { color: colors.textSecondary }]}>{note}</Text> : null}
      </View>
    </View>
  );
}

function Stars({ value, onChange, name }: { value: number; onChange: (stars: number) => void; name?: string }) {
  const { colors } = useTheme();
  return (
    <View style={styles.row}>
      {[1, 2, 3, 4, 5].map((stars) => (
        <Pressable
          key={stars}
          accessibilityRole="button"
          accessibilityLabel={`${name ? `${name}: ` : ''}${stars} / 5`}
          accessibilityState={{ selected: value === stars }}
          onPress={() => onChange(stars)}
          style={styles.star}
        >
          <Star
            size={name ? 24 : 34}
            color={stars <= value ? colors.gold : colors.borderStrong}
            fill={stars <= value ? colors.gold : 'transparent'}
          />
        </Pressable>
      ))}
    </View>
  );
}

function ReviewForm({ bookingId, onSent }: { bookingId: string; onSent: () => void }) {
  const { colors } = useTheme();
  const { t, workTitle } = useI18n();
  const [rating, setRating] = useState(0);
  const [details, setDetails] = useState<Partial<Record<(typeof DETAILS)[number]['key'], number>>>({});
  const [comment, setComment] = useState('');
  const [photos, setPhotos] = useState<{ key: string; uri: string; uploading?: boolean }[]>([]);
  const [problem, setProblem] = useState<string | null>(null);

  const send = useMutation({
    mutationFn: () =>
      requestsApi.createReview(bookingId, {
        rating,
        ...details,
        comment: comment.trim() || undefined,
        photoKeys: photos.length ? photos.map((photo) => photo.key) : undefined,
      }),
    onSuccess: onSent,
    onError: (error) => setProblem(toApiError(error).message),
  });

  const addPhotos = async () => {
    const picked = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      selectionLimit: MAX_PHOTOS - photos.length,
      quality: 0.7,
    });
    if (picked.canceled) return;
    for (const asset of picked.assets.slice(0, MAX_PHOTOS - photos.length)) {
      setPhotos((current) => [...current, { key: asset.uri, uri: asset.uri, uploading: true }]);
      try {
        const saved = await filesApi.uploadReviewPhoto(asset);
        setPhotos((current) => current.map((p) => (p.key === asset.uri ? { key: saved.storageKey, uri: asset.uri } : p)));
      } catch (error) {
        setPhotos((current) => current.filter((p) => p.key !== asset.uri));
        setProblem(toApiError(error).message);
      }
    }
  };

  return (
    <Card>
      <Text style={[typography.h3, { color: colors.text }]}>{t('core.howWasJob')}</Text>
      <Stars
        value={rating}
        onChange={(stars) => {
          setRating(stars);
          setProblem(null);
        }}
      />
      <Input label={t('core.reviewText')} value={comment} onChangeText={setComment} multiline numberOfLines={4} maxLength={2000} />
      <View style={[styles.row, styles.wrap]}>
        {photos.map((photo) => (
          <View key={photo.key}>
            <Image source={{ uri: photo.uri }} style={[styles.photo, photo.uploading && styles.uploading]} contentFit="cover" />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('booking.review.removePhoto')}
              hitSlop={10}
              onPress={() => setPhotos((current) => current.filter((p) => p.key !== photo.key))}
              style={[styles.remove, { backgroundColor: colors.danger }]}
            >
              <X size={14} color={colors.white} />
            </Pressable>
          </View>
        ))}
        {photos.length < MAX_PHOTOS ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('core.addPhotos')}
            onPress={() => void addPhotos()}
            style={[styles.photo, styles.add, { borderColor: colors.border }]}
          >
            <ImagePlus size={22} color={colors.primaryDark} />
          </Pressable>
        ) : null}
      </View>
      <Fold title={t('core.moreDetails')}>
        {DETAILS.map(({ key, label }) => (
          <View key={key}>
            <Text style={[typography.small, { color: colors.textSecondary }]}>{t(label)}</Text>
            <Stars name={t(label)} value={details[key] ?? 0} onChange={(stars) => setDetails((current) => ({ ...current, [key]: stars }))} />
          </View>
        ))}
      </Fold>
      {problem ? <Notice message={problem} tone="error" /> : null}
      <Button
        label={t('core.sendReview')}
        loading={send.isPending}
        disabled={photos.some((photo) => photo.uploading)}
        onPress={() => (rating ? send.mutate() : setProblem(t('core.chooseStars')))}
        fullWidth
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  page: { gap: spacing.lg, paddingBottom: spacing.xxxl },
  tight: { gap: spacing.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  wrap: { flexWrap: 'wrap', gap: spacing.md },
  fill: { flex: 1 },
  contact: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  contactButton: { flexGrow: 1 },
  fact: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  star: { minWidth: hit.min, minHeight: hit.min, alignItems: 'center', justifyContent: 'center' },
  photo: { width: 64, height: 64, borderRadius: radius.md },
  uploading: { opacity: 0.4 },
  add: { borderWidth: borderWidth.thin, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center' },
  remove: { position: 'absolute', top: -6, right: -6, width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
});
