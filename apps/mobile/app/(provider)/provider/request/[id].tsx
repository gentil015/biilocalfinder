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
  Send,
  User,
  Wallet,
  X,
} from 'lucide-react-native';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { Modal, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { z } from 'zod';
import { Badge } from '@/src/components/ui/Badges';
import { BottomSheet } from '@/src/components/ui/BottomSheet';
import { Button } from '@/src/components/ui/Button';
import { Card, SectionHeader } from '@/src/components/ui/Card';
import { AppScreenHeader } from '@/src/components/ui/AppScreenHeader';
import { FormInput } from '@/src/components/ui/FormInput';
import { IconButton } from '@/src/components/ui/IconButton';
import { Notice, type NoticeTone } from '@/src/components/ui/Notice';
import { Screen } from '@/src/components/ui/Screen';
import { ListSkeleton } from '@/src/components/ui/Skeleton';
import { ErrorState } from '@/src/components/ui/States';
import { queryKeys, useQuotes, useRequest } from '@/src/hooks/queries';
import { requestsApi } from '@/src/services/api/endpoints/requests';
import { toApiError } from '@/src/services/api/errors';
import { useTheme } from '@/src/theme/ThemeProvider';
import { radius as radiusTokens, spacing } from '@/src/theme/metrics';
import { formatDate, formatMoney, formatTime, humanize, statusLabel } from '@/src/utils/format';
import { quoteFormSchema } from '@/src/utils/validation';
import type { QuoteItem, QuoteRevision, QuoteStatus, ServiceRequestItem } from '@/src/types/api';

type Values = z.infer<typeof quoteFormSchema>;
type NoticeState = { message: string; tone: NoticeTone } | null;
type Tone = 'neutral' | 'success' | 'warning' | 'danger' | 'accent';
type StepIcon = 'quote' | 'check' | 'message' | 'closed';
type RevisionRef = { quote: QuoteItem; revision: QuoteRevision };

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

function formatBudget(min?: number | null, max?: number | null): string {
  if (min === null && max === null) return 'Not specified';
  if (min !== null && min !== undefined && max !== null && max !== undefined) {
    return `${formatMoney(min)} – ${formatMoney(max)}`;
  }
  const value = max ?? min;
  return value === null || value === undefined ? 'Not specified' : formatMoney(value);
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

function stepFor(
  data: ServiceRequestItem,
  pendingClientRevision: RevisionRef | null,
): { eyebrow: string; title: string; message: string; icon: StepIcon; cta?: string } {
  if (data.status === 'CANCELLED' || data.status === 'EXPIRED') {
    return {
      eyebrow: 'REQUEST CLOSED',
      title: 'No action needed',
      message: 'This request is no longer accepting quotes.',
      icon: 'closed',
    };
  }
  if (data.status === 'ACCEPTED' || data.status === 'BOOKED') {
    return {
      eyebrow: 'JOB SECURED',
      title: 'The client accepted your quote',
      message: 'Coordinate the details and schedule in Messages.',
      icon: 'check',
      cta: 'Open messages',
    };
  }
  if (pendingClientRevision) {
    return {
      eyebrow: 'NEEDS YOUR REPLY',
      title: 'The client sent a counter-offer',
      message: 'Accept it or decline it to keep the quote moving.',
      icon: 'check',
    };
  }
  if (data.status === 'QUOTED') {
    return {
      eyebrow: 'QUOTE SENT',
      title: 'Waiting for the client',
      message: 'You can send an updated quote if you need to change your offer.',
      icon: 'message',
      cta: 'Update quote',
    };
  }
  if (data.status === 'NEGOTIATING') {
    return {
      eyebrow: 'NEGOTIATION',
      title: 'Review the latest offer',
      message: 'Check the counter-offer below, or send a new quote.',
      icon: 'message',
      cta: 'Send another quote',
    };
  }
  return {
    eyebrow: 'READY TO QUOTE',
    title: 'Win this job',
    message: 'Send your price, timing, and what is included.',
    icon: 'quote',
    cta: 'Create quote',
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
        estimatedDuration: values.estimatedDuration || undefined,
        description: values.description || undefined,
        materials: values.materials || undefined,
      }),
    onSuccess: async () => {
      await invalidate();
      setShowQuote(false);
      reset({ requestId: id ?? '', price: '', estimatedDuration: '', description: '', materials: '' });
      setNotice({ message: 'Quote sent to the client.', tone: 'success' });
    },
    onError: (error) => setNotice({ message: toApiError(error).message, tone: 'error' }),
  });

  const revisionResponse = useMutation({
    mutationFn: ({ revisionId, action }: { revisionId: string; action: 'accept' | 'reject' }) =>
      action === 'accept' ? requestsApi.acceptRevision(revisionId) : requestsApi.rejectRevision(revisionId),
    onSuccess: async (_result, variables) => {
      await invalidate();
      setNotice({
        message: variables.action === 'accept' ? 'Counter-offer accepted. Your quote was updated.' : 'Counter-offer declined.',
        tone: 'success',
      });
    },
    onError: (error) => setNotice({ message: toApiError(error).message, tone: 'error' }),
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
        <ErrorState title="Request not found" message="This request could not be identified." />
      </Screen>
    );
  }
  if (request.isPending) {
    return (
      <Screen>
        <AppScreenHeader title="Job request" eyebrow="Loading" />
        <ListSkeleton rows={2} />
      </Screen>
    );
  }
  if (request.isError || !request.data) {
    return (
      <Screen>
        <AppScreenHeader title="Job request" eyebrow="Incoming work" />
        <ErrorState message="Request not found." onRetry={() => void request.refetch()} />
      </Screen>
    );
  }

  const data = request.data;
  const step = stepFor(data, pendingClientRevision);
  const canQuote = ['OPEN', 'QUOTED', 'NEGOTIATING'].includes(data.status);
  const clientName = [data.client?.firstName, data.client?.lastName].filter(Boolean).join(' ') || 'Client';
  const assignedName = data.assignedTo
    ? [data.assignedTo.firstName, data.assignedTo.lastName].filter(Boolean).join(' ')
    : '';
  const serviceName = data.service?.name ?? humanize(String(data.serviceId));
  const images = requestImages(data.images);
  const visibleImages = images.filter((image) => image.uri);
  const attachmentLabels = images.filter((image) => !image.uri).map((image) => image.label);
  const clientAnswers: Array<{ label: string; value: string }> = (data.attributeSnapshots ?? [])
    .map((snapshot) => ({
      label: snapshot.label ?? snapshot.name ?? snapshot.attributeName ?? 'Detail',
      value: formatAttributeValue(snapshot.value ?? snapshot.attributeValue ?? snapshot.displayValue),
    }))
    .filter((answer) => answer.value !== '—');
  if (data.additionalNotes?.trim()) {
    clientAnswers.push({ label: 'Additional notes', value: data.additionalNotes.trim() });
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
            label="Go back"
            variant="ghost"
            size={hit.min}
            onPress={() => router.back()}
          />
          <View style={styles.heroHeading}>
            <Text style={[typography.eyebrow, { color: colors.goldSoft }]}>INCOMING WORK</Text>
            <Text style={[typography.h2, { color: colors.white }]} numberOfLines={2}>
              {data.title}
            </Text>
          </View>
          <IconButton
            icon={<RefreshCw size={19} color={colors.white} />}
            label="Refresh request"
            variant="ghost"
            size={hit.min}
            disabled={request.isFetching || quotes.isFetching}
            onPress={refresh}
          />
        </View>
        <View style={styles.heroMeta}>
          <Badge label={statusLabel.request(data.status)} tone={requestTone(data.status)} />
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
              <Text style={[typography.eyebrow, { color: stepColors.foreground }]}>{step.eyebrow}</Text>
              <Text style={[typography.h3, { color: colors.text }]}>{step.title}</Text>
              <Text style={[typography.small, { color: colors.textSecondary }]}>{step.message}</Text>
            </View>
          </View>

          {data.booking && (data.status === 'ACCEPTED' || data.status === 'BOOKED') ? (
            <View style={[styles.softBox, { backgroundColor: colors.surfaceAlt, borderRadius: radius.md }]}>
              <DetailRow label="Scheduled" value={formatDate(data.booking.scheduledAt ?? data.preferredDate)} />
              <DetailRow label="Agreed price" value={formatMoney(data.booking.agreedPrice, data.booking.currency)} />
            </View>
          ) : null}

          {pendingClientRevision ? (
            <View style={[styles.softBox, { backgroundColor: colors.surfaceAlt, borderRadius: radius.md }]}>
              <DetailRow label="Client's price" value={formatMoney(pendingClientRevision.revision.price)} />
              {pendingClientRevision.revision.message ? (
                <Text style={[typography.small, { color: colors.textSecondary }]}>
                  “{pendingClientRevision.revision.message}”
                </Text>
              ) : null}
              {pendingClientRevision.revision.proposedDate ? (
                <DetailRow label="Proposed date" value={formatDate(pendingClientRevision.revision.proposedDate)} />
              ) : null}
              <View style={styles.buttonRow}>
                <Button
                  label="Accept offer"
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
                  label="Decline"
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
                <Button label="Send a different quote" size="sm" variant="ghost" onPress={openQuote} fullWidth />
              ) : null}
            </View>
          ) : step.cta ? (
            <Button
              label={step.cta}
              icon={
                step.cta === 'Open messages' ? (
                  <MessageCircle size={17} color={colors.white} />
                ) : (
                  <Send size={16} color={colors.white} />
                )
              }
              onPress={() => {
                if (step.cta === 'Open messages') router.push('/messages');
                else openQuote();
              }}
              fullWidth
            />
          ) : null}
        </Card>

        {notice ? <Notice message={notice.message} tone={notice.tone} /> : null}

        <View style={styles.section}>
          <SectionHeader title="Job brief" subtitle="What the client asked for" />
          <Card variant="elevated" style={cardStyle}>
            {data.description ? (
              <Text style={[typography.body, { color: colors.textSecondary }]}>{data.description}</Text>
            ) : null}

            <View style={styles.factGrid}>
              <FactTile
                icon={<CalendarDays size={17} color={colors.primaryDark} />}
                label="When"
                value={`${formatDate(data.preferredDate)}${data.preferredTime ? ` · ${formatTime(data.preferredTime)}` : ''}`}
              />
              <FactTile
                icon={<Wallet size={17} color={colors.primaryDark} />}
                label="Budget"
                value={formatBudget(data.budgetMin, data.budgetMax)}
              />
              <FactTile
                icon={<MapPin size={17} color={colors.primaryDark} />}
                label="Location"
                value={data.location?.label ?? data.location?.city ?? 'Not provided'}
              />
              <FactTile icon={<User size={17} color={colors.primaryDark} />} label="Client" value={clientName} />
            </View>

            {data.serviceOffering ? (
              <View style={[styles.softBox, { backgroundColor: colors.surfaceAlt, borderRadius: radius.md }]}>
                <View style={styles.offeringHeader}>
                  <FileText size={17} color={colors.primaryDark} />
                  <Text style={[typography.eyebrow, { color: colors.textMuted }]}>SELECTED SERVICE</Text>
                </View>
                <View style={styles.offeringRow}>
                  <Text style={[typography.bodyStrong, { color: colors.text, flex: 1 }]}>
                    {data.serviceOffering.title ?? serviceName}
                  </Text>
                  <Button
                    label="View details"
                    size="sm"
                    variant="ghost"
                    icon={<ChevronRight size={15} />}
                    onPress={() => setShowOffering(true)}
                  />
                </View>
              </View>
            ) : null}

            {assignedName ? <DetailRow label="Assigned to" value={assignedName} /> : null}
          </Card>
        </View>

        {clientAnswers.length ? (
          <View style={styles.section}>
            <SectionHeader title="Client answers" subtitle={`${clientAnswers.length} service-specific ${clientAnswers.length === 1 ? 'detail' : 'details'}`} />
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
            <SectionHeader title="Photos" subtitle={`${images.length} attached`} />
            <Card variant="elevated" style={cardStyle}>
              {visibleImages.length ? (
                <View style={styles.photoRow}>
                  {visibleImages.map((image, index) => (
                    <Pressable
                      key={`${image.label}-${index}`}
                      accessibilityRole="button"
                      accessibilityLabel={`Open photo ${index + 1}`}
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
                  <Text style={[typography.small, { color: colors.textMuted }]}>Photos are attached but not previewable here.</Text>
                </View>
              )}
              {attachmentLabels.length ? (
                <Text style={[typography.caption, { color: colors.textMuted }]} numberOfLines={2}>
                  Attachments: {attachmentLabels.join(', ')}
                </Text>
              ) : null}
            </Card>
          </View>
        ) : null}

        {latestQuote ? (
          <View style={styles.section}>
            <SectionHeader title="Your quote" subtitle={`Sent ${formatDate(latestQuote.createdAt)}`} />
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
        title="Send your quote"
        onClose={() => setShowQuote(false)}
        footer={
          <Button
            label="Submit quote"
            onPress={handleSubmit((values) => createQuote.mutate(values))}
            loading={createQuote.isPending}
            fullWidth
          />
        }
      >
        <View style={styles.sheetContent}>
          <Text style={[typography.small, { color: colors.textMuted }]}>For: {data.title}</Text>
          <FormInput label="Your price" control={control} name="price" error={errors.price?.message} keyboardType="numeric" />
          <FormInput
            label="Estimated duration"
            control={control}
            name="estimatedDuration"
            error={errors.estimatedDuration?.message}
            placeholder="e.g. 3 hours"
          />
          <FormInput
            label="What is included"
            control={control}
            name="description"
            error={errors.description?.message}
            multiline
            numberOfLines={3}
          />
          <FormInput
            label="Materials or notes"
            control={control}
            name="materials"
            error={errors.materials?.message}
            multiline
            numberOfLines={2}
          />
        </View>
      </BottomSheet>

      <BottomSheet
        visible={showOffering && Boolean(data.serviceOffering)}
        title="Selected service"
        onClose={() => setShowOffering(false)}
      >
        {data.serviceOffering ? (
          <View style={styles.sheetContent}>
            <Text style={[typography.h3, { color: colors.text }]}>{data.serviceOffering.title ?? serviceName}</Text>
            {data.serviceOffering.description ? (
              <Text style={[typography.body, { color: colors.textSecondary }]}>{data.serviceOffering.description}</Text>
            ) : null}
            {data.serviceOffering.basePrice != null ? (
              <DetailRow
                label="Starting price"
                value={formatMoney(data.serviceOffering.basePrice, data.serviceOffering.currency ?? undefined)}
              />
            ) : null}
            {data.serviceOffering.priceType ? (
              <DetailRow label="Price type" value={humanize(data.serviceOffering.priceType)} />
            ) : null}
            {data.serviceOffering.duration != null ? (
              <DetailRow label="Duration" value={String(data.serviceOffering.duration)} />
            ) : null}
            {data.serviceOffering.availabilityNote ? (
              <Text style={[typography.small, { color: colors.textSecondary }]}>
                {data.serviceOffering.availabilityNote}
              </Text>
            ) : null}
          </View>
        ) : null}
      </BottomSheet>

      <BottomSheet visible={showHistory} title="Quote updates" onClose={() => setShowHistory(false)}>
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
                <Badge label={humanize(revision.status)} tone={quoteTone(revision.status)} />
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
              accessibilityLabel="Close photo"
              style={StyleSheet.absoluteFill}
              onPress={() => setSelectedImage(null)}
            />
            <View style={styles.imageViewerHeader}>
              <IconButton
                icon={<X size={20} color={colors.white} />}
                label="Close photo"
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
  return <Wallet size={20} color={color} />;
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
  const needsProviderResponse = pendingRevision?.revision.proposedBy === 'CLIENT';
  return (
    <Card variant="elevated" style={cardStyle}>
      <View style={styles.rowBetween}>
        <Text style={[typography.bodyStrong, { color: colors.text }]}>Quote sent</Text>
        <Badge label={statusLabel.quote(quote.status)} tone={quoteTone(quote.status)} />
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
        <Text style={[typography.caption, { color: colors.textMuted }]}>Materials: {quote.materials}</Text>
      ) : null}

      {pendingRevision ? (
        <View style={[styles.softBox, { backgroundColor: colors.surfaceAlt, borderRadius: radius.md }]}>
          <View style={styles.rowBetween}>
            <Text style={[typography.bodyStrong, { color: colors.text, flexShrink: 1 }]}>
              {needsProviderResponse ? 'Counter-offer from client' : 'Your counter-offer'}
            </Text>
            <Badge label={formatMoney(pendingRevision.revision.price)} tone="accent" />
          </View>
          <Text style={[typography.caption, { color: colors.textMuted }]}>{formatDate(pendingRevision.revision.createdAt)}</Text>
          {pendingRevision.revision.message ? (
            <Text style={[typography.small, { color: colors.textSecondary }]}>{pendingRevision.revision.message}</Text>
          ) : null}
          <Text style={[typography.caption, { color: colors.textMuted }]}>
            {needsProviderResponse ? 'Respond using the buttons above.' : 'Waiting for the client to respond.'}
          </Text>
        </View>
      ) : null}

      {earlierRevisionCount > 0 ? (
        <Button
          label={`View ${earlierRevisionCount} earlier ${earlierRevisionCount === 1 ? 'update' : 'updates'}`}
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
