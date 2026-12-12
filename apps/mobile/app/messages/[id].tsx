import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  Check,
  CheckCheck,
  Languages,
  MoreVertical,
  Paperclip,
  Search,
  Send,
  Sparkles,
  Video,
  X,
} from '@/src/components/icons';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text, TextInput } from '@/src/components/ui/Typography';
import type { ComponentRef } from 'react';
import { PriceAgreementCard, PriceOfferCard } from '@/src/components/domain/ChatPriceCards';
import { AppScreenHeader } from '@/src/components/ui/AppScreenHeader';
import { Avatar } from '@/src/components/ui/Badges';
import { BottomSheet } from '@/src/components/ui/BottomSheet';
import { Card } from '@/src/components/ui/Card';
import { Button } from '@/src/components/ui/Button';
import { Chip } from '@/src/components/ui/Chip';
import { IconButton } from '@/src/components/ui/IconButton';
import { Screen } from '@/src/components/ui/Screen';
import { Skeleton } from '@/src/components/ui/Skeleton';
import { EmptyState, ErrorState } from '@/src/components/ui/States';
import { messagingPreferences } from '@/src/features/messaging/local-preferences';
import { useMessagingSocket } from '@/src/features/messaging/useMessagingSocket';
import { queryKeys, useMessages, useNegotiation } from '@/src/hooks/queries';
import { useI18n } from '@/src/i18n';
import { filesApi } from '@/src/services/api/endpoints/files';
import { messagingApi } from '@/src/services/api/endpoints/messaging';
import { requestsApi } from '@/src/services/api/endpoints/requests';
import { toApiError } from '@/src/services/api/errors';
import { connectSocket, getSocket } from '@/src/services/socket';
import { useAuthStore } from '@/src/stores/auth.store';
import { useTheme } from '@/src/theme/ThemeProvider';
import type { ChatMessage, ConversationItem } from '@/src/types/api';
import { formatBusinessName, formatDisplayName, formatServiceTitle } from '@/src/utils/format';

type PendingAttachment = { storageKey: string; mimeType?: string };

type PendingSend = {
  id: string;
  body?: string;
  attachments: PendingAttachment[];
  status: 'pending' | 'failed';
  retrying?: boolean;
  createdAt: string;
};

