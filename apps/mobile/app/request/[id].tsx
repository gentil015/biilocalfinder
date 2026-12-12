import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Image as ExpoImage } from 'expo-image';
import { ArrowLeft, CalendarDays, ChevronDown, ChevronUp, MapPin, MessageCircle } from '@/src/components/icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '@/src/components/ui/Typography';
import { usePricingLabel } from '@/src/components/domain/Pricing';
import { QuoteCard } from '@/src/components/domain/QuoteCard';
import { AppScreenHeader } from '@/src/components/ui/AppScreenHeader';
import { Badge } from '@/src/components/ui/Badges';
import { Button } from '@/src/components/ui/Button';
import { Card, SectionHeader } from '@/src/components/ui/Card';
import { ConfirmDialog } from '@/src/components/ui/ConfirmDialog';
import { Input } from '@/src/components/ui/Input';
import { Notice, type NoticeTone } from '@/src/components/ui/Notice';
import { Screen } from '@/src/components/ui/Screen';
import { EmptyState, ErrorState } from '@/src/components/ui/States';
import { categoryImageForText } from '@/src/constants/marketplace';
import { useStatusLabels } from '@/src/i18n/status';
import { useI18n } from '@/src/i18n';
import { queryKeys, useQuotes, useRequest } from '@/src/hooks/queries';
import { messagingApi } from '@/src/services/api/endpoints/messaging';
import { requestsApi } from '@/src/services/api/endpoints/requests';
import { toApiError } from '@/src/services/api/errors';
import { useTheme } from '@/src/theme/ThemeProvider';
import { radius, spacing, typography } from '@/src/theme/metrics';
import { formatDate, formatMoney, } from '@/src/utils/format';

