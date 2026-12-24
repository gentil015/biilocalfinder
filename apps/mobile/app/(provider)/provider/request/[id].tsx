import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Image as ExpoImage } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  ArrowLeft,
  CalendarDays,
  Check,
  ChevronRight,
  FileText,
  Image as ImageIcon,
  MapPin,
  MessageCircle,
  RefreshCw,
  User,
  X,
} from '@/src/components/icons';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { Modal, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Text } from '@/src/components/ui/Typography';
import { z } from 'zod';
import { usePricingLabel } from '@/src/components/domain/Pricing';
import { Badge } from '@/src/components/ui/Badges';
import { BottomSheet } from '@/src/components/ui/BottomSheet';
import { Button } from '@/src/components/ui/Button';
import { ConfirmDialog } from '@/src/components/ui/ConfirmDialog';
import { Card, SectionHeader } from '@/src/components/ui/Card';
import { AppScreenHeader } from '@/src/components/ui/AppScreenHeader';
import { FormInput } from '@/src/components/ui/FormInput';
import { IconButton } from '@/src/components/ui/IconButton';
import { Notice, type NoticeTone } from '@/src/components/ui/Notice';
import { Screen } from '@/src/components/ui/Screen';
import { ListSkeleton } from '@/src/components/ui/Skeleton';
import { ErrorState } from '@/src/components/ui/States';
import { useI18n, type TranslationKey } from '@/src/i18n';
import { queryKeys, useQuotes, useRequest } from '@/src/hooks/queries';
import { requestsApi } from '@/src/services/api/endpoints/requests';
import { toApiError } from '@/src/services/api/errors';
import { useTheme } from '@/src/theme/ThemeProvider';
import { radius as radiusTokens, spacing } from '@/src/theme/metrics';
import { formatDate, formatMoney, formatTime, humanize } from '@/src/utils/format';
import { quoteFormSchema } from '@/src/utils/validation';
import type { QuoteItem, QuoteRevision, QuoteStatus, ServiceRequestItem } from '@/src/types/api';

type Values = z.infer<typeof quoteFormSchema>;
type NoticeState = { message: string; tone: NoticeTone } | null;
type Tone = 'neutral' | 'success' | 'warning' | 'danger' | 'accent';
type StepIcon = 'quote' | 'check' | 'message' | 'closed';
type RevisionRef = { quote: QuoteItem; revision: QuoteRevision };
type StepView = { title: TranslationKey; message: TranslationKey; icon: StepIcon };

const EMPTY_QUOTES: QuoteItem[] = [];

function requestTone(status: string): Tone {
  if (status === 'CANCELLED' || status === 'EXPIRED') return 'danger';
  if (status === 'ACCEPTED' || status === 'BOOKED') return 'success';
  if (status === 'QUOTED' || status === 'NEGOTIATING') return 'accent';
  return status === 'OPEN' ? 'warning' : 'neutral';
}

function quoteTone(status: QuoteStatus | string): Tone {
  if (status === 'ACCEPTED') return 'success';
  if (status === 'PENDING') return 'accent';
  if (status === 'REJECTED' || status === 'CANCELLED' || status === 'EXPIRED') return 'danger';
  return 'neutral';
}

function requestStatusKey(status: string): TranslationKey {
  if (status === 'OPEN') return 'journey.step.sent.label';
  if (status === 'QUOTED' || status === 'NEGOTIATING') return 'journey.step.discussing.label';
  if (status === 'ACCEPTED') return 'booking.statusAccepted';
  if (status === 'BOOKED') return 'journey.step.confirmed.label';
  if (status === 'CANCELLED') return 'booking.statusCancelled';
  if (status === 'EXPIRED') return 'booking.statusExpired';
  return 'journey.step.sent.label';
}

function quoteStatusKey(status: string): TranslationKey {
  if (status === 'ACCEPTED') return 'booking.statusAccepted';
  if (status === 'PENDING') return 'booking.statusPending';
  if (status === 'REJECTED' || status === 'CANCELLED') return 'booking.statusCancelled';
  if (status === 'EXPIRED') return 'booking.statusExpired';
  return 'booking.statusUpdated';
}