export default function ChatScreen() {
  const { id: rawId } = useLocalSearchParams<{ id?: string | string[] }>();
  const id = Array.isArray(rawId) ? rawId[0] : rawId;
  const router = useRouter();
  const { colors, spacing, typography, borderWidth, hit } = useTheme();
  const { t, date, locale } = useI18n();
  const queryClient = useQueryClient();
  const user = useAuthStore((state) => state.user);
  const conversationKey = useMemo(() => ['conversation', id ?? ''] as const, [id]);
  const messages = useMessages(id, { limit: 50 });
  const conversation = useQuery({
    queryKey: conversationKey,
    queryFn: () => messagingApi.conversation(id!),
    enabled: Boolean(id),
  });
  const requestId = conversation.data?.serviceRequestId ?? conversation.data?.serviceRequest?.id;
  const negotiation = useNegotiation(requestId);
  const [items, setItems] = useState<ChatMessage[]>([]);
  const [pending, setPending] = useState<PendingSend[]>([]);
  const [draft, setDraft] = useState('');
  const [typing, setTyping] = useState(false);
  const [online, setOnline] = useState(false);
  const [muted, setMuted] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [detailsFor, setDetailsFor] = useState<ChatMessage | null>(null);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [translations, setTranslations] = useState<Record<string, string>>({});
  const [translating, setTranslating] = useState<string | null>(null);
  const [assistOpen, setAssistOpen] = useState(false);
  const [assistBusy, setAssistBusy] = useState(false);
  const [assistResult, setAssistResult] = useState<Awaited<ReturnType<typeof messagingApi.assist>> | null>(null);
  const [assistError, setAssistError] = useState<string | null>(null);
  const scrollRef = useRef<ComponentRef<typeof ScrollView> | null>(null);
  const typingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inFlightSends = useRef<Set<string>>(new Set());
  const nextPendingId = useRef(0);

  const markRead = useCallback(() => {
    if (!id) return;
    void messagingApi
      .markRead(id)
      .then(() => {
        void queryClient.invalidateQueries({ queryKey: conversationKey });
        void queryClient.invalidateQueries({ queryKey: queryKeys.conversations });
      })
      .catch(() => undefined);
  }, [conversationKey, id, queryClient]);

  useEffect(() => {
    void messagingPreferences.isMuted(id ?? '').then(setMuted);
  }, [id]);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    let joinedSocket: ReturnType<typeof getSocket> = null;
    let marked = false;
    const join = () => joinedSocket?.emit('conversation:join', id);
    const onConnect = () => {
      join();
      void queryClient.invalidateQueries({ queryKey: conversationKey });
      void queryClient.invalidateQueries({ queryKey: ['messages', id] });
      void queryClient.invalidateQueries({ queryKey: queryKeys.conversations });
    };
    void connectSocket().then((socket) => {
      joinedSocket = socket;
      if (!socket || cancelled) return;
      socket.on('connect', onConnect);
      if (socket.connected) join();
      if (!marked) {
        marked = true;
        markRead();
      }
    });
    return () => {
      cancelled = true;
      joinedSocket?.off('connect', onConnect);
      getSocket()?.emit('typing', { conversationId: id, isTyping: false });
      getSocket()?.emit('conversation:leave', id);
      if (typingTimer.current) clearTimeout(typingTimer.current);
    };
  }, [conversationKey, id, markRead, queryClient]);

  useMessagingSocket({
    onConversationUpdated: (payload) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.conversations });
      if (payload.conversationId !== id) return;
      void queryClient.invalidateQueries({ queryKey: conversationKey });
      void queryClient.invalidateQueries({ queryKey: ['messages', id] });
      const requestIdFromPayload =
        typeof payload.serviceRequestId === 'string'
          ? payload.serviceRequestId
          : conversation.data?.serviceRequestId ?? conversation.data?.serviceRequest?.id;
      if (requestIdFromPayload) void queryClient.invalidateQueries({ queryKey: queryKeys.negotiation(requestIdFromPayload) });
    },
    onPresenceUpdate: ({ userId, online: isOnline }) => {
      if (conversation.data?.participants?.some((participant) => participant.id === userId)) setOnline(isOnline);
    },
    onPresenceSnapshot: ({ userIds }) => {
      const otherId = conversation.data?.participants?.find((participant) => participant.id !== user?.id)?.id;
      if (otherId) setOnline(userIds.includes(otherId));
    },
    onMessageNew: (message: ChatMessage) => {
      if (message.conversationId !== id) return;
      setItems((current) => (current.some((item) => item.id === message.id) ? current : [...current, message]));
      if (message.kind && message.kind !== 'TEXT') {
        const relatedRequestId = conversation.data?.serviceRequestId ?? conversation.data?.serviceRequest?.id;
        if (relatedRequestId) void queryClient.invalidateQueries({ queryKey: queryKeys.negotiation(relatedRequestId) });
      }
      setPending((current) => {
        const matches = current.filter((item) => {
          if (item.status !== 'pending' || message.senderId !== user?.id) return false;
          const bodyMatches = (item.body ?? '') === (message.body ?? '');
          const messageAttachments = message.attachments ?? [];
          const attachmentsMatch =
            item.attachments.length === messageAttachments.length &&
            item.attachments.every(
              (attachment, index) => messageAttachments[index]?.storageKey === attachment.storageKey,
            );
          return bodyMatches && attachmentsMatch;
        });
        if (!matches.length) return current;
        const match = matches[0];
        return current.filter((item) => item.id !== match.id);
      });
      if (message.senderId !== user?.id) markRead();
    },
    onTyping: ({ userId, isTyping }) => {
      if (userId !== user?.id) setTyping(isTyping);
    },
    onMessageRead: ({ conversationId, userId: readerId, readAt }) => {
      if (conversationId !== id || readerId === user?.id) return;
      const previous = queryClient.getQueryData<ConversationItem>(conversationKey);
      if (!previous) return;
      queryClient.setQueryData<ConversationItem>(conversationKey, {
        ...previous,
        participants: previous.participants?.map((participant) =>
          participant.id === readerId ? { ...participant, lastReadAt: readAt } : participant,
        ),
      });
    },
  });

  useEffect(() => {
    setItems([]);
    setPending([]);
    setDraft('');
    setTyping(false);
    setOnline(false);
    setSearchQuery('');
    setSearchOpen(false);
    setDetailsFor(null);
    setOptionsOpen(false);
  }, [id]);

  useEffect(() => {
    if (messages.data) setItems(messages.data);
  }, [messages.data]);

  useEffect(() => {
    scrollRef.current?.scrollToEnd({ animated: true });
  }, [items.length, pending.length, typing]);


  const queueSend = (body?: string, attachments: PendingAttachment[] = []) => {
    const localId = `pending-${++nextPendingId.current}`;
    setPending((current) => [
      ...current,
      {
        id: localId,
        body,
        attachments,
        status: 'pending',
        createdAt: new Date().toISOString(),
      },
    ]);
    return localId;
  };

  const resolveSend = (localId: string) => {
    setPending((current) => current.filter((item) => item.id !== localId));
  };

  const finishSend = async (localId: string, body: string, attachments: PendingAttachment[]) => {
    if (!id || inFlightSends.current.has(localId)) return;
    inFlightSends.current.add(localId);
    try {
      const message = await messagingApi.sendMessage(
        id,
        body,
        attachments.map((attachment) => ({ storageKey: attachment.storageKey })),
      );
      setItems((current) => (current.some((item) => item.id === message.id) ? current : [...current, message]));
      resolveSend(localId);
      void queryClient.invalidateQueries({ queryKey: queryKeys.conversations });
    } catch (error) {
      setPending((current) =>
        current.map((item) => (item.id === localId ? { ...item, status: 'failed', retrying: false } : item)),
      );
      Alert.alert(t('messaging.title'), toApiError(error).message || t('messaging.sendError'));
    } finally {
      inFlightSends.current.delete(localId);
    }
  };

  // Connect For Me: translations sit beside the untouched original and every
  // AI draft is just text in the composer — nothing is sent automatically.
  const toggleTranslation = async (message: ChatMessage) => {
    if (!id || translating) return;
    if (translations[message.id]) {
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
      setTranslations((current) => ({ ...current, [message.id]: result.translatedText }));
    } catch (error) {
      Alert.alert(t('messaging.title'), toApiError(error).message || t('messaging.translationError'));
    } finally {
      setTranslating(null);
    }
  };

  const runAssist = async (mode: 'suggest-reply' | 'summary' | 'clarify') => {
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

  const send = async () => {
    const body = draft.trim();
    if (!body || !id) return;
    setDraft('');
    emitTyping(false);
    const localId = queueSend(body);
    await finishSend(localId, body, []);
  };

  const retry = async (item: PendingSend) => {
    if (item.retrying || inFlightSends.current.has(item.id) || !id) return;    setPending((current) => current.map((entry) => (entry.id === item.id ? { ...entry, status: 'pending', retrying: true } : entry)));
    await finishSend(item.id, item.body ?? '', item.attachments);
  };

  const attach = async () => {
    if (!id) return;
    let result: ImagePicker.ImagePickerResult;
    try {
      result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images', 'videos'],
        allowsMultipleSelection: true,
        selectionLimit: 5,
        quality: 0.7,
        videoMaxDuration: 60,
      });
    } catch {
      Alert.alert(t('messaging.title'), t('messaging.uploadError'));
      return;
    }
    if (result.canceled || !result.assets.length) return;
    const uploads: PendingAttachment[] = [];
    const localId = queueSend('', []);
    try {
      for (const asset of result.assets) {
        const mimeType = asset.mimeType ?? (asset.type === 'video' ? 'video/mp4' : 'image/jpeg');
        const uploaded = await filesApi.uploadMessageAttachment(id, {
          uri: asset.uri,
          name: asset.fileName ?? asset.uri.split('/').pop() ?? 'attachment',
          type: mimeType,
        });
        uploads.push({ storageKey: uploaded.storageKey, mimeType: uploaded.mimeType });
      }
      setPending((current) => current.map((item) => (item.id === localId ? { ...item, attachments: uploads } : item)));
    } catch {
      setPending((current) => current.map((item) => (item.id === localId ? { ...item, status: 'failed' } : item)));
      Alert.alert(t('messaging.title'), t('messaging.uploadError'));
      return;
    }
    await finishSend(localId, '', uploads);
  };

  const emitTyping = (isTyping: boolean) => {
    if (!id) return;
    getSocket()?.emit('typing', { conversationId: id, isTyping });
  };

  const onDraftChange = (value: string) => {
    setDraft(value);
    emitTyping(Boolean(value.trim()));
    if (typingTimer.current) clearTimeout(typingTimer.current);
    typingTimer.current = setTimeout(() => emitTyping(false), 1200);
  };

  const other = conversation.data?.participants?.find((participant) => participant.id !== user?.id);
  const otherName = formatDisplayName([other?.firstName, other?.lastName].filter(Boolean).join(' ').trim());
  const rawProviderName = conversation.data?.provider?.businessName?.trim();
  const providerName = rawProviderName ? formatBusinessName(rawProviderName) : undefined;
  const title =
    (user?.role === 'PROVIDER' ? otherName || providerName : providerName || otherName) ||
    t('messaging.conversation');
  const avatarUri =
    user?.role === 'PROVIDER'
      ? other?.avatarUrl ?? conversation.data?.provider?.avatarUrl ?? null
      : conversation.data?.provider?.avatarUrl ?? other?.avatarUrl ?? null;
  const readAt = useMemo(() => {
    const value = other?.lastReadAt ? new Date(other.lastReadAt).getTime() : 0;
    return Number.isFinite(value) ? value : 0;
  }, [other?.lastReadAt]);

  const visible = useMemo(() => {
    const needle = searchQuery.trim().toLowerCase();
    if (!needle) return items;
    return items.filter((message) => message.body?.toLowerCase().includes(needle));
  }, [items, searchQuery]);

  const grouped = useMemo(() => {
    let previous = '';
    return visible.map((message) => {
      const label = date(message.createdAt, { month: 'short', day: 'numeric' });
      const separator = label && label !== previous ? label : null;
      previous = label || previous;
      return { message, separator };
    });
  }, [date, visible]);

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
      queryClient.invalidateQueries({ queryKey: queryKeys.messages(id ?? '') }),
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
              backgroundColor: colors.surface,
              borderBottomColor: colors.border,
              borderBottomWidth: borderWidth.thin,
            },
          ]}
        >
          <AppScreenHeader
            title={title}
            eyebrow={online ? t('messaging.online') : t('messaging.conversation')}
            subtitle={conversation.data?.serviceRequest?.title
              ? formatServiceTitle(conversation.data.serviceRequest.title)
              : muted ? t('messaging.muted') : undefined}
            action={
              <Avatar uri={avatarUri} name={title} size={hit.compact} />
            }
          />
          <View style={styles.headerActions}>
            <IconButton
              icon={<Search size={18} />}
              label={t('messaging.searchMessages')}
              variant="ghost"
              size={hit.compact}
              onPress={() => setSearchOpen((value) => !value)}
            />
            <IconButton
              icon={<MoreVertical size={18} />}
              label={t('messaging.options')}
              variant="ghost"
              size={hit.compact}
              onPress={() => setOptionsOpen(true)}
            />
          </View>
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

        <ScrollView ref={scrollRef} style={styles.messages} contentContainerStyle={styles.messagesContent}>
          {messages.isError ? (
            <ErrorState
              title={t('messaging.messagesLoadError')}
              message={[
                toApiError(messages.error).message,
                __DEV__ && toApiError(messages.error).status ? `(HTTP ${toApiError(messages.error).status})` : '',
              ]
                .filter(Boolean)
                .join(' ')}
              onRetry={() => void messages.refetch()}
            />
          ) : messages.isPending && !items.length ? (
            <View style={{ gap: spacing.sm }}>
              <Skeleton width="70%" height={44} style={{ alignSelf: 'flex-start' }} />
              <Skeleton width="60%" height={44} style={{ alignSelf: 'flex-end' }} />
              <Skeleton width="75%" height={44} style={{ alignSelf: 'flex-start' }} />
            </View>
          ) : grouped.length ? (
            grouped.map(({ message, separator }) => {
              const mine = message.senderId === user?.id;
              const isRead = mine && readAt > 0 && new Date(message.createdAt).getTime() <= readAt;
              const isVideo = message.attachments?.some((attachment) => attachment.mimeType?.startsWith('video/'));
              const pendingRevision = message.quoteRevision?.status === 'PENDING' ? message.quoteRevision : null;
              const offerPending =
                pendingRevision != null ||
                (!message.quoteRevision && message.quote?.status === 'PENDING');
              const canAct = !mine && (pendingRevision ? pendingRevision.proposedBy !== user?.role : user?.role === 'CLIENT');
              const canOfferAction = canAct && offerPending;
              const bookingConfirmed =
                message.kind === t("ui.booking-confirmed") || negotiation.data?.booking?.status === 'CONFIRMED';
              const canConfirmBooking =
                !bookingConfirmed &&
                Boolean(negotiation.data?.booking?.id) &&
                negotiation.data?.booking?.status === 'ACCEPTED';
              return (
                <View key={message.id} style={styles.group}>
                  {separator ? (
                    <View style={styles.separator}>
                      <Text style={[typography.caption, { color: colors.textMuted }]}>{separator}</Text>
                    </View>
                  ) : null}
                  {message.kind === t("ui.price-offer") ? (
                    <PriceOfferCard
                      message={message}
                      mine={mine}
                      canAccept={canOfferAction}
                      canSuggest={canOfferAction}
                      busy={acceptOffer.isPending || suggestPrice.isPending}
                      onAccept={() => acceptOffer.mutate(message)}
                      onSuggest={(price, conditions) => suggestPrice.mutate({ message, price, conditions })}
                    />
                  ) : null}
                  {message.kind === t("ui.price-agreement") || message.kind === t("ui.booking-confirmed-2") ? (
                    <PriceAgreementCard
                      message={message}
                      agreement={negotiation.data?.agreement ?? message.agreement}
                      mine={mine}
                      confirmed={bookingConfirmed}
                      canConfirm={canConfirmBooking}
                      busy={confirmBooking.isPending}
                      onConfirm={() => confirmBooking.mutate()}
                    />
                  ) : null}
                  {message.kind === 'TEXT' || !message.kind ? (
                  <>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t('messaging.details')}
                    onPress={() => setDetailsFor(message)}
                    style={({ pressed }) => [
                      styles.bubble,
                      {
                        backgroundColor: mine ? colors.primary : colors.surface,
                        borderColor: colors.border,
                        alignSelf: mine ? 'flex-end' : 'flex-start',
                        borderWidth: mine ? 0 : borderWidth.thin,
                        opacity: pressed ? 0.88 : 1,
                      },
                    ]}
                  >
                    {!mine ? (
                      <Avatar
                        uri={message.sender?.avatarUrl}
                        name={[message.sender?.firstName, message.sender?.lastName].filter(Boolean).join(' ') || title}
                        size={24}
                      />
                    ) : null}
                    <View style={styles.bubbleBody}>
                      {message.body ? (
                        <Text style={[typography.small, { color: mine ? colors.white : colors.text }]}>
                          {message.body}
                        </Text>
                      ) : null}
                      {translations[message.id] ? (
                        <View style={styles.translationBlock}>
                          <Text
                            style={[
                              typography.caption,
                              { color: mine ? colors.white : colors.textMuted, textTransform: 'uppercase' },
                            ]}
                          >
                            {t('messaging.translation')}
                          </Text>
                          <Text style={[typography.small, { color: mine ? colors.white : colors.textSecondary }]}>
                            {translations[message.id]}
                          </Text>
                        </View>
                      ) : null}
                      {message.attachments?.length ? (
                        <View style={styles.attachments}>
                          {message.attachments.map((attachment, index) =>
                            attachment.url && !attachment.mimeType?.startsWith('video/') ? (
                              <Image
                                key={`${attachment.storageKey}-${index}`}
                                source={{ uri: attachment.url }}
                                style={styles.thumbnail}
                                contentFit="cover"
                                cachePolicy="memory-disk"
                              />
                            ) : (
                              <View
                                key={`${attachment.storageKey}-${index}`}
                                style={[styles.fileChip, { backgroundColor: mine ? colors.primaryDark : colors.surfaceAlt }]}
                              >
                                {isVideo ? (
                                  <Video size={14} color={mine ? colors.white : colors.textMuted} />
                                ) : (
                                  <Paperclip size={14} color={mine ? colors.white : colors.textMuted} />
                                )}
                                <Text
                                  style={[typography.caption, { color: mine ? colors.white : colors.textSecondary }]}
                                  numberOfLines={1}
                                >
                                  {attachment.mimeType?.startsWith('video/')
                                    ? t('messaging.video')
                                    : t('messaging.photo')}
                                </Text>
                              </View>
                            ),
                          )}
                        </View>
                      ) : null}
                      <View style={styles.metaRow}>
                        <Text style={[typography.caption, { color: mine ? colors.white : colors.textMuted }]}>
                          {date(message.createdAt, { hour: 'numeric', minute: '2-digit' })}
                        </Text>
                        {mine ? (
                          isRead ? (
                            <CheckCheck size={14} color={colors.successSoft} />
                          ) : (
                            <Check size={14} color={colors.white} />
                          )
                        ) : null}
                      </View>
                    </View>
                  </Pressable>
                  {message.body ? (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={
                        translations[message.id] ? t('messaging.hideTranslation') : t('messaging.translate')
                      }
                      disabled={translating === message.id}
                      onPress={() => void toggleTranslation(message)}
                      style={[styles.translateButton, { alignSelf: mine ? 'flex-end' : 'flex-start' }]}
                    >
                      <Languages size={13} color={colors.textMuted} />
                      <Text style={[typography.caption, { color: colors.textMuted }]}>
                        {translating === message.id
                          ? t('messaging.translating')
                          : translations[message.id]
                            ? t('messaging.hideTranslation')
                            : t('messaging.translate')}
                      </Text>
                    </Pressable>
                  ) : null}
                  </>
                  ) : null}
                </View>
              );
            })
          ) : searchQuery ? (
            <EmptyState title={t('messaging.noMessageMatches')} message={t('messaging.noMatchesBody')} />
          ) : (
            <EmptyState title={t('messaging.noMessages')} message={t('messaging.sayHello')} />
          )}

          {pending.length ? (
            <View style={styles.pendingList}>
              {pending.map((item) => (
                <Pressable
                  key={item.id}
                  accessibilityRole="button"
                  accessibilityLabel={item.retrying ? t('messaging.retrying') : item.status === 'failed' ? t('messaging.retryAccessibility') : t('messaging.sendingAccessibility')}
                  accessibilityState={{ disabled: item.status !== 'failed' || item.retrying, busy: item.status === 'pending' || item.retrying }}
                  disabled={item.status !== 'failed' || item.retrying}
                  onPress={() => void retry(item)}
                  style={({ pressed }) => [
                    styles.bubble,
                    styles.pendingBubble,
                    {
                      alignSelf: 'flex-end',
                      borderColor: item.status === 'failed' ? colors.danger : colors.border,
                      backgroundColor: colors.surfaceAlt,
                      opacity: pressed && item.status === 'failed' ? 0.8 : 1,
                    },
                  ]}
                >
                  <View style={styles.bubbleBody}>
                    {item.body ? <Text style={[typography.small, { color: colors.text }]}>{item.body}</Text> : null}
                    {item.attachments.length ? (
                      <Text style={[typography.caption, { color: colors.textMuted }]}>
                        {item.attachments.length} {t('messaging.attachmentPreview')}
                      </Text>
                    ) : null}
                    <Text
                      style={[
                        typography.caption,
                        { color: item.status === 'failed' ? colors.danger : colors.textMuted },
                      ]}
                    >
                      {item.retrying
                        ? t('messaging.retrying')
                        : item.status === 'failed'
                          ? t('messaging.failedRetry')
                          : t('messaging.sending')}
                    </Text>
                  </View>
                </Pressable>
              ))}
            </View>
          ) : null}

          {typing ? (
            <View
              accessibilityLabel={t('messaging.typingAccessibility')}
              style={[
                styles.bubble,
                styles.typingBubble,
                {
                  backgroundColor: colors.surfaceElevated,
                  borderColor: colors.border,
                  borderWidth: borderWidth.thin,
                },
              ]}
            >
              <ActivityIndicator size="small" color={colors.primary} />
              <Text style={[typography.caption, { color: colors.textMuted }]}>{t('messaging.typing')}</Text>
            </View>
          ) : null}
        </ScrollView>

        <View style={[styles.assistRow, { borderTopColor: colors.border, borderTopWidth: borderWidth.thin }]}>
          <Chip
            label={t('messaging.suggestReply')}
            icon={<Sparkles size={13} color={colors.primary} />}
            onPress={() => void runAssist('suggest-reply')}
            disabled={assistBusy}
          />
          <Chip
            label={t('messaging.summarize')}
            onPress={() => void runAssist('summary')}
            disabled={assistBusy}
          />
          <Chip
            label={t('messaging.whatToAsk')}
            onPress={() => void runAssist('clarify')}
            disabled={assistBusy}
          />
          {assistOpen ? (
            <Chip label={t('messaging.hideAssistant')} onPress={() => setAssistOpen(false)} />
          ) : null}
        </View>

        {assistOpen ? (
          <View style={[styles.assistCard, { backgroundColor: colors.surfaceAlt, borderColor: colors.border, borderWidth: borderWidth.thin }]}>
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

        <View
          style={[
            styles.composer,
            { backgroundColor: colors.surface, borderTopColor: colors.border, borderTopWidth: borderWidth.thin },
          ]}
        >
          <IconButton
            icon={<Paperclip size={19} />}
            label={t('messaging.attach')}
            variant="ghost"
            size={hit.min}
            onPress={() => void attach()}
          />
          <TextInput
            accessibilityLabel={t('messaging.messagePlaceholder')}
            placeholder={t('messaging.messagePlaceholder')}
            placeholderTextColor={colors.textMuted}
            style={[
              styles.input,
              { backgroundColor: colors.surfaceAlt, color: colors.text, borderColor: colors.border },
            ]}
            value={draft}
            onChangeText={onDraftChange}
            onSubmitEditing={() => void send()}
            multiline
            maxLength={5000}
          />
          <IconButton
            icon={<Send size={18} />}
            label={t('messaging.send')}
            variant="primary"
            size={hit.min}
            disabled={!draft.trim()}
            onPress={() => void send()}
          />
        </View>
      </KeyboardAvoidingView>

      <BottomSheet visible={Boolean(detailsFor)} title={t('messaging.details')} onClose={() => setDetailsFor(null)}>
        {detailsFor ? (
          <View style={{ gap: spacing.sm }}>
            <Text style={[typography.body, { color: colors.text }]}>{detailsFor.body ?? t('messaging.detailsAttachment')}</Text>
            <Text style={[typography.caption, { color: colors.textMuted }]}>
              {date(detailsFor.createdAt, { dateStyle: 'medium', timeStyle: 'short' })}
            </Text>
            <Text style={[typography.caption, { color: colors.textMuted }]}>
              {detailsFor.senderId === user?.id
                ? readAt > 0 && new Date(detailsFor.createdAt).getTime() <= readAt
                  ? t('messaging.detailsRead')
                  : t('messaging.detailsAwaitingRead')
                : t('messaging.detailsSent')}
            </Text>
          </View>
        ) : null}
      </BottomSheet>

      <BottomSheet visible={optionsOpen} title={t('messaging.options')} onClose={() => setOptionsOpen(false)}>
        <View style={{ gap: spacing.sm }}>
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
  root: { flex: 1, paddingHorizontal: 0, paddingVertical: 0 },
  header: { paddingHorizontal: 12, paddingTop: 8 },
  headerActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 4, paddingBottom: 8 },
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingBottom: 10 },
  searchInput: {
    flex: 1,
    minHeight: 44,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 14,
  },
  messages: { flex: 1 },
  messagesContent: { padding: 16, gap: 10, justifyContent: 'flex-end', flexGrow: 1 },
  group: { gap: 6 },
  separator: { alignItems: 'center', paddingVertical: 4 },
  bubble: {
    maxWidth: '84%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: 16,
  },
  bubbleBody: { gap: 6, flexShrink: 1 },
  translationBlock: { gap: 2, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: 'rgba(255,255,255,0.35)', paddingTop: 4, marginTop: 2 },
  translateButton: { flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 4, paddingVertical: 2 },
  assistRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, paddingHorizontal: 12, paddingTop: 8 },
  assistCard: { marginHorizontal: 12, marginTop: 6, borderRadius: 12, padding: 10, gap: 6 },
  assistList: { gap: 4 },  attachments: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  thumbnail: { width: 96, height: 96, borderRadius: 12 },
  fileChip: { flexDirection: 'row', alignItems: 'center', gap: 4, padding: 6, borderRadius: 999, maxWidth: 180 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 4, justifyContent: 'flex-end' },
  pendingList: { gap: 8, alignItems: 'flex-end' },
  pendingBubble: { borderWidth: 1, gap: 4 },
  typingBubble: { alignSelf: 'flex-start', gap: 8 },
  composer: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12 },
  input: {
    flex: 1,
    minHeight: 44,
    maxHeight: 120,
    borderRadius: 12,
    padding: 12,
    fontSize: 14,
    borderWidth: 1,
  },
  optionRow: { gap: 4 },
});