export default function RequestDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { colors, elevation } = useTheme();
  const { t } = useI18n();
  const statusLabels = useStatusLabels();
  const pricingLabel = usePricingLabel();
  const [notice, setNotice] = useState<{ message: string; tone: NoticeTone } | null>(null);
  const [revisionPrices, setRevisionPrices] = useState<Record<string, string>>({});
  const [revisionMessages, setRevisionMessages] = useState<Record<string, string>>({});
  const [expandedCounter, setExpandedCounter] = useState<string | null>(null);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [pendingQuoteAction, setPendingQuoteAction] = useState<{ quoteId: string; action: 'accept' | 'reject' } | null>(null);
  const request = useRequest(id);
  const quotes = useQuotes(id);

  const invalidate = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.request(id) }),
      queryClient.invalidateQueries({ queryKey: queryKeys.quotes(id) }),
      queryClient.invalidateQueries({ queryKey: queryKeys.myRequests }),
      queryClient.invalidateQueries({ queryKey: ['bookings'] }),
    ]);
  };

  const quoteAction = useMutation({
    mutationFn: async ({ quoteId, action }: { quoteId: string; action: 'accept' | 'reject' }) => {
      if (action === 'accept') return requestsApi.acceptQuote(quoteId);
      return requestsApi.rejectQuote(quoteId);
    },
    onMutate: (vars) => setPendingQuoteAction(vars),
    onSettled: () => setPendingQuoteAction(null),
    onSuccess: async (result, variables) => {
      await invalidate();
      if (variables.action === 'accept') {
        if (result && 'id' in result) router.push({ pathname: '/booking/[id]', params: { id: String(result.id) } });
      } else {
        setNotice({ message: t("ui.quote-declined"), tone: 'success' });
      }
    },
    onError: (error) => setNotice({ message: toApiError(error).message, tone: 'error' }),
  });

  const revision = useMutation({
    mutationFn: ({ quoteId, price, message }: { quoteId: string; price: number; message?: string }) =>
      requestsApi.createRevision(quoteId, price, message),
    onSuccess: async () => {
      await invalidate();
      setNotice({ message: t("ui.counter-offer-sent"), tone: 'success' });
    },
    onError: (error) => setNotice({ message: toApiError(error).message, tone: 'error' }),
  });

  const revisionAction = useMutation({
    mutationFn: ({ id: revisionId, action }: { id: string; action: 'accept' | 'reject' }) =>
      action === 'accept' ? requestsApi.acceptRevision(revisionId) : requestsApi.rejectRevision(revisionId),
    onSuccess: invalidate,
    onError: (error) => setNotice({ message: toApiError(error).message, tone: 'error' }),
  });

  const cancel = useMutation({
    mutationFn: () => requestsApi.cancel(id!),
    onSuccess: async () => {
      await invalidate();
      router.back();
    },
    onError: (error) => setNotice({ message: toApiError(error).message, tone: 'error' }),
  });

  const message = useMutation({
    mutationFn: () => messagingApi.createConversation(request.data!.providerId!),
    onSuccess: (conversation) => router.push({ pathname: '/messages/[id]', params: { id: conversation.id } }),
    onError: (error) => setNotice({ message: toApiError(error).message, tone: 'error' }),
  });

  if (request.isLoading) return <Screen><AppScreenHeader title={t("ui.request")} /><Text style={[typography.body, { color: colors.textMuted }]}>{t("provider.requestDetail.loading")}</Text></Screen>;
  if (request.isError || !request.data) {
    return <Screen><AppScreenHeader title={t("ui.request")} /><ErrorState message={t("ui.request-not-found")} onRetry={() => void request.refetch()} /></Screen>;
  }

  const data = request.data;
  const images = requestImages(data.images);
  const snapshots = (data.attributeSnapshots ?? []) as Array<{
    name?: string;
    label?: string;
    value?: unknown;
    attributeName?: string;
    attributeValue?: unknown;
  }>;
  const canCancel = !['CANCELLED', 'BOOKED', 'EXPIRED'].includes(data.status);
  const quoteCount = quotes.data?.length ?? 0;
  const locationLabel = data.location?.label ?? data.location?.city ?? data.locationNote;
  const requestDate = `${formatDate(data.preferredDate, t('request.noDate'))}${data.preferredTime ? ` · ${data.preferredTime}` : ''}`;
  const heroPhoto = images.find((image) => image.uri)?.uri;
  const heroImage = heroPhoto
    ? { uri: heroPhoto }
    : categoryImageForText(`${data.title} ${data.service?.name ?? ''} ${data.description ?? ''}`);

  return (
    <Screen padded={false} contentStyle={styles.scrollContent}>
      <View style={[styles.hero, { backgroundColor: colors.primaryDark }, elevation.raised]}>
        <ExpoImage source={heroImage} style={StyleSheet.absoluteFill} contentFit="cover" cachePolicy="memory-disk" transition={200} />
        <View style={styles.heroOverlay} />
        <View style={styles.heroGlow} />
        <View style={styles.heroContent}>
          <View style={styles.heroTop}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("requests.simple.goBack")}
              onPress={() => router.back()}
              style={({ pressed }) => [styles.heroAction, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }, elevation.subtle, pressed && styles.pressed]}
            >
              <ArrowLeft size={20} color={colors.text} />
            </Pressable>
            <Badge label={statusLabels.request(data.status)} tone={data.status === 'CANCELLED' ? 'danger' : data.status === 'BOOKED' ? 'success' : 'accent'} />
          </View>

          <View style={styles.heroCopy}>
            <Text style={[typography.eyebrow, { color: colors.gold }]}>
              {data.service?.name ?? data.serviceOffering?.title ?? t("provider.requestDetail.eyebrow")}
            </Text>
            <Text style={[typography.display, { color: colors.white }]} numberOfLines={3}>{data.title}</Text>
            <View style={styles.heroMeta}>
              <View style={styles.heroPill}>
                <CalendarDays size={14} color="rgba(255,255,255,0.8)" />
                <Text style={[typography.caption, { color: 'rgba(255,255,255,0.82)' }]}>{requestDate}</Text>
              </View>
              {locationLabel ? (
                <View style={[styles.heroPill, styles.heroLocation]}>
                  <MapPin size={14} color="rgba(255,255,255,0.8)" />
                  <Text style={[typography.caption, { color: 'rgba(255,255,255,0.82)' }]} numberOfLines={1}>{locationLabel}</Text>
                </View>
              ) : null}
            </View>
          </View>

          <View style={styles.heroStats}>
            <HeroFact label={t("ui.budget")} value={formatMoney(data.budgetMax ?? data.budgetMin, undefined, t('common.priceOnRequest'))} />
            <HeroFact label={t("ui.quotes")} value={String(quoteCount)} />
            <HeroFact label={t("ui.visibility")} value={data.isPublic ? t("ui.public") : t("ui.private")} />
          </View>
        </View>
      </View>

      <View style={styles.body}>
        <Notice message={notice?.message ?? null} tone={notice?.tone} />
        <Card variant="elevated" style={styles.briefCard}>
          <Text style={[typography.eyebrow, { color: colors.primary }]}>{t("ui.request-brief")}</Text>
          <Text style={[typography.body, { color: colors.textSecondary }]}>{data.description}</Text>
        </Card>

        {data.serviceOffering ? (
          <Card variant="muted" style={{ gap: spacing.sm }}>
            <Text style={[typography.bodyStrong, { color: colors.text }]}>{data.serviceOffering.title ?? data.service?.name ?? t("ui.selected-offering")}</Text>
            {data.serviceOffering.description ? <Text style={[typography.small, { color: colors.textSecondary }]}>{data.serviceOffering.description}</Text> : null}
            <View style={styles.details}>
              <Detail label={t('requestDetail.price')} value={pricingLabel(data.serviceOffering)} />
              {data.serviceOffering.duration != null ? <Detail label={t("provider.services.durationLabel")} value={String(data.serviceOffering.duration)} /> : null}
            </View>
          </Card>
        ) : null}

        {data.location ? (
          <Card variant="muted">
            <View style={styles.details}>
              <Detail label={t("ui.location")} value={data.location.label ?? data.location.city ?? t("ui.selected-location")} />
              {data.location.label && data.location.city ? <Detail label={t("ui.city")} value={data.location.city} /> : null}
            </View>
          </Card>
        ) : null}

        {snapshots.length ? (
          <Card variant="muted" style={{ gap: spacing.sm }}>
            <Text style={[typography.bodyStrong, { color: colors.text }]}>{t("requests.simple.serviceDetails")}</Text>
            {snapshots.map((snapshot, index) => (
              <Detail
                key={`${snapshot.name ?? snapshot.label ?? snapshot.attributeName ?? 'attribute'}-${index}`}
                label={snapshot.label ?? snapshot.name ?? snapshot.attributeName ?? t("ui.attribute")}
                value={attributeValueText(snapshot.value ?? snapshot.attributeValue)}
              />
            ))}
          </Card>
        ) : null}

        {images.length ? (
          <Card variant="muted" style={{ gap: spacing.sm }}>
            <Text style={[typography.bodyStrong, { color: colors.text }]}>{t("ui.photos")}{images.length})</Text>
            {images.some((image) => image.uri) ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.imageRow}>
                {images.filter((image) => image.uri).map((image, index) => (
                  <ExpoImage key={`${image.label}-${index}`} source={{ uri: image.uri! }} style={styles.image} contentFit="cover" />
                ))}
              </ScrollView>
            ) : null}
            {images.map((image, index) => (
              <Text key={`${image.label}-${index}`} style={[typography.caption, { color: colors.textMuted }]} numberOfLines={1}>{image.label}</Text>
            ))}
          </Card>
        ) : null}

        {data.additionalNotes ? (
          <Card variant="muted" style={{ gap: spacing.xs }}>
            <Text style={[typography.bodyStrong, { color: colors.text }]}>{t("provider.requestDetail.notes")}</Text>
            <Text style={[typography.small, { color: colors.textSecondary }]}>{data.additionalNotes}</Text>
          </Card>
        ) : null}

        {data.booking ? (
          <Card style={{ gap: spacing.sm }}>
            <View style={styles.details}>
              <Detail label={t("booking.title")} value={statusLabels.booking(data.booking.status)} />
              <Detail label={t("provider.requestDetail.scheduled")} value={formatDate(data.booking.scheduledAt ?? data.booking.createdAt)} />
              <Detail label={t("provider.requestDetail.agreedPrice")} value={formatMoney(data.booking.agreedPrice, data.booking.currency)} />
            </View>
            <Button label={t("ui.view-booking")} variant="secondary" size="sm" onPress={() => router.push({ pathname: '/booking/[id]', params: { id: data.booking!.id } })} />
          </Card>
        ) : null}

        {data.providerId ? (
          <Button label={t("ui.message-provider")} variant="secondary" icon={<MessageCircle size={16} />} loading={message.isPending} onPress={() => message.mutate()} />
        ) : null}

        <View>
          <SectionHeader title={`Quotes (${quoteCount})`} subtitle={t("ui.compare-offers-and-respond")} />
          {quotes.data?.length ? (
            <View style={{ gap: spacing.md }}>
              {quotes.data.map((quote) => {
                const pendingRevision = quote.revisions?.find((item) => item.status === 'PENDING');
                const isAccepting = quoteAction.isPending && pendingQuoteAction?.quoteId === quote.id && pendingQuoteAction.action === 'accept';
                const isRejecting = quoteAction.isPending && pendingQuoteAction?.quoteId === quote.id && pendingQuoteAction.action === 'reject';
                const counterOpen = expandedCounter === quote.id;
                return (
                  <View key={quote.id} style={styles.quoteBlock}>
                    <QuoteCard
                      quote={quote}
                      showActions={data.status === 'OPEN' || data.status === 'QUOTED'}
                      accepting={isAccepting}
                      rejecting={isRejecting}
                      onAccept={() => quoteAction.mutate({ quoteId: quote.id, action: 'accept' })}
                      onReject={() => quoteAction.mutate({ quoteId: quote.id, action: 'reject' })}
                    />
                    {pendingRevision ? (
                      <Card variant="muted">
                        <View style={{ gap: spacing.sm }}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                            <Text style={[typography.bodyStrong, { color: colors.text, flex: 1 }]}>{t('pricing.pendingSuggestion')}</Text>
                            <Badge label={formatMoney(pendingRevision.price, quote.currency)} tone="accent" />
                          </View>
                          {pendingRevision.message ? <Text style={[typography.caption, { color: colors.textMuted }]}>{pendingRevision.message}</Text> : null}
                          <View style={{ flexDirection: 'row', gap: spacing.sm }}>
                            <Button label={t('pricing.accept')} size="sm" loading={revisionAction.isPending} onPress={() => revisionAction.mutate({ id: pendingRevision.id, action: 'accept' })} />
                            <Button label={t('pricing.reject')} size="sm" variant="secondary" onPress={() => revisionAction.mutate({ id: pendingRevision.id, action: 'reject' })} />
                          </View>
                        </View>
                      </Card>
                    ) : (data.status === 'OPEN' || data.status === 'QUOTED' || data.status === 'NEGOTIATING') ? (
                      <Card variant="muted">
                        <Pressable accessibilityRole="button" onPress={() => setExpandedCounter(counterOpen ? null : quote.id)} style={styles.counterHeader}>
                          <Text style={[typography.bodyStrong, { color: colors.text, flex: 1 }]}>{t('pricing.suggestAnotherPrice')}</Text>
                          {counterOpen ? <ChevronUp size={18} color={colors.textMuted} /> : <ChevronDown size={18} color={colors.textMuted} />}
                        </Pressable>
                        {counterOpen ? (
                          <View style={{ gap: spacing.sm, marginTop: spacing.sm }}>
                            <Input label={quote.currency ? `${t('pricing.yourPrice')} (${quote.currency})` : t('pricing.yourPrice')} value={revisionPrices[quote.id] ?? ''} onChangeText={(text) => setRevisionPrices((c) => ({ ...c, [quote.id]: text }))} keyboardType="numeric" placeholder={String(quote.price)} required />
                            <Input label={t('pricing.suggestionMessage')} value={revisionMessages[quote.id] ?? ''} onChangeText={(text) => setRevisionMessages((c) => ({ ...c, [quote.id]: text }))} placeholder={t('pricing.suggestionHint')} optional />
                            <Button
                              label={t('pricing.sendSuggestion')}
                              size="sm"
                              disabled={!revisionPrices[quote.id]}
                              loading={revision.isPending && revision.variables?.quoteId === quote.id}
                              onPress={() => revision.mutate({ quoteId: quote.id, price: Number(revisionPrices[quote.id]), message: revisionMessages[quote.id] || undefined })}
                            />
                          </View>
                        ) : null}
                      </Card>
                    ) : null}
                  </View>
                );
              })}
            </View>
          ) : quotes.isError ? (
            <ErrorState message={t("ui.quotes-could-not-be-loaded")} onRetry={() => void quotes.refetch()} />
          ) : quotes.isLoading ? (
            <Text style={[typography.small, { color: colors.textMuted }]}>{t("ui.loading-quotes")}</Text>
          ) : (
            <EmptyState title={t("ui.no-quotes-yet")} message={t("ui.professionals-will-send-quotes-for")} />
          )}
        </View>

        {canCancel ? <Button label={t("ui.cancel-request")} variant="danger" onPress={() => setConfirmCancel(true)} /> : null}
      </View>
      <ConfirmDialog
        visible={confirmCancel}
        title={t("ui.cancel-request-2")}
        message={t("ui.this-will-stop-providers-from")}
        confirmLabel={t("ui.cancel-request")}
        destructive
        loading={cancel.isPending}
        onConfirm={() => cancel.mutate()}
        onCancel={() => setConfirmCancel(false)}
      />
    </Screen>
  );
}