function formatAttributeValue(value: unknown): string {
  if (value === undefined || value === null) return '—';
  if (Array.isArray(value)) return value.map(formatAttributeValue).join(', ');
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

function requestImages(value: unknown): Array<{ uri?: string; label: string }> {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (typeof item === 'string' && item) {
      return [{ uri: /^https?:\/\//.test(item) ? item : undefined, label: item }];
    }
    if (item && typeof item === 'object') {
      const raw = item as { url?: string | null; storageKey?: string | null };
      const label = raw.url ?? raw.storageKey;
      if (!label) return [];
      return [{ uri: /^https?:\/\//.test(label) ? label : undefined, label }];
    }
    return [];
  });
}

function createdAt(value: { createdAt: string }): number {
  const parsed = Date.parse(value.createdAt);
  return Number.isFinite(parsed) ? parsed : 0;
}

function findPendingRevision(quotes: QuoteItem[]): RevisionRef | null {
  for (const quote of quotes) {
    const revision = quote.revisions?.find((item) => item.status === 'PENDING');
    if (revision) return { quote, revision };
  }
  return null;
}

function stepFor(status: string, pendingClientRevision: RevisionRef | null): StepView {
  if (status === 'CANCELLED' || status === 'EXPIRED') {
    return {
      title: 'provider.requestDetail.step.closed.title',
      message: 'provider.requestDetail.step.closed.body',
      icon: 'closed',
    };
  }
  if (status === 'ACCEPTED' || status === 'BOOKED') {
    return {
      title: 'provider.requestDetail.step.secured.title',
      message: 'provider.requestDetail.step.secured.body',
      icon: 'check',
    };
  }
  if (pendingClientRevision) {
    return {
      title: 'provider.requestDetail.step.reply.title',
      message: 'provider.requestDetail.step.reply.body',
      icon: 'check',
    };
  }
  if (status === 'QUOTED') {
    return {
      title: 'provider.requestDetail.step.quoted.title',
      message: 'provider.requestDetail.step.quoted.body',
      icon: 'message',
    };
  }
  if (status === 'NEGOTIATING') {
    return {
      title: 'provider.requestDetail.step.negotiating.title',
      message: 'provider.requestDetail.step.negotiating.body',
      icon: 'message',
    };
  }
  return {
    title: 'provider.requestDetail.step.ready.title',
    message: 'provider.requestDetail.step.ready.body',
    icon: 'quote',
  };
}

export default function ProviderRequestDetailScreen() {
  const { id, price, estimatedDuration, description } = useLocalSearchParams<{
    id: string;
    price?: string;
    estimatedDuration?: string;
    description?: string;
  }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { colors, spacing, radius, typography, borderWidth, hit, layout } = useTheme();
  const { t } = useI18n();
  const pricingLabel = usePricingLabel();
  const [showQuote, setShowQuote] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [showOffering, setShowOffering] = useState(false);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [notice, setNotice] = useState<NoticeState>(null);
  const hydratedQuoteRef = useRef<string | null>(null);
  const request = useRequest(id);
  const quotes = useQuotes(id);
  const {
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<Values>({
    resolver: zodResolver(quoteFormSchema),
    defaultValues: { requestId: id ?? '', price: '', estimatedDuration: '', description: '', materials: '' },
  });

  useEffect(() => {
    if (!id || hydratedQuoteRef.current === id) return;
    const parsedPrice = typeof price === 'string' && price.trim() !== '' && Number.isFinite(Number(price)) ? price : '';
    reset({
      requestId: id,
      price: parsedPrice,
      estimatedDuration: typeof estimatedDuration === 'string' ? estimatedDuration : '',
      description: typeof description === 'string' ? description : '',
      materials: '',
    });
    hydratedQuoteRef.current = id;
  }, [id, price, estimatedDuration, description, reset]);

  useEffect(() => {
    setShowHistory(false);
    setShowOffering(false);
    setSelectedImage(null);
  }, [id]);

  const invalidate = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.request(id) }),
      queryClient.invalidateQueries({ queryKey: queryKeys.quotes(id) }),
      queryClient.invalidateQueries({ queryKey: queryKeys.incomingRequests }),
    ]);
  };
  const createQuote = useMutation({
    mutationFn: (values: Values) =>
      requestsApi.createQuote({
        requestId: values.requestId,
        price: Number(values.price),
        currency: request.data?.serviceOffering?.currency ?? undefined,
        estimatedDuration: values.estimatedDuration || undefined,
        description: values.description || undefined,
        materials: values.materials || undefined,
      }),
    onSuccess: async () => {
      await invalidate();
      setShowQuote(false);
      reset({ requestId: id ?? '', price: '', estimatedDuration: '', description: '', materials: '' });
      setNotice({ message: t('provider.requestDetail.quoteSentNotice'), tone: 'success' });
    },
    onError: (error) => setNotice({ message: toApiError(error).message, tone: 'error' }),
  });

  const revisionResponse = useMutation({
    mutationFn: ({ revisionId, action }: { revisionId: string; action: 'accept' | 'reject' }) =>
      action === 'accept' ? requestsApi.acceptRevision(revisionId) : requestsApi.rejectRevision(revisionId),
    onSuccess: async (_result, variables) => {
      await invalidate();
      setNotice({
        message: variables.action === 'accept' ? t('provider.requestDetail.offerAccepted') : t('provider.requestDetail.offerDeclined'),
        tone: 'success',
      });
    },
    onError: (error) => setNotice({ message: toApiError(error).message, tone: 'error' }),
  });

  const [skipOpen, setSkipOpen] = useState(false);
  const declineRequest = useMutation({
    mutationFn: (requestId: string) => requestsApi.decline(requestId),
    onSuccess: async () => {
      await invalidate();
      router.push('/provider/requests');
    },
    onError: (error) => setNotice({ message: toApiError(error).message || t('requestActions.error'), tone: 'error' }),
  });

  const quoteList = quotes.data ?? EMPTY_QUOTES;
  const pendingRevision = useMemo(() => findPendingRevision(quoteList), [quoteList]);
  const pendingClientRevision = pendingRevision?.revision.proposedBy === 'CLIENT' ? pendingRevision : null;
  const latestQuote = useMemo(() => [...quoteList].sort((a, b) => createdAt(b) - createdAt(a))[0] ?? null, [quoteList]);
  const earlierRevisions = useMemo(
    () =>
      quoteList
        .flatMap((quote) =>
          (quote.revisions ?? [])
            .filter((revision) => revision.id !== pendingRevision?.revision.id)
            .map((revision) => ({ quote, revision })),
        )
        .sort((a, b) => createdAt(b.revision) - createdAt(a.revision)),
    [quoteList, pendingRevision?.revision.id],
  );

  if (!id) {
    return (
      <Screen>
        <ErrorState title={t('provider.requestDetail.notFoundTitle')} message={t('provider.requestDetail.notFoundBody')} />
      </Screen>
    );
  }
  if (request.isPending) {
    return (
      <Screen>
        <AppScreenHeader title={t('provider.requestDetail.eyebrow')} eyebrow={t('provider.requestDetail.loading')} />
        <ListSkeleton rows={2} />
      </Screen>
    );
  }
  if (request.isError || !request.data) {
    return (
      <Screen>
        <AppScreenHeader title={t('provider.requestDetail.eyebrow')} eyebrow={t('provider.requests.eyebrow')} />
        <ErrorState message={t('provider.requestDetail.loadError')} onRetry={() => void request.refetch()} />
      </Screen>
    );
  }

  const data = request.data;
  const step = stepFor(data.status, pendingClientRevision);
  const canQuote = ['OPEN', 'QUOTED', 'NEGOTIATING'].includes(data.status);
  const clientName = [data.client?.firstName, data.client?.lastName].filter(Boolean).join(' ') || t('booking.client');
  const assignedName = data.assignedTo
    ? [data.assignedTo.firstName, data.assignedTo.lastName].filter(Boolean).join(' ')
    : '';
  const serviceName = data.service?.name ?? humanize(String(data.serviceId));
  const images = requestImages(data.images);
  const visibleImages = images.filter((image) => image.uri);
  const attachmentLabels = images.filter((image) => !image.uri).map((image) => image.label);
  const clientAnswers: Array<{ label: string; value: string }> = (data.attributeSnapshots ?? [])
    .map((snapshot) => ({
      label: snapshot.label ?? snapshot.name ?? snapshot.attributeName ?? t('provider.requestDetail.detailFallback'),
      value: formatAttributeValue(snapshot.value ?? snapshot.attributeValue ?? snapshot.displayValue),
    }))
    .filter((answer) => answer.value !== '—');
  if (data.additionalNotes?.trim()) {
    clientAnswers.push({ label: t('provider.requestDetail.notes'), value: data.additionalNotes.trim() });
  }
  const revisionResponseState = revisionResponse.isPending ? revisionResponse.variables : undefined;
  const cardStyle = {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: borderWidth.thin,
    borderRadius: radius.lg,
  };
  const stepColors = {
    quote: { foreground: colors.primaryDark, background: colors.primarySoft },
    check: { foreground: colors.success, background: colors.primarySoft },
    message: { foreground: colors.primaryDark, background: colors.goldSoft },
    closed: { foreground: colors.textMuted, background: colors.surfaceAlt },
  }[step.icon];
  const refresh = () => void Promise.all([request.refetch(), quotes.refetch()]);
  const openQuote = () => {
    setNotice(null);
    setShowQuote(true);
  };

  return (
    <Screen
      padded={false}
      edges={['top', 'bottom']}
      contentStyle={{ gap: spacing.lg, paddingBottom: spacing.xxl, maxWidth: layout.maxContentWidth, width: '100%' }}
    >
      <View
        style={[
          styles.hero,
          { backgroundColor: colors.primaryDark, paddingHorizontal: spacing.lg, paddingTop: spacing.md, paddingBottom: spacing.xl },
        ]}
      >
        <View style={styles.heroTop}>
          <IconButton
            icon={<ArrowLeft size={20} color={colors.white} />}
            label={t('provider.requestDetail.back')}
            variant="ghost"
            size={hit.min}
            onPress={() => router.back()}
          />
          <View style={styles.heroHeading}>
            <Text style={[typography.eyebrow, { color: colors.goldSoft }]}>{t('provider.requestDetail.eyebrow')}</Text>
            <Text style={[typography.h2, { color: colors.white }]} numberOfLines={2}>
              {data.title}
            </Text>
          </View>
          <IconButton
            icon={<RefreshCw size={19} color={colors.white} />}
            label={t('provider.requestDetail.refresh')}
            variant="ghost"
            size={hit.min}
            disabled={request.isFetching || quotes.isFetching}
            onPress={refresh}
          />
        </View>
        <View style={styles.heroMeta}>
          <Badge label={t(requestStatusKey(data.status))} tone={requestTone(data.status)} />
          <Text style={[typography.small, { color: colors.white }]}>
            {serviceName} · {clientName}
          </Text>
        </View>
      </View>

      <View style={[styles.body, { paddingHorizontal: spacing.lg }]}>
        <Card variant="elevated" style={cardStyle}>
          <View style={styles.stepHeader}>
            <View style={[styles.stepIcon, { backgroundColor: stepColors.background }]}>
              <StepGlyph icon={step.icon} color={stepColors.foreground} />
            </View>
            <View style={styles.stepText}>
              <Text style={[typography.h3, { color: colors.text }]}>{t(step.title)}</Text>
              <Text style={[typography.small, { color: colors.textSecondary }]}>{t(step.message)}</Text>
            </View>
          </View>
        </Card>

        {canQuote || data.booking || data.conversationId ? (
          <View style={styles.buttonRow}>
            {data.booking ? (
              <Button
                label={t('core.openBooking')}
                style={styles.flexButton}
                onPress={() => router.push({ pathname: '/booking/[id]', params: { id: data.booking!.id } })}
              />
            ) : canQuote ? (
              <Button
                label={t('core.sendPrice')}
                style={styles.flexButton}
                disabled={declineRequest.isPending}
                onPress={openQuote}
              />
            ) : null}
            {data.conversationId ? (
              <Button
                label={t('core.message')}
                variant="secondary"
                icon={<MessageCircle size={16} color={colors.primaryDark} />}
                style={styles.flexButton}
                onPress={() => router.push({ pathname: '/messages/[id]', params: { id: data.conversationId! } })}
              />
            ) : null}
            {canQuote && !data.quotes?.length ? (
              <Button label={t('core.skip')} variant="ghost" loading={declineRequest.isPending} onPress={() => setSkipOpen(true)} />
            ) : null}
          </View>
        ) : null}
        <ConfirmDialog
          visible={skipOpen}
          title={t('core.skipTitle')}
          message={t('core.skipBody')}
          confirmLabel={t('core.skipConfirm')}
          onConfirm={() => {
            setSkipOpen(false);
            setNotice(null);
            declineRequest.mutate(id);
          }}
          onCancel={() => setSkipOpen(false)}
        />

        {notice ? <Notice message={notice.message} tone={notice.tone} /> : null}

        {pendingClientRevision ? (
          <Card variant="elevated" style={cardStyle}>
            <View style={styles.softBox}>
              <DetailRow label={t('provider.requestDetail.clientPrice')} value={formatMoney(pendingClientRevision.revision.price)} />
              {pendingClientRevision.revision.message ? (
                <Text style={[typography.small, { color: colors.textSecondary }]}>
                  “{pendingClientRevision.revision.message}”
                </Text>
              ) : null}
              {pendingClientRevision.revision.proposedDate ? (
                <DetailRow label={t('provider.requestDetail.proposedDate')} value={formatDate(pendingClientRevision.revision.proposedDate)} />
              ) : null}
              <View style={styles.buttonRow}>
                <Button
                  label={t('provider.requestDetail.acceptOffer')}
                  size="sm"
                  style={styles.flexButton}
                  disabled={Boolean(revisionResponseState)}
                  loading={
                    revisionResponseState?.revisionId === pendingClientRevision.revision.id &&
                    revisionResponseState.action === 'accept'
                  }
                  onPress={() => revisionResponse.mutate({ revisionId: pendingClientRevision.revision.id, action: 'accept' })}
                />
                <Button
                  label={t('provider.requestDetail.declineOffer')}
                  size="sm"
                  variant="secondary"
                  style={styles.flexButton}
                  disabled={Boolean(revisionResponseState)}
                  loading={
                    revisionResponseState?.revisionId === pendingClientRevision.revision.id &&
                    revisionResponseState.action === 'reject'
                  }
                  onPress={() => revisionResponse.mutate({ revisionId: pendingClientRevision.revision.id, action: 'reject' })}
                />
              </View>
              {canQuote ? (
                <Button label={t('provider.requestDetail.differentQuote')} size="sm" variant="ghost" onPress={openQuote} fullWidth />
              ) : null}
            </View>
          </Card>
        ) : null}

        <View style={styles.section}>
          <SectionHeader title={t('provider.requests.requirements')} />
          <Card variant="elevated" style={cardStyle}>
            {data.description ? (
              <Text style={[typography.body, { color: colors.textSecondary }]}>{data.description}</Text>
            ) : null}

            <View style={styles.factGrid}>
              <FactTile
                icon={<CalendarDays size={17} color={colors.primaryDark} />}
                label={t('requests.simple.when')}
                value={`${formatDate(data.preferredDate)}${data.preferredTime ? ` · ${formatTime(data.preferredTime)}` : ''}`}
              />
              <FactTile
                icon={<MapPin size={17} color={colors.primaryDark} />}
                label={t('request.location')}
                value={data.location?.label ?? data.location?.city ?? data.locationNote ?? t('request.noLocation')}
              />
              <FactTile icon={<User size={17} color={colors.primaryDark} />} label={t('booking.client')} value={clientName} />
            </View>

            {data.serviceOffering ? (
              <View style={[styles.softBox, { backgroundColor: colors.surfaceAlt, borderRadius: radius.md }]}>
                <View style={styles.offeringHeader}>
                  <FileText size={17} color={colors.primaryDark} />
                  <Text style={[typography.eyebrow, { color: colors.textMuted }]}>{t('requests.simple.selectedService')}</Text>
                </View>
                <View style={styles.offeringRow}>
                  <Text style={[typography.bodyStrong, { color: colors.text, flex: 1 }]}>
                    {data.serviceOffering.title ?? serviceName}
                  </Text>
                  <Button
                    label={t('catalog.viewDetails')}
                    size="sm"
                    variant="ghost"
                    icon={<ChevronRight size={15} />}
                    onPress={() => setShowOffering(true)}
                  />
                </View>
              </View>
            ) : null}

            {assignedName ? <DetailRow label={t('provider.requestDetail.assignedTo')} value={assignedName} /> : null}
          </Card>
        </View>

        {clientAnswers.length ? (
          <View style={styles.section}>
            <SectionHeader
              title={t('provider.requestDetail.answers')}
              subtitle={t('provider.requestDetail.answersCount', { count: clientAnswers.length })}
            />
            <Card variant="elevated" style={cardStyle}>
              {clientAnswers.map((answer, index) => (
                <View
                  key={`${answer.label}-${index}`}
                  style={[styles.answerRow, { backgroundColor: colors.surfaceAlt, borderRadius: radius.md }]}
                >
                  <Text style={[typography.caption, { color: colors.textMuted }]}>{answer.label}</Text>
                  <Text style={[typography.bodyStrong, { color: colors.text }]}>{answer.value}</Text>
                </View>
              ))}
            </Card>
          </View>
        ) : null}

        {images.length ? (
          <View style={styles.section}>
            <SectionHeader
              title={t('provider.requestDetail.photos')}
              subtitle={t('provider.requestDetail.photosCount', { count: images.length })}
            />
            <Card variant="elevated" style={cardStyle}>
              {visibleImages.length ? (
                <View style={styles.photoRow}>
                  {visibleImages.map((image, index) => (
                    <Pressable
                      key={`${image.label}-${index}`}
                      accessibilityRole="button"
                      accessibilityLabel={t('provider.requestDetail.openPhoto', { count: index + 1 })}
                      onPress={() => setSelectedImage(image.uri ?? null)}
                      style={({ pressed }) => [styles.photoButton, pressed && styles.pressed]}
                    >
                      <ExpoImage
                        source={{ uri: image.uri! }}
                        style={styles.photo}
                        contentFit="cover"
                        cachePolicy="memory-disk"
                      />
                    </Pressable>
                  ))}
                </View>
              ) : (
                <View style={styles.photoPlaceholder}>
                  <ImageIcon size={18} color={colors.textMuted} />
                  <Text style={[typography.small, { color: colors.textMuted }]}>{t('provider.requestDetail.photosUnavailable')}</Text>
                </View>
              )}
              {attachmentLabels.length ? (
                <Text style={[typography.caption, { color: colors.textMuted }]} numberOfLines={2}>
                  {t('provider.requestDetail.attachLabels', { labels: attachmentLabels.join(', ') })}
                </Text>
              ) : null}
            </Card>
          </View>
        ) : null}

        {latestQuote ? (
          <View style={styles.section}>
            <SectionHeader
              title={t('provider.requestDetail.quote')}
              subtitle={t('provider.requestDetail.quoteSent', { date: formatDate(latestQuote.createdAt) })}
            />
            <QuoteSummary
              quote={latestQuote}
              pendingRevision={pendingRevision}
              earlierRevisionCount={earlierRevisions.length}
              onViewHistory={() => setShowHistory(true)}
              cardStyle={cardStyle}
            />
          </View>
        ) : null}
      </View>

      <BottomSheet
        visible={showQuote && canQuote}
        title={t('provider.requestDetail.quoteSheet')}
        onClose={() => setShowQuote(false)}
        footer={
          <Button
            label={t('provider.requestDetail.submitQuote')}
            onPress={handleSubmit((values) => createQuote.mutate(values))}
            loading={createQuote.isPending}
            fullWidth
          />
        }
      >
        <View style={styles.sheetContent}>
          <Text style={[typography.small, { color: colors.textMuted }]}>
            {t('provider.requestDetail.forRequest', { title: data.title })}
          </Text>
          <FormInput label={t('pricing.yourPrice')} control={control} name="price" error={errors.price?.message} keyboardType="numeric" required />
          <FormInput
            label={t('provider.services.durationLabel')}
            control={control}
            name="estimatedDuration"
            error={errors.estimatedDuration?.message}
            placeholder={t('provider.services.durationPlaceholder')}
            optional
          />
          <FormInput
            label={t('provider.requestDetail.included')}
            control={control}
            name="description"
            error={errors.description?.message}
            multiline
            numberOfLines={3}
            optional
          />
          <FormInput
            label={t('provider.requestDetail.materials')}
            control={control}
            name="materials"
            error={errors.materials?.message}
            multiline
            numberOfLines={2}
            optional
          />
        </View>
      </BottomSheet>

      <BottomSheet
        visible={showOffering && Boolean(data.serviceOffering)}
        title={t('requests.simple.selectedService')}
        onClose={() => setShowOffering(false)}
      >
        {data.serviceOffering ? (
          <View style={styles.sheetContent}>
            <Text style={[typography.h3, { color: colors.text }]}>{data.serviceOffering.title ?? serviceName}</Text>
            {data.serviceOffering.description ? (
              <Text style={[typography.body, { color: colors.textSecondary }]}>{data.serviceOffering.description}</Text>
            ) : null}
            <DetailRow label={t('requestDetail.price')} value={pricingLabel(data.serviceOffering)} />
            {data.serviceOffering.duration != null ? (
              <DetailRow label={t('provider.services.durationLabel')} value={String(data.serviceOffering.duration)} />
            ) : null}
            {data.serviceOffering.availabilityNote ? (
              <Text style={[typography.small, { color: colors.textSecondary }]}>
                {data.serviceOffering.availabilityNote}
              </Text>
            ) : null}
          </View>
        ) : null}
      </BottomSheet>

      <BottomSheet visible={showHistory} title={t('provider.requestDetail.quoteUpdates')} onClose={() => setShowHistory(false)}>
        <View style={styles.sheetContent}>
          {earlierRevisions.map(({ revision }) => (
            <View
              key={revision.id}
              style={[
                styles.softBox,
                { backgroundColor: colors.surfaceAlt, borderRadius: radius.md },
              ]}
            >
              <View style={styles.rowBetween}>
                <Text style={[typography.bodyStrong, { color: colors.text }]}>{formatMoney(revision.price)}</Text>
                <Badge label={t(quoteStatusKey(revision.status))} tone={quoteTone(revision.status)} />
              </View>
              <Text style={[typography.caption, { color: colors.textMuted }]}>{formatDate(revision.createdAt)}</Text>
              {revision.message ? <Text style={[typography.small, { color: colors.textSecondary }]}>{revision.message}</Text> : null}
            </View>
          ))}
        </View>
      </BottomSheet>

      <Modal
        visible={Boolean(selectedImage)}
        transparent
        presentationStyle="overFullScreen"
        onRequestClose={() => setSelectedImage(null)}
      >
        {selectedImage ? (
          <View style={styles.imageViewer}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('provider.requestDetail.closePhoto')}
              style={StyleSheet.absoluteFill}
              onPress={() => setSelectedImage(null)}
            />
            <View style={styles.imageViewerHeader}>
              <IconButton
                icon={<X size={20} color={colors.white} />}
                label={t('provider.requestDetail.closePhoto')}
                variant="ghost"
                size={hit.min}
                onPress={() => setSelectedImage(null)}
              />
            </View>
            <ExpoImage source={{ uri: selectedImage }} style={styles.fullImage} contentFit="contain" />
          </View>
        ) : null}
      </Modal>
    </Screen>
  );
}

