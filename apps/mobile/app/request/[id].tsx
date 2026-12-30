import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { CalendarDays, MapPin, MessageCircle, Wallet } from '@/src/components/icons';
import { AlertsCard } from '@/src/components/domain/AlertsCard';
import { JobJourney, NextSteps, useJobWords } from '@/src/components/domain/JobJourney';
import { QuoteCard } from '@/src/components/domain/QuoteCard';
import { PageHero } from '@/src/components/layout/PageHero';
import { Button } from '@/src/components/ui/Button';
import { Card, SectionHeader } from '@/src/components/ui/Card';
import { ConfirmDialog } from '@/src/components/ui/ConfirmDialog';
import { Notice, type NoticeTone } from '@/src/components/ui/Notice';
import { Screen } from '@/src/components/ui/Screen';
import { ListSkeleton } from '@/src/components/ui/Skeleton';
import { ErrorState } from '@/src/components/ui/States';
import { Text } from '@/src/components/ui/Typography';
import { queryKeys, useQuotes, useRequest } from '@/src/hooks/queries';
import { useI18n } from '@/src/i18n';
import { messagingApi } from '@/src/services/api/endpoints/messaging';
import { requestsApi } from '@/src/services/api/endpoints/requests';
import { toApiError } from '@/src/services/api/errors';
import { needsNow } from '@/src/utils/now';
import { useTheme } from '@/src/theme/ThemeProvider';
import { radius, spacing, typography } from '@/src/theme/metrics';
import type { QuoteItem } from '@/src/types/api';
import { formatBusinessName, formatMoney, } from '@/src/utils/format';
import { isOpenPrice, jobState, openSuggestion } from '@/src/utils/job-journey';

/** The price the client would pay by saying yes now. */
function priceNow(quote: QuoteItem) {
  const suggestion = openSuggestion(quote);
  return Number(suggestion && suggestion.proposedBy !== 'CLIENT' ? suggestion.price : quote.price);
}