function HeroFact({ label, value }: { label: string; value: string }) {
  const { colors } = useTheme();
  return (
    <View style={styles.heroFact}>
      <Text style={[typography.bodyStrong, { color: colors.white }]} numberOfLines={1}>{value}</Text>
      <Text style={[typography.caption, styles.heroFactLabel]} numberOfLines={1}>{label}</Text>
    </View>
  );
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

function attributeValueText(value: unknown): string {
  if (value === undefined || value === null) return '—';
  if (Array.isArray(value)) return value.map(attributeValueText).join(', ');
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

function Detail({ label, value }: { label: string; value: string }) {
  const { colors } = useTheme();
  return (
    <View style={styles.detail}>
      <Text style={[typography.caption, { color: colors.textMuted }]}>{label}</Text>
      <Text style={[typography.small, { color: colors.text }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  scrollContent: { paddingBottom: spacing.xxl },
  hero: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xl,
    gap: spacing.lg,
    overflow: 'hidden',
    borderBottomLeftRadius: radius.xl,
    borderBottomRightRadius: radius.xl,
  },
  heroOverlay: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(4, 38, 29, 0.78)' },
  heroGlow: {
    position: 'absolute',
    width: 250,
    height: 250,
    borderRadius: 125,
    backgroundColor: 'rgba(216, 166, 78, 0.18)',
    top: -125,
    right: -75,
  },
  heroContent: { gap: spacing.lg },
  heroTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  heroAction: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md, borderWidth: 1 },
  heroCopy: { gap: spacing.sm },
  heroMeta: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  heroPill: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: 'rgba(255,255,255,0.12)', borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: 5, maxWidth: '100%' },
  heroLocation: { flexShrink: 1 },
  heroStats: { flexDirection: 'row', backgroundColor: 'rgba(255,255,255,0.1)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.14)', borderRadius: radius.lg, paddingVertical: spacing.md },
  heroFact: { flex: 1, alignItems: 'center', gap: 1, paddingHorizontal: spacing.xs },
  heroFactLabel: { color: 'rgba(255,255,255,0.7)', textAlign: 'center' },
  body: { paddingHorizontal: spacing.lg, paddingTop: spacing.xl, gap: spacing.lg },
  briefCard: { gap: spacing.sm },
  pressed: { opacity: 0.85 },
  quoteBlock: { gap: spacing.sm },
  details: { gap: spacing.sm, marginTop: spacing.md },
  detail: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md, paddingVertical: 2 },
  counterHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  imageRow: { gap: spacing.sm },
  image: { width: 112, height: 96, borderRadius: radius.md },
});