function StepGlyph({ icon, color }: { icon: StepIcon; color: string }) {
  if (icon === 'check') return <Check size={20} color={color} />;
  if (icon === 'message') return <MessageCircle size={20} color={color} />;
  if (icon === 'closed') return <X size={20} color={color} />;
  return <FileText size={20} color={color} />;
}

function FactTile({ icon, label, value }: { icon: ReactNode; label: string; value: string }) {
  const { colors, typography, spacing, radius, borderWidth } = useTheme();
  return (
    <View
      style={[
        styles.factTile,
        { backgroundColor: colors.surfaceAlt, borderColor: colors.border, borderWidth: borderWidth.thin, borderRadius: radius.md },
      ]}
    >
      <View style={styles.factLabel}>
        {icon}
        <Text style={[typography.caption, { color: colors.textMuted }]}>{label}</Text>
      </View>
      <Text style={[typography.small, { color: colors.text }]}>{value}</Text>
    </View>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  const { colors, typography, spacing } = useTheme();
  return (
    <View style={[styles.rowBetween, { gap: spacing.sm }]}>
      <Text style={[typography.caption, { color: colors.textMuted }]}>{label}</Text>
      <Text style={[typography.small, { color: colors.text, flexShrink: 1, textAlign: 'right' }]}>{value}</Text>
    </View>
  );
}

function QuoteSummary({
  quote,
  pendingRevision,
  earlierRevisionCount,
  onViewHistory,
  cardStyle,
}: {
  quote: QuoteItem;
  pendingRevision: RevisionRef | null;
  earlierRevisionCount: number;
  onViewHistory: () => void;
  cardStyle: StyleProp<ViewStyle>;
}) {
  const { colors, radius, typography } = useTheme();
  const { t } = useI18n();
  const needsProviderResponse = pendingRevision?.revision.proposedBy === 'CLIENT';
  return (
    <Card variant="elevated" style={cardStyle}>
      <View style={styles.rowBetween}>
        <Text style={[typography.bodyStrong, { color: colors.text }]}>{t('provider.requestDetail.quote')}</Text>
        <Badge label={t(quoteStatusKey(quote.status))} tone={quoteTone(quote.status)} />
      </View>
      <Text style={[typography.h2, { color: colors.primaryDark }]}>{formatMoney(quote.price, quote.currency)}</Text>
      <View style={styles.quoteMeta}>
        <Text style={[typography.caption, { color: colors.textMuted }]}>{formatDate(quote.createdAt)}</Text>
        {quote.estimatedDuration ? (
          <Text style={[typography.caption, { color: colors.textMuted }]}>{String(quote.estimatedDuration)}</Text>
        ) : null}
      </View>
      {quote.description ? <Text style={[typography.small, { color: colors.textSecondary }]}>{quote.description}</Text> : null}
      {quote.materials ? (
        <Text style={[typography.caption, { color: colors.textMuted }]}>
          {t('provider.requestDetail.materialPrefix', { materials: quote.materials })}
        </Text>
      ) : null}

      {pendingRevision ? (
        <View style={[styles.softBox, { backgroundColor: colors.surfaceAlt, borderRadius: radius.md }]}>
          <View style={styles.rowBetween}>
            <Text style={[typography.bodyStrong, { color: colors.text, flexShrink: 1 }]}>
              {needsProviderResponse ? t('provider.requestDetail.offerFromClient') : t('provider.requestDetail.offerFromYou')}
            </Text>
            <Badge label={formatMoney(pendingRevision.revision.price)} tone="accent" />
          </View>
          <Text style={[typography.caption, { color: colors.textMuted }]}>{formatDate(pendingRevision.revision.createdAt)}</Text>
          {pendingRevision.revision.message ? (
            <Text style={[typography.small, { color: colors.textSecondary }]}>{pendingRevision.revision.message}</Text>
          ) : null}
          <Text style={[typography.caption, { color: colors.textMuted }]}>
            {needsProviderResponse ? t('provider.requestDetail.respondAbove') : t('provider.requestDetail.waitingClient')}
          </Text>
        </View>
      ) : null}

      {earlierRevisionCount > 0 ? (
        <Button
          label={t('provider.requestDetail.earlierUpdates', { count: earlierRevisionCount })}
          size="sm"
          variant="ghost"
          icon={<ChevronRight size={15} />}
          onPress={onViewHistory}
          fullWidth
        />
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  hero: { gap: spacing.lg },
  heroTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  heroHeading: { flex: 1, gap: spacing.xs },
  heroMeta: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap' },
  body: { gap: spacing.xs },
  section: { marginTop: spacing.md, gap: spacing.xs },
  stepHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  stepIcon: { width: 42, height: 42, borderRadius: radiusTokens.md, alignItems: 'center', justifyContent: 'center' },
  stepText: { flex: 1, gap: spacing.xs },
  softBox: { padding: spacing.md, gap: spacing.sm },
  buttonRow: { flexDirection: 'row', gap: spacing.sm },
  flexButton: { flex: 1 },
  factGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  factTile: { flexGrow: 1, flexBasis: '46%', padding: spacing.md, gap: spacing.xs },
  factLabel: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  answerRow: { padding: spacing.md, gap: spacing.xs },
  offeringHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  offeringRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  photoRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  photoButton: { borderRadius: radiusTokens.md, overflow: 'hidden' },
  photo: { width: 76, height: 76 },
  photoPlaceholder: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  pressed: { opacity: 0.75 },
  quoteMeta: { flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  sheetContent: { gap: spacing.md },
  imageViewer: { flex: 1, backgroundColor: '#000', alignItems: 'center', justifyContent: 'center' },
  imageViewerHeader: { position: 'absolute', top: 48, left: 16, zIndex: 1 },
  fullImage: { width: '100%', flex: 1 },
});