/** The client's request: where it stands, then the prices, then what was asked. */
export default function RequestScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { colors } = useTheme();
  const { t, date, workName, workTitle } = useI18n();
  const words = useJobWords();
  const [notice, setNotice] = useState<{ message: string; tone: NoticeTone } | null>(null);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [booking, setBooking] = useState<QuoteItem | null>(null);
  const request = useRequest(id);
  const quotes = useQuotes(id);

  const refresh = () =>
    Promise.all(
      [queryKeys.request(id), queryKeys.quotes(id), queryKeys.myRequests, ['bookings']].map((queryKey) =>
        queryClient.invalidateQueries({ queryKey }),
      ),
    );
  const failed = (error: unknown) => setNotice({ message: toApiError(error).message, tone: 'error' });

  const book = useMutation({
    mutationFn: async (quote: QuoteItem) => {
      const suggestion = openSuggestion(quote);
      const made = await requestsApi.acceptQuote(quote.id, suggestion && suggestion.proposedBy !== 'CLIENT' ? suggestion.id : undefined);
      // The client has just said yes to the price and the person, so they are not
      // asked a second time. If this fails, the booking page still offers it.
      await requestsApi.updateBookingStatus(made.id, 'CONFIRMED').catch(() => undefined);
      return made;
    },
    onSettled: () => setBooking(null),
    onSuccess: async (made) => {
      await refresh();
      router.replace({ pathname: '/booking/[id]', params: { id: made.id } });
    },
    onError: failed,
  });
  const decline = useMutation({
    mutationFn: (quoteId: string) => requestsApi.rejectQuote(quoteId),
    onSuccess: async () => {
      await refresh();
      setNotice({ message: t('ui.quote-declined'), tone: 'success' });
    },
    onError: failed,
  });
  const suggest = useMutation({
    mutationFn: ({ quoteId, price }: { quoteId: string; price: number }) => requestsApi.createRevision(quoteId, price),
    onSuccess: refresh,
    onError: failed,
  });
  const cancel = useMutation({
    mutationFn: () => requestsApi.cancel(id),
    onSettled: () => setConfirmCancel(false),
    onSuccess: async () => {
      await refresh();
      router.back();
    },
    onError: failed,
  });
  const chat = useMutation({
    mutationFn: async (providerId: string) => (await messagingApi.createConversation(providerId, id)).id,
    onSuccess: (conversationId) => router.push({ pathname: '/messages/[id]', params: { id: conversationId } }),
    onError: failed,
  });

  if (request.isLoading) return <Screen padded={false}><PageHero back title={t('core.myJob')} /><View style={styles.body}><ListSkeleton rows={3} /></View></Screen>;
  if (request.isError || !request.data) {
    return (
      <Screen padded={false}>
        <PageHero back title={t('core.myJob')} />
        <View style={styles.body}><ErrorState message={t('ui.request-not-found')} onRetry={() => void request.refetch()} /></View>
      </Screen>
    );
  }

  const data = request.data;
  const all = quotes.data ?? [];
  const state = jobState({ status: data.status, quotes: all }, data.booking?.status);
  const open = all.filter(isOpenPrice).sort((a, b) => priceNow(a) - priceNow(b));
  const closed = all.filter((quote) => !isOpenPrice(quote));
  const canAnswer = ['OPEN', 'QUOTED', 'NEGOTIATING'].includes(data.status);
  const direct = formatBusinessName(data.provider?.businessName ?? '');
  const chosen = all.find((quote) => quote.status === 'ACCEPTED');
  const now = words(
    state,
    formatBusinessName(chosen?.provider?.businessName ?? data.provider?.businessName ?? ''),
    data.booking?.scheduledAt ? date(data.booking.scheduledAt, { dateStyle: 'medium', timeStyle: 'short' }) : undefined,
  );
  const photos = photoLinks(data.images);
  const place = data.locationNote || data.location?.label || data.location?.city;
  const day = needsNow(data) ? t('core.askNow') : data.preferredDate
    ? [date(data.preferredDate, { weekday: 'long', day: 'numeric', month: 'long' }), data.preferredTime].filter(Boolean).join(', ')
    : '';
  const budget = [...new Set([data.budgetMin, data.budgetMax].filter((value) => value != null))].map((value) => formatMoney(value)).join(' – ');
  const answers = (data.attributeSnapshots ?? [])
    .map((item) => [item.label ?? item.name, answerText(item.value ?? item.attributeValue)] as const)
    .filter(([, value]) => value);
  const small = [typography.small, { color: colors.textSecondary }];

  return (
    <Screen
      padded={false}
      edges={['top', 'bottom']}
      contentStyle={styles.page}
      refreshControl={
        <RefreshControl refreshing={request.isRefetching || quotes.isRefetching} onRefresh={() => void refresh()} tintColor={colors.text} />
      }
    >
      <PageHero back eyebrow={workName(data.service?.name) || direct} title={workTitle(data.title)} />
      <View style={styles.body}>
        <JobJourney state={state} title={now.title} body={state.stage === 'waiting' && direct ? t('core.jobWaitingOne', { provider: direct }) : now.body}>
          {state.stage === 'waiting' ? <NextSteps /> : null}
          {data.booking ? (
            <Button label={t('core.openBooking')} onPress={() => router.push({ pathname: '/booking/[id]', params: { id: data.booking!.id } })} fullWidth />
          ) : null}
        </JobJourney>
        {notice ? <Notice message={notice.message} tone={notice.tone} /> : null}
        {state.stage === 'waiting' || state.stage === 'asked' ? <AlertsCard /> : null}

        {quotes.isError ? <ErrorState message={t('ui.quotes-could-not-be-loaded')} onRetry={() => void quotes.refetch()} /> : null}
        {canAnswer && open.length ? (
          <View style={styles.list}>
            <SectionHeader title={t('core.prices')} />
            {open.map((quote, index) => (
              <QuoteCard
                key={quote.id}
                quote={quote}
                lowest={open.length > 1 && index === 0 && priceNow(quote) < priceNow(open[1])}
                busy={(decline.isPending && decline.variables === quote.id) || (suggest.isPending && suggest.variables?.quoteId === quote.id)}
                onProvider={() => router.push({ pathname: '/provider/[id]', params: { id: quote.providerId } })}
                onBook={() => {
                  setNotice(null);
                  setBooking(quote);
                }}
                onDecline={() => decline.mutate(quote.id)}
                onSuggest={(price) => suggest.mutate({ quoteId: quote.id, price })}
                onMessage={() => chat.mutate(quote.providerId)}
              />
            ))}
          </View>
        ) : null}

        <Card>
          <Text accessibilityRole="header" style={[typography.h3, { color: colors.text }]}>{t('core.youAsked')}</Text>
          <Text style={[typography.body, { color: colors.textSecondary }]}>{data.description}</Text>
          {data.additionalNotes ? <Text style={small}>{data.additionalNotes}</Text> : null}
          {([
            [CalendarDays, day],
            [MapPin, place],
            [Wallet, budget],
          ] as const).map(([Icon, value], index) =>
            value ? (
              <View key={index} style={styles.row}>
                <Icon size={18} color={colors.textMuted} />
                <Text style={[typography.body, styles.fill, { color: colors.text }]}>{value}</Text>
              </View>
            ) : null,
          )}
          {answers.map(([label, value]) => (
            <Text key={label} style={small}>{label}: {value}</Text>
          ))}
          {photos.length ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.photos}>
              {photos.map((uri) => <Image key={uri} source={{ uri }} style={styles.photo} contentFit="cover" accessibilityLabel={t('core.photos')} />)}
            </ScrollView>
          ) : null}
        </Card>

        {data.providerId && !open.length ? (
          <Button
            label={t('core.writeTo', { provider: direct || t('core.theProvider') })}
            variant="secondary"
            icon={<MessageCircle size={18} />}
            loading={chat.isPending}
            onPress={() => chat.mutate(data.providerId!)}
          />
        ) : null}

        {closed.length && !data.booking ? (
          <View style={styles.list}>
            <SectionHeader title={t('core.pricesClosed')} />
            {closed.map((quote) => <QuoteCard key={quote.id} quote={quote} />)}
          </View>
        ) : null}

        {canAnswer ? <Button label={t('core.cancelRequest')} variant="ghost" size="sm" onPress={() => setConfirmCancel(true)} /> : null}
      </View>

      <ConfirmDialog
        visible={Boolean(booking)}
        title={t('core.bookTitle', { provider: formatBusinessName(booking?.provider?.businessName ?? '') || t('core.theProvider') })}
        message={`${booking ? formatMoney(priceNow(booking), booking.currency) : ''}. ${t(open.length > 1 ? 'core.bookBody' : 'core.payAfter')}`}
        confirmLabel={t('core.bookYes')}
        cancelLabel={t('core.back')}
        loading={book.isPending}
        onConfirm={() => booking && book.mutate(booking)}
        onCancel={() => setBooking(null)}
      />
      <ConfirmDialog
        visible={confirmCancel}
        title={t('core.cancelRequestTitle')}
        message={t('core.cancelRequestBody')}
        confirmLabel={t('core.cancelRequest')}
        cancelLabel={t('core.back')}
        destructive
        loading={cancel.isPending}
        onConfirm={() => cancel.mutate()}
        onCancel={() => setConfirmCancel(false)}
      />
    </Screen>
  );
}

function photoLinks(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item: unknown) => (typeof item === 'string' ? item : (item as { url?: string } | null)?.url))
    .filter((link): link is string => Boolean(link && /^https?:\/\//.test(link)));
}

function answerText(value: unknown): string {
  if (value === undefined || value === null) return '';
  if (Array.isArray(value)) return value.map(answerText).join(', ');
  if (typeof value === 'boolean') return value ? '✓' : '–';
  return typeof value === 'object' ? '' : String(value);
}

const styles = StyleSheet.create({
  page: { paddingBottom: spacing.xxl },
  body: { paddingHorizontal: spacing.lg, paddingTop: spacing.lg, gap: spacing.lg },
  list: { gap: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  fill: { flex: 1, minWidth: 0 },
  photos: { gap: spacing.sm },
  photo: { width: 112, height: 96, borderRadius: radius.md },
});
