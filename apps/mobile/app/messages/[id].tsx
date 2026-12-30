import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as Clipboard from 'expo-clipboard';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ArrowDown, Copy, Flag, Languages, MoreVertical, Pencil, Phone, Reply, Search, ShieldCheck, Trash2, X } from '@/src/components/icons';
import { useCallback, useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { ChatBubble } from '@/src/components/chat/ChatBubble';
import { ChatComposer, quickPhrases, type AssistMode } from '@/src/components/chat/ChatComposer';
import { PriceAgreementCard, PriceOfferCard } from '@/src/components/domain/ChatPriceCards';
import { HireCheck } from '@/src/components/domain/HireCheck';
import { SendQuoteSheet } from '@/src/components/domain/SendQuoteSheet';
import { AppScreenHeader } from '@/src/components/ui/AppScreenHeader';
import { BottomSheet } from '@/src/components/ui/BottomSheet';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { Chip } from '@/src/components/ui/Chip';
import { ConfirmDialog } from '@/src/components/ui/ConfirmDialog';
import { IconButton } from '@/src/components/ui/IconButton';
import { MenuRow } from '@/src/components/ui/MenuRow';
import { Notice } from '@/src/components/ui/Notice';
import { Screen } from '@/src/components/ui/Screen';
import { Skeleton } from '@/src/components/ui/Skeleton';
import { EmptyState, ErrorState } from '@/src/components/ui/States';
import { Text, TextInput } from '@/src/components/ui/Typography';
import { EDIT_WINDOW_MS, REACTIONS, messagePreview, type OutboxItem } from '@/src/features/messaging/chat';
import { messagingPreferences } from '@/src/features/messaging/local-preferences';
import { useChatThread } from '@/src/features/messaging/useChatThread';
import { queryKeys, useNegotiation } from '@/src/hooks/queries';
import { useI18n } from '@/src/i18n';
import { messagingApi } from '@/src/services/api/endpoints/messaging';
import { parityCustomerApi } from '@/src/services/api/endpoints/parity-customer';
import { requestsApi } from '@/src/services/api/endpoints/requests';
import { toApiError } from '@/src/services/api/errors';
import { useAuthStore } from '@/src/stores/auth.store';
import { useTheme } from '@/src/theme/ThemeProvider';
import type { ChatMessage } from '@/src/types/api';
import { offerStatus } from '@/src/utils/offer-status';
import { formatBusinessName, formatDisplayName, formatServiceTitle } from '@/src/utils/format';

export default function ChatScreen() {
  const { id: rawId } = useLocalSearchParams<{ id?: string | string[] }>();
  const id = Array.isArray(rawId) ? rawId[0] : rawId;
  // A new key per chat, so nothing typed or queued in one can end up in another.
  return <Thread key={id} id={id} />;
}

function Thread({ id }: { id: string | undefined }) {
  const router = useRouter();
  const { colors, spacing, typography, borderWidth, hit } = useTheme();
  const { t, date, locale } = useI18n();
  const queryClient = useQueryClient();
  const user = useAuthStore((state) => state.user);
  const conversationKey = useMemo(() => ['conversation', id ?? ''] as const, [id]);
  const conversation = useQuery({
    queryKey: conversationKey,
    queryFn: () => messagingApi.conversation(id!),
    enabled: Boolean(id),
  });
  const requestId = conversation.data?.serviceRequestId ?? conversation.data?.serviceRequest?.id;
  const negotiation = useNegotiation(requestId);
  const [draft, setDraft] = useState('');
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [editing, setEditing] = useState<ChatMessage | null>(null);
  const [selected, setSelected] = useState<ChatMessage | null>(null);
  const [deleting, setDeleting] = useState<ChatMessage | null>(null);
  const [reporting, setReporting] = useState<ChatMessage | null>(null);
  const [notice, setNotice] = useState<{ text: string; tone: 'error' | 'success' } | null>(null);
  const [muted, setMuted] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [translations, setTranslations] = useState<Record<string, { source?: string | null; text: string }>>({});
  const [translating, setTranslating] = useState<string | null>(null);
  const [assistOpen, setAssistOpen] = useState(false);
  const [assistBusy, setAssistBusy] = useState(false);
  const [assistResult, setAssistResult] = useState<Awaited<ReturnType<typeof messagingApi.assist>> | null>(null);
  const [assistError, setAssistError] = useState<string | null>(null);
  const [atBottom, setAtBottom] = useState(true);
  const [quoting, setQuoting] = useState(false);
  const scrollRef = useRef<ComponentRef<typeof ScrollView> | null>(null);
  const stick = useRef(true);

  const onPricing = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: conversationKey });
    if (requestId) void queryClient.invalidateQueries({ queryKey: queryKeys.negotiation(requestId) });
  }, [conversationKey, queryClient, requestId]);
  const thread = useChatThread({ id, userId: user?.id, onPricing });
  const { messages, outbox, partnerReadAt } = thread;

  useEffect(() => {
    void messagingPreferences.isMuted(id ?? '').then(setMuted);
  }, [id]);
  // The list behind this screen shows the latest message and unread count.
  useEffect(
    () => () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.conversations });
    },
    [queryClient],
  );

  const toBottom = () => {
    stick.current = true;
    setAtBottom(true);
    scrollRef.current?.scrollToEnd({ animated: true });
  };

  const other = conversation.data?.participants?.find((participant) => participant.id !== user?.id);
  const otherName = formatDisplayName([other?.firstName, other?.lastName].filter(Boolean).join(' ').trim());
  const rawProviderName = conversation.data?.provider?.businessName?.trim();
  const providerName = rawProviderName ? formatBusinessName(rawProviderName) : undefined;
  const title =
    (user?.role === 'PROVIDER' ? otherName || providerName : providerName || otherName) ||
    t('messaging.conversation');
  const isProvider = user?.role === 'PROVIDER';
  const online = Boolean(other?.id && thread.onlineIds.includes(other.id));
  const phone = conversation.data?.contactPhone?.replace(/[^\d+]/g, '');

  // Sent messages and the ones still on their way are one list to the reader.
  const grouped = useMemo(() => {
    const waiting = outbox.map((item): ChatMessage & { queued: OutboxItem } => ({
      id: item.clientMessageId,
      conversationId: id ?? '',
      senderId: user?.id ?? '',
      createdAt: item.createdAt,
      body: item.body,
      latitude: item.location?.latitude,
      longitude: item.location?.longitude,
      locationLabel: item.location?.label,
      replyTo: item.replyTo,
      attachments: item.files?.map((file) => ({
        storageKey: file.uri,
        url: file.uri,
        mimeType: file.type,
        fileName: file.name,
        durationMs: file.durationMs,
      })),
      queued: item,
    }));
    const needle = searchQuery.trim().toLowerCase();
    let previous = '';
    return [...messages, ...waiting]
      .filter((message) => !needle || message.body?.toLowerCase().includes(needle))
      .map((message) => {
        const label = date(message.createdAt, { month: 'short', day: 'numeric' });
        const separator = label && label !== previous ? label : null;
        previous = label || previous;
        return { message: message as ChatMessage & { queued?: OutboxItem }, separator };
      });
  }, [date, id, messages, outbox, searchQuery, user?.id]);

  /** Runs an action and tells the person in words when it did not work. */
  const attempt = async (action: () => Promise<unknown>) => {
    setNotice(null);
    try {
      await action();
      return true;
    } catch (error) {
      setNotice({ text: toApiError(error).message || t('core.chatActionFailed'), tone: 'error' });
      return false;
    }
  };

  const react = (message: ChatMessage, emoji: string) => {
    if (!id) return;
    setSelected(null);
    const current = message.reactions?.find((reaction) => reaction.userId === user?.id)?.emoji;
    void attempt(async () => thread.receive([await messagingApi.react(id, message.id, current === emoji ? null : emoji)]));
  };

  const closeContext = () => {
    if (editing) setDraft('');
    setEditing(null);
    setReplyTo(null);
  };

  const changeDraft = (value: string) => {
    setDraft(value);
    if (!editing) thread.setTypingState(Boolean(value.trim()));
  };

  // Translations sit beside the untouched original and every AI draft is just
  // text in the composer: nothing is sent automatically.
  const toggleTranslation = async (message: ChatMessage) => {
    if (!id || translating) return;
    if (translations[message.id]?.source === message.body) {
      setTranslations((current) => {
        const next = { ...current };
        delete next[message.id];
        return next;
      });
      return;
    }
    setTranslating(message.id);
    try {
      const result = await messagingApi.translateMessage(id, message.id, locale);
      setTranslations((current) => ({ ...current, [message.id]: { source: message.body, text: result.translatedText } }));
    } catch (error) {
      Alert.alert(t('messaging.title'), toApiError(error).message || t('messaging.translationError'));
    } finally {
      setTranslating(null);
    }
  };

  const runAssist = async (mode: AssistMode) => {
    if (!id || assistBusy) return;
    setAssistOpen(true);
    setAssistBusy(true);
    setAssistResult(null);
    setAssistError(null);
    try {
      setAssistResult(await messagingApi.assist(id, { mode, language: locale }));
    } catch (error) {
      setAssistError(toApiError(error).message || t('messaging.assistError'));
    } finally {
      setAssistBusy(false);
    }
  };

  const toggleMute = async () => {
    if (!id) return;
    const mutedNow = await messagingPreferences.toggleMuted(id);
    setMuted(mutedNow);
    setOptionsOpen(false);
  };

  const hideConversation = async () => {
    if (!id) return;
    await messagingPreferences.hide(id);
    void queryClient.invalidateQueries({ queryKey: queryKeys.conversations });
    setOptionsOpen(false);
    router.back();
  };

  const invalidatePricing = async () => {
    await Promise.all([
      thread.refresh(true),
      queryClient.invalidateQueries({ queryKey: conversationKey }),
      ...(requestId ? [queryClient.invalidateQueries({ queryKey: queryKeys.negotiation(requestId) })] : []),
    ]);
  };

  const acceptOffer = useMutation({
    mutationFn: async (message: ChatMessage): Promise<void> => {
      if (!message.quote?.id) throw new Error('Missing price offer');
      await requestsApi.acceptQuote(message.quote.id, message.quoteRevision?.id);
    },
    onSuccess: () => void invalidatePricing(),
    onError: () => Alert.alert(t('messaging.title'), t('pricing.errorOffer')),
  });

  const suggestPrice = useMutation({
    mutationFn: async ({ message, price, conditions }: { message: ChatMessage; price: number; conditions: string }) => {
      const quoteId = message.quote?.id;
      if (!quoteId) throw new Error('Missing price offer');
      const pendingRevision = message.quoteRevision?.status === 'PENDING' ? message.quoteRevision : null;
      if (pendingRevision) await requestsApi.rejectRevision(pendingRevision.id);
      return requestsApi.createRevision(quoteId, price, conditions || undefined);
    },
    onSuccess: () => void invalidatePricing(),
    onError: (error) => Alert.alert(t('messaging.title'), toApiError(error).message || t('pricing.errorSuggestion')),
  });

  const confirmBooking = useMutation({
    mutationFn: () => {
      const bookingId = negotiation.data?.booking?.id;
      if (!bookingId) throw new Error('Missing booking');
      return requestsApi.updateBookingStatus(bookingId, 'CONFIRMED');
    },
    onSuccess: () => void invalidatePricing(),
    onError: () => Alert.alert(t('messaging.title'), t('pricing.errorConfirmation')),
  });

  const openTarget = () => {
    if (!conversation.data) return;
    if (conversation.data.serviceRequest?.id) {
      router.push(
        user?.role === 'PROVIDER'
          ? `/provider/request/${conversation.data.serviceRequest.id}`
          : `/request/${conversation.data.serviceRequest.id}`,
      );
    } else if (conversation.data.provider?.id) {
      router.push(`/provider/${conversation.data.provider.id}`);
    }
    setOptionsOpen(false);
  };

  const selectedMine = Boolean(selected && selected.senderId === user?.id);
  const selectedText = selected?.latitude == null ? selected?.body?.trim() : '';
  // Chats from before every chat belonged to a request: to read only.
  const readOnly = Boolean(conversation.data) && !requestId;
  // The request with its prices and booking as they are now; a card in the
  // chat only keeps what was true when it was sent.
  const deal = negotiation.data;
  const role = deal?.viewerRole ?? (isProvider ? 'PROVIDER' : 'CLIENT');
  const canQuote =
    role === 'PROVIDER' &&
    ['OPEN', 'QUOTED', 'NEGOTIATING'].includes(deal?.request?.status ?? '') &&
    !deal?.quotes?.some((quote) => quote.status === 'PENDING' && offerStatus(quote, null, role).status !== 'EXPIRED');
  // Once there is a booking, the reasons to book are old news.
  const notBooked = ['OPEN', 'QUOTED', 'NEGOTIATING'].includes(deal?.request?.status ?? conversation.data?.serviceRequest?.status ?? '');
  const lastBookingCard = messages.filter(({ kind }) => kind === 'PRICE_AGREEMENT' || kind === 'BOOKING_CONFIRMED').pop()?.id;
  const canEdit =
    !readOnly &&
    selectedMine && Boolean(selectedText) && Date.now() - new Date(selected!.createdAt).getTime() < EDIT_WINDOW_MS;

  return (
    <Screen
      scroll={false}
      padded={false}
      edges={['top', 'bottom']}
      contentStyle={styles.root}
      style={{ backgroundColor: colors.background }}
    >
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.root}>
        <View
          style={[
            styles.header,
            {
              backgroundColor: colors.background,
              borderBottomColor: colors.border,
              borderBottomWidth: borderWidth.thin,
            },
          ]}
        >
          <AppScreenHeader
            title={title}
            subtitle={
              thread.typing
                ? t('messaging.typing')
                : online
                  ? t('messaging.online')
                  : conversation.data?.serviceRequest?.title
                    ? formatServiceTitle(conversation.data.serviceRequest.title)
                    : undefined
            }
            action={
              <View style={styles.headerActions}>
                {phone ? (
                  <IconButton
                    icon={<Phone size={20} />}
                    label={`${t('core.chatCall')} ${title}`}
                    variant="primary"
                    size={hit.min}
                    onPress={() => void attempt(() => Linking.openURL(`tel:${phone}`))}
                  />
                ) : null}
                <IconButton
                  icon={<MoreVertical size={20} />}
                  label={t('messaging.options')}
                  size={hit.min}
                  onPress={() => setOptionsOpen(true)}
                />
              </View>
            }
          />
          {searchOpen ? (
            <View style={styles.searchRow}>
              <TextInput
                accessibilityLabel={t('messaging.searchInConversation')}
                placeholder={t('messaging.searchInConversation')}
                placeholderTextColor={colors.textMuted}
                value={searchQuery}
                onChangeText={setSearchQuery}
                style={[
                  styles.searchInput,
                  { backgroundColor: colors.surfaceAlt, borderColor: colors.border, color: colors.text },
                ]}
              />
              <IconButton
                icon={<X size={18} />}
                label={t('messaging.detailsClose')}
                variant="ghost"
                size={hit.compact}
                onPress={() => {
                  setSearchOpen(false);
                  setSearchQuery('');
                }}
              />
            </View>
          ) : null}
        </View>
        {thread.offline ? (
          <View style={styles.notice}>
            <Notice message={t('core.chatOffline')} tone="warning" />
          </View>
        ) : null}

        {notBooked ? (
          <View style={[styles.bookHere, { backgroundColor: colors.primarySoft }]}>
            <ShieldCheck size={16} color={colors.text} />
            <Text style={[typography.caption, styles.quoteText, { color: colors.text }]}>{t('core.bookHere')}</Text>
          </View>
        ) : null}
        <View style={styles.messages}>
          <ScrollView
            ref={scrollRef}
            contentContainerStyle={styles.messagesContent}
            keyboardShouldPersistTaps="handled"
            maintainVisibleContentPosition={{ minIndexForVisible: 1 }}
            scrollEventThrottle={100}
            onScroll={({ nativeEvent: { contentOffset, contentSize, layoutMeasurement } }) => {
              const near = contentSize.height - contentOffset.y - layoutMeasurement.height < 80;
              stick.current = near;
              if (near !== atBottom) setAtBottom(near);
            }}
            // Follow new messages only when the reader is already at the end.
            onContentSizeChange={() => {
              if (stick.current) scrollRef.current?.scrollToEnd({ animated: false });
            }}
          >
            {thread.hasOlder && !searchQuery ? (
              <Button
                label={thread.loadingOlder ? t('core.chatLoading') : t('core.chatOlder')}
                variant="secondary"
                size="sm"
                disabled={thread.loadingOlder}
                onPress={() => {
                  stick.current = false;
                  void thread.loadOlder();
                }}
              />
            ) : null}
            {thread.error && !messages.length ? (
              <ErrorState
                title={t('messaging.messagesLoadError')}
                message={toApiError(thread.error).message}
                onRetry={() => void thread.refresh()}
              />
            ) : thread.loading && !grouped.length ? (
              <View style={{ gap: spacing.sm }}>
                <Skeleton width="70%" height={44} style={{ alignSelf: 'flex-start' }} />
                <Skeleton width="60%" height={44} style={{ alignSelf: 'flex-end' }} />
                <Skeleton width="75%" height={44} style={{ alignSelf: 'flex-start' }} />
              </View>
            ) : grouped.length ? (
              grouped.map(({ message, separator }) => {
                const mine = message.senderId === user?.id;
                const { queued } = message;
                const quote = deal?.quotes?.find((item) => item.id === message.quote?.id) ?? message.quote;
                const quoteRevision = quote?.revisions?.find((item) => item.id === message.quoteRevision?.id) ?? message.quoteRevision;
                const offer = quote ? offerStatus(quote, quoteRevision, role) : null;
                const canAnswer = !mine && !readOnly && Boolean(offer?.canAnswer);
                const translation = translations[message.id];
                const translated = translation?.source === message.body ? translation?.text : undefined;
                const read = Boolean(partnerReadAt && message.createdAt <= partnerReadAt);
                const isCard = Boolean(message.kind && message.kind !== 'TEXT');
                return (
                  <View key={message.id} style={styles.group}>
                    {separator ? (
                      <Text style={[typography.caption, styles.separator, { color: colors.textMuted }]}>{separator}</Text>
                    ) : null}
                    {message.kind === 'PRICE_OFFER' && offer ? (
                      <PriceOfferCard
                        message={{ quote, quoteRevision }}
                        status={offer.status}
                        mine={mine}
                        canAccept={canAnswer}
                        canSuggest={canAnswer}
                        busy={acceptOffer.isPending || suggestPrice.isPending}
                        onAccept={() => acceptOffer.mutate(message)}
                        onSuggest={(price, conditions) => suggestPrice.mutate({ message: { ...message, quoteRevision }, price, conditions })}
                      />
                    ) : null}
                    {message.kind === 'PRICE_AGREEMENT' || message.kind === 'BOOKING_CONFIRMED' ? (
                      <PriceAgreementCard
                        message={message}
                        agreement={deal?.agreement ?? message.agreement}
                        mine={mine}
                        place={quote?.place}
                        booking={message.id === lastBookingCard ? deal?.booking : null}
                        busy={confirmBooking.isPending}
                        onConfirm={() => confirmBooking.mutate()}
                      />
                    ) : null}
                    {!isCard ? (
                      <ChatBubble
                        message={message}
                        mine={mine}
                        userId={user?.id}
                        status={queued ? queued.status : mine ? (read ? 'read' : 'sent') : undefined}
                        translation={translated}
                        onPress={queued || message.deletedAt ? undefined : () => setSelected(message)}
                      />
                    ) : null}
                    {queued?.status === 'failed' ? (
                      <View accessibilityLiveRegion="polite" style={styles.failed}>
                        <Text style={[typography.caption, { color: colors.danger }]}>
                          {queued.error || t('core.chatFailed')}
                        </Text>
                        <View style={styles.failedActions}>
                          <Chip label={t('core.chatRetry')} onPress={() => thread.retry(message.id)} />
                          <Chip label={t('core.chatDelete')} onPress={() => thread.discard(message.id)} />
                        </View>
                      </View>
                    ) : null}
                    {!mine && !isCard && message.body?.trim() && message.latitude == null ? (
                      <Pressable
                        accessibilityRole="button"
                        disabled={translating === message.id}
                        hitSlop={8}
                        onPress={() => void toggleTranslation(message)}
                        style={styles.translateButton}
                      >
                        <Languages size={14} color={colors.textMuted} />
                        <Text style={[typography.caption, { color: colors.textMuted }]}>
                          {translating === message.id
                            ? t('messaging.translating')
                            : translated
                              ? t('messaging.hideTranslation')
                              : t('messaging.translate')}
                        </Text>
                      </Pressable>
                    ) : null}
                  </View>
                );
              })
            ) : searchQuery ? (
              <EmptyState title={t('messaging.noMessageMatches')} message={t('messaging.noMatchesBody')} />
            ) : (
              <View style={styles.emptyActions}>
                <EmptyState title={t('messaging.noMessages')} message={t('messaging.sayHello')} />
                {quickPhrases(isProvider)
                  .slice(0, 3)
                  .map((phrase) => (
                    <Chip key={phrase} label={t(phrase)} onPress={() => changeDraft(t(phrase))} />
                  ))}
              </View>
            )}
          </ScrollView>
          {!atBottom && grouped.length ? (
            <View style={styles.jump}>
              <IconButton icon={<ArrowDown size={20} />} label={t('core.chatNewest')} onPress={toBottom} />
            </View>
          ) : null}
        </View>

        {notice ? (
          <View style={styles.notice}>
            <Notice message={notice.text} tone={notice.tone} />
          </View>
        ) : null}
        {assistOpen ? (
          <View style={[styles.assistCard, { backgroundColor: colors.surfaceAlt, borderColor: colors.border, borderWidth: borderWidth.thin }]}>
            <View style={styles.assistClose}>
              <IconButton icon={<X size={18} />} label={t('messaging.hideAssistant')} variant="ghost" onPress={() => setAssistOpen(false)} />
            </View>
            {assistBusy ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <ActivityIndicator size="small" color={colors.primary} />
                <Text style={[typography.small, { color: colors.textMuted }]}>
                  {t('messaging.drafting')}
                </Text>
              </View>
            ) : null}
            {!assistBusy && assistError ? (
              <Text style={[typography.small, { color: colors.danger }]}>{assistError}</Text>
            ) : null}
            {!assistBusy && assistResult?.mode === 'suggest-reply' ? (
              <>
                <Text style={[typography.small, { color: colors.text }]}>{assistResult.draft}</Text>
                {assistResult.notes ? (
                  <Text style={[typography.caption, { color: colors.textMuted }]}>
                    {t('messaging.tip')}: {assistResult.notes}
                  </Text>
                ) : null}
                <Button
                  label={t('messaging.useDraft')}
                  size="sm"
                  onPress={() => {
                    setDraft(assistResult.draft ?? '');
                    setAssistOpen(false);
                  }}
                />
                <Text style={[typography.caption, { color: colors.textMuted }]}>{t('messaging.editBeforeSend')}</Text>
              </>
            ) : null}
            {!assistBusy && assistResult?.mode === 'summary' ? (
              <View style={styles.assistList}>
                {assistResult.summary ? (
                  <Text style={[typography.small, { color: colors.text }]}>{assistResult.summary}</Text>
                ) : null}
                {assistResult.points?.map((point) => (
                  <Text key={point} style={[typography.caption, { color: colors.textSecondary }]}>
                    • {point}
                  </Text>
                ))}
                {assistResult.openQuestions?.length ? (
                  <>
                    <Text style={[typography.caption, { color: colors.textMuted, textTransform: 'uppercase' }]}>
                      {t('messaging.stillOpen')}
                    </Text>
                    {assistResult.openQuestions.map((question) => (
                      <Text key={question} style={[typography.caption, { color: colors.textSecondary }]}>
                        • {question}
                      </Text>
                    ))}
                  </>
                ) : null}
                {assistResult.nextSteps?.length ? (
                  <>
                    <Text style={[typography.caption, { color: colors.textMuted, textTransform: 'uppercase' }]}>
                      {t('messaging.nextSteps')}
                    </Text>
                    {assistResult.nextSteps.map((step) => (
                      <Text key={step} style={[typography.caption, { color: colors.textSecondary }]}>
                        • {step}
                      </Text>
                    ))}
                  </>
                ) : null}
                <Text style={[typography.caption, { color: colors.textMuted }]}>
                  {t('messaging.summaryDisclaimer')}
                </Text>
              </View>
            ) : null}
            {!assistBusy && assistResult?.mode === 'clarify' ? (
              <View style={styles.assistList}>
                {assistResult.questions?.length ? (
                  <>
                    <Text style={[typography.caption, { color: colors.textMuted, textTransform: 'uppercase' }]}>
                      {t('messaging.youCouldAsk')}
                    </Text>
                    {assistResult.questions.map((question) => (
                      <Pressable
                        key={question}
                        accessibilityRole="button"
                        onPress={() => {
                          setDraft(question);
                          setAssistOpen(false);
                        }}
                      >
                        <Text style={[typography.small, { color: colors.primary }]}>{question}</Text>
                      </Pressable>
                    ))}
                  </>
                ) : (
                  <Text style={[typography.small, { color: colors.text }]}>{t('messaging.allClear')}</Text>
                )}
              </View>
            ) : null}
          </View>
        ) : null}

        {conversation.data?.hire ? (
          <HireCheck
            conversationId={conversation.data.id}
            hire={conversation.data.hire}
            name={title}
            request={deal?.request}
            offered={deal?.quotes?.find((quote) => quote.providerId === conversation.data?.providerId && quote.status === 'PENDING')?.price}
            onChanged={() => void invalidatePricing()}
          />
        ) : null}
        {canQuote && deal?.request && !conversation.data?.hire ? (
          <>
            <View style={[styles.quoteBar, { backgroundColor: colors.primarySoft }]}>
              <Text style={[typography.small, styles.quoteText, { color: colors.text }]}>{t('core.quoteReady')}</Text>
              <Button label={t('core.sendQuote')} size="sm" onPress={() => setQuoting(true)} />
            </View>
            <SendQuoteSheet
              request={deal.request}
              visible={quoting}
              onClose={() => setQuoting(false)}
              onSent={() => {
                setQuoting(false);
                stick.current = true;
                void invalidatePricing();
              }}
            />
          </>
        ) : null}
        {readOnly ? (
          <Card style={styles.oldChat}>
            <Text style={[typography.body, { color: colors.text }]}>{t('core.oldChat')}</Text>
            {!isProvider && conversation.data?.provider?.id ? (
              <Button
                label={t('core.askPrice')}
                fullWidth
                onPress={() => router.push({ pathname: '/request/new', params: { providerId: conversation.data!.provider!.id } })}
              />
            ) : null}
          </Card>
        ) : <ChatComposer
          body={draft}
          onBody={changeDraft}
          isProvider={isProvider}
          replyTo={replyTo}
          editing={editing}
          onCancelContext={closeContext}
          onAssist={(mode) => void runAssist(mode)}
          onSend={(message) => {
            stick.current = true;
            thread.send({ ...message, ...(replyTo ? { replyTo } : {}) });
            thread.setTypingState(false);
            if (message.body) setDraft('');
            setReplyTo(null);
            setNotice(null);
          }}
          onSaveEdit={(text) => {
            if (!id || !editing) return;
            void attempt(async () => thread.receive([await messagingApi.editMessage(id, editing.id, text)])).then(
              (saved) => saved && closeContext(),
            );
          }}
        />}
      </KeyboardAvoidingView>

      <BottomSheet visible={Boolean(selected)} title={t('core.chatOptions')} onClose={() => setSelected(null)}>
        {selected ? (
          <View style={styles.menu}>
            <Text numberOfLines={2} style={[typography.small, { color: colors.textSecondary }]}>
              {messagePreview(selected, t)}
            </Text>
            <View accessibilityLabel={t('core.chatReact')} style={styles.reactions}>
              {REACTIONS.map((emoji) => {
                const active = selected.reactions?.some((r) => r.userId === user?.id && r.emoji === emoji);
                return (
                  <Pressable
                    key={emoji}
                    accessibilityRole="button"
                    accessibilityLabel={emoji}
                    accessibilityState={{ selected: active }}
                    onPress={() => react(selected, emoji)}
                    style={[styles.reaction, active && { backgroundColor: colors.primarySoft }]}
                  >
                    <Text style={styles.emoji}>{emoji}</Text>
                  </Pressable>
                );
              })}
            </View>
            {readOnly ? null : (
              <MenuRow
                icon={<Reply size={20} color={colors.primary} />}
                label={t('core.chatReply')}
                onPress={() => {
                  if (editing) setDraft('');
                  setEditing(null);
                  setReplyTo(selected);
                  setSelected(null);
                }}
              />
            )}
            {selected.body?.trim() ? (
              <MenuRow
                icon={<Copy size={20} color={colors.primary} />}
                label={t('core.chatCopy')}
                onPress={() => {
                  const text = selected.body!;
                  setSelected(null);
                  void attempt(() => Clipboard.setStringAsync(text));
                }}
              />
            ) : null}
            {canEdit ? (
              <MenuRow
                icon={<Pencil size={20} color={colors.primary} />}
                label={t('core.chatEdit')}
                onPress={() => {
                  setReplyTo(null);
                  setEditing(selected);
                  setDraft(selected.body ?? '');
                  setSelected(null);
                }}
              />
            ) : null}
            {selectedMine ? (
              <MenuRow
                destructive
                icon={<Trash2 size={20} color={colors.danger} />}
                label={t('core.chatDelete')}
                onPress={() => {
                  setDeleting(selected);
                  setSelected(null);
                }}
              />
            ) : (
              <MenuRow
                destructive
                icon={<Flag size={20} color={colors.danger} />}
                label={t('core.chatReport')}
                onPress={() => {
                  setReporting(selected);
                  setSelected(null);
                }}
              />
            )}
          </View>
        ) : null}
      </BottomSheet>

      <ConfirmDialog
        visible={Boolean(deleting)}
        title={t('core.chatDeleteAsk')}
        message={t('core.chatDeleteBody')}
        confirmLabel={t('core.chatDelete')}
        destructive
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          const target = deleting;
          setDeleting(null);
          if (id && target) void attempt(async () => thread.receive([await messagingApi.deleteMessage(id, target.id)]));
        }}
      />
      <ConfirmDialog
        visible={Boolean(reporting)}
        title={t('core.chatReportAsk')}
        message={t('core.chatReportBody')}
        confirmLabel={t('core.chatReport')}
        destructive
        onCancel={() => setReporting(null)}
        onConfirm={() => {
          const target = reporting;
          setReporting(null);
          if (!target) return;
          void attempt(() =>
            parityCustomerApi.createReport({
              targetType: 'MESSAGE',
              targetId: target.id,
              category: 'OTHER',
              reason: 'Reported from the chat in the phone app',
            }),
          ).then((sent) => sent && setNotice({ text: t('core.chatReported'), tone: 'success' }));
        }}
      />

      <BottomSheet visible={optionsOpen} title={t('messaging.options')} onClose={() => setOptionsOpen(false)}>
        <View style={{ gap: spacing.sm }}>
          <MenuRow
            icon={<Search size={20} color={colors.primary} />}
            label={t('messaging.searchMessages')}
            onPress={() => {
              setOptionsOpen(false);
              setSearchOpen(true);
            }}
          />
          {conversation.data?.serviceRequest?.id || conversation.data?.provider?.id ? (
            <Card variant="flat" onPress={openTarget} style={styles.optionRow}>
              <Text style={[typography.body, { color: colors.text }]}>
                {conversation.data.serviceRequest?.id ? t('messaging.viewRequest') : t('messaging.viewProfile')}
              </Text>
            </Card>
          ) : null}
          <Card variant="flat" onPress={() => void toggleMute()} style={styles.optionRow}>
            <Text style={[typography.body, { color: colors.text }]}>
              {muted ? t('messaging.unmute') : t('messaging.mute')}
            </Text>
          </Card>
          <Card variant="flat" onPress={() => void hideConversation()} style={styles.optionRow}>
            <Text style={[typography.body, { color: colors.text }]}>{t('messaging.clearLocal')}</Text>
            <Text style={[typography.caption, { color: colors.textMuted }]}>{t('messaging.clearLocalBody')}</Text>
          </Card>
        </View>
      </BottomSheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  bookHere: { flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 12, marginTop: 8, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12 },
  quoteBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginHorizontal: 12, paddingHorizontal: 16, paddingVertical: 8, borderRadius: 16 },
  quoteText: { flex: 1, minWidth: 0 },
  oldChat: { gap: 12, marginBottom: 12 },
  root: { flex: 1, paddingHorizontal: 0, paddingVertical: 0 },
  header: { paddingHorizontal: 12, paddingTop: 8 },
  headerActions: { flexDirection: 'row', gap: 6 },
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingBottom: 10 },
  searchInput: { flex: 1, minHeight: 44, borderRadius: 12, borderWidth: 1, paddingHorizontal: 12, fontSize: 14 },
  notice: { paddingHorizontal: 12, paddingTop: 6 },
  messages: { flex: 1 },
  messagesContent: { padding: 14, gap: 10, justifyContent: 'flex-end', flexGrow: 1 },
  group: { gap: 4 },
  separator: { textAlign: 'center', paddingVertical: 4 },
  translateButton: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 4, padding: 4 },
  failed: { alignItems: 'flex-end', gap: 4 },
  failedActions: { flexDirection: 'row', gap: 6 },
  emptyActions: { alignItems: 'center', gap: 8 },
  jump: { position: 'absolute', right: 12, bottom: 12 },
  assistCard: { marginHorizontal: 12, marginTop: 6, borderRadius: 12, padding: 10, gap: 6 },
  assistClose: { alignSelf: 'flex-end', marginBottom: -34, zIndex: 1 },
  assistList: { gap: 4 },
  menu: { gap: 6 },
  reactions: { flexDirection: 'row', justifyContent: 'space-between' },
  reaction: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  emoji: { fontSize: 26, lineHeight: 34 },
  optionRow: { gap: 4 },
});
