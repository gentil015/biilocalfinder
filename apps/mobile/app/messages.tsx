import { useFocusEffect, useRouter, useSegments } from 'expo-router';
import { ArrowLeft, BellOff, MessageCircle, Plus } from '@/src/components/icons';
import { useCallback, useMemo, useState } from 'react';
import { Image, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { Text } from '@/src/components/ui/Typography';
import { AppScreenHeader } from '@/src/components/ui/AppScreenHeader';
import { Avatar, Badge } from '@/src/components/ui/Badges';
import { BottomSheet } from '@/src/components/ui/BottomSheet';
import { Card } from '@/src/components/ui/Card';
import { IconButton } from '@/src/components/ui/IconButton';
import { Screen } from '@/src/components/ui/Screen';
import { SearchBar } from '@/src/components/ui/SearchBar';
import { SegmentedControl } from '@/src/components/ui/SegmentedControl';
import { ListSkeleton } from '@/src/components/ui/Skeleton';
import { EmptyState, ErrorState } from '@/src/components/ui/States';
import { messagingPreferences } from '@/src/features/messaging/local-preferences';
import { useMessagingSocket } from '@/src/features/messaging/useMessagingSocket';
import { queryKeys, useConversations } from '@/src/hooks/queries';
import { useI18n } from '@/src/i18n';
import { toApiError } from '@/src/services/api/errors';
import { useAuthStore } from '@/src/stores/auth.store';
import { useTheme } from '@/src/theme/ThemeProvider';
import type { ConversationItem } from '@/src/types/api';
import { formatBusinessName, formatDisplayName, formatServiceTitle, truncate } from '@/src/utils/format';
import { useQueryClient } from '@tanstack/react-query';

type Filter = 'all' | 'unread' | 'hidden';

export default function MessagesScreen() {
  const router = useRouter();
  const segments = useSegments();
  const queryClient = useQueryClient();
  const { colors, spacing, typography, borderWidth, hit } = useTheme();
  const { t, date } = useI18n();
  const user = useAuthStore((state) => state.user);
  const conversations = useConversations();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [preferences, setPreferences] = useState<{ muted: string[]; hidden: string[] }>({ muted: [], hidden: [] });
  const [presence, setPresence] = useState<Record<string, boolean>>({});
  const [optionsFor, setOptionsFor] = useState<ConversationItem | null>(null);

  const loadPreferences = useCallback(() => {
    void messagingPreferences.snapshot().then(setPreferences);
  }, []);

  useFocusEffect(loadPreferences);

  useMessagingSocket({
    onConversationUpdated: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.conversations });
    },
    onPresenceUpdate: ({ userId, online }) => setPresence((current) => ({ ...current, [userId]: online })),
    onPresenceSnapshot: ({ userIds }) =>
      setPresence(Object.fromEntries(userIds.map((userId) => [userId, true]))),
  });

  const allItems = useMemo(() => conversations.data ?? [], [conversations.data]);
  const items = useMemo(
    () => allItems.filter((conversation) => !preferences.hidden.includes(conversation.id)),
    [allItems, preferences.hidden],
  );
  const hiddenItems = useMemo(
    () => allItems.filter((conversation) => preferences.hidden.includes(conversation.id)),
    [allItems, preferences.hidden],
  );
  const unread = items.reduce((total, item) => total + (item.unreadCount ?? 0), 0);
  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return allItems.filter((conversation) => {
      const hidden = preferences.hidden.includes(conversation.id);
      if (filter === 'hidden' ? !hidden : hidden) return false;
      if (filter === 'unread' && !(conversation.unreadCount ?? 0)) return false;
      if (!needle) return true;
      const other = conversation.participants?.find((participant) => participant.id !== user?.id);
      const name = conversation.provider?.businessName ??
        [other?.firstName, other?.lastName].filter(Boolean).join(' ');
      return [name, conversation.lastMessage?.body, conversation.serviceRequest?.title]
        .filter(Boolean)
        .some((value) => value!.toLowerCase().includes(needle));
    });
  }, [allItems, filter, preferences.hidden, query, user?.id]);

  const isProvider = user?.role === 'PROVIDER';
  const eyebrow = isProvider
    ? t('messaging.providerWorkspace')
    : user?.role === 'CLIENT'
      ? t('messaging.customerWorkspace')
      : undefined;

  const toggleMute = async () => {
    if (!optionsFor) return;
    await messagingPreferences.toggleMuted(optionsFor.id);
    loadPreferences();
    setOptionsFor(null);
  };

  const hideConversation = async () => {
    if (!optionsFor) return;
    await messagingPreferences.hide(optionsFor.id);
    loadPreferences();
    setOptionsFor(null);
    void queryClient.invalidateQueries({ queryKey: queryKeys.conversations });
  };

  const unhideConversation = async () => {
    if (!optionsFor) return;
    await messagingPreferences.unhide(optionsFor.id);
    loadPreferences();
    setOptionsFor(null);
  };

  const openOptionsTarget = () => {
    if (!optionsFor) return;
    if (optionsFor.serviceRequest?.id) {
      router.push(
        isProvider
          ? `/provider/request/${optionsFor.serviceRequest.id}`
          : `/request/${optionsFor.serviceRequest.id}`,
      );
    } else if (optionsFor.provider?.id) {
      router.push(`/provider/${optionsFor.provider.id}`);
    }
    setOptionsFor(null);
  };

  const conversationError = conversations.error ? toApiError(conversations.error) : null;
  const conversationErrorMessage = conversationError
    ? [conversationError.message, __DEV__ && conversationError.status ? `(HTTP ${conversationError.status})` : '']
        .filter(Boolean)
        .join(' ')
    : t('messaging.loadError');

  return (
    <Screen
      contentStyle={{ gap: spacing.lg }}
      refreshControl={
        <RefreshControl refreshing={conversations.isRefetching && !conversations.isPending} onRefresh={() => void conversations.refetch()} />
      }
    >
      <AppScreenHeader
        title={t('messaging.title')}
        eyebrow={eyebrow}
        subtitle={unread ? t('messaging.unread', { count: unread }) : t('messaging.yourConversations')}
        back={!segments.includes('(tabs)')}
        action={
          !isProvider ? (
            <IconButton
              icon={<Plus size={20} />}
              label={t('messaging.new')}
              variant="primary"
              size={hit.min}
              onPress={() => router.push('/messages/new')}
            />
          ) : undefined
        }
      />
      <SearchBar value={query} onChangeText={setQuery} placeholder={t('messaging.search')} />
      <SegmentedControl<Filter>
        value={filter}
        onChange={setFilter}
        options={[
          { label: t('messaging.all'), value: 'all', count: items.length },
          { label: t('messaging.unreadFilter'), value: 'unread', count: unread },
          { label: t('messaging.hiddenFilter'), value: 'hidden', count: hiddenItems.length },
        ]}
      />

      {conversations.isError ? (
        <ErrorState
          title={t('messaging.loadError')}
          message={conversationErrorMessage}
          onRetry={() => void conversations.refetch()}
        />
      ) : conversations.isPending ? (
        <ListSkeleton rows={4} />
      ) : visible.length ? (
        <View style={{ gap: spacing.sm }}>
          {visible.map((conversation) => {
            const other = conversation.participants?.find((participant) => participant.id !== user?.id);
            const name = conversation.provider?.businessName
              ? formatBusinessName(conversation.provider.businessName)
              : formatDisplayName([other?.firstName, other?.lastName].filter(Boolean).join(' ') || t('messaging.conversation'));
            const last = conversation.lastMessage;
            const preview = last?.body
              ? truncate(last.body, 80)
              : last?.kind === t("ui.price-offer-2")
                ? t('pricing.servicePriceOffer')
                : last?.kind === t("ui.price-agreement-2")
                  ? t('pricing.priceAgreed')
                  : last?.kind === t("ui.booking-confirmed-3")
                    ? t('pricing.bookingConfirmed')
                    : last?.attachments?.length
                      ? t('messaging.attachmentPreview')
                      : t('messaging.noMessagesPreview');
            const muted = preferences.muted.includes(conversation.id);
            const online = other?.id ? presence[other.id] : false;
            return (
              <Card
                key={conversation.id}
                variant="elevated"
                onPress={() => router.push({ pathname: '/messages/[id]', params: { id: conversation.id } })}
                onLongPress={() => setOptionsFor(conversation)}
                style={[styles.row, { borderWidth: borderWidth.thin, opacity: muted ? 0.72 : 1 }]}
              >
                <View>
                  <Avatar uri={conversation.provider?.avatarUrl ?? other?.avatarUrl} name={name} size={48} />
                  {online ? (
                    <View style={[styles.onlineDot, { borderColor: colors.surface, backgroundColor: colors.success }]} />
                  ) : null}
                </View>
                <View style={styles.detail}>
                  <View style={styles.line}>
                    <Text style={[typography.bodyStrong, { color: colors.text, flex: 1 }]} numberOfLines={1}>
                      {name}
                    </Text>
                    <Text style={[typography.caption, { color: colors.textMuted }]}>
                      {date(conversation.updatedAt, { month: 'short', day: 'numeric' })}
                    </Text>
                  </View>
                  <Text style={[typography.small, { color: colors.textMuted }]} numberOfLines={1}>
                    {preview}
                  </Text>
                  <View style={styles.meta}>
                    {conversation.serviceRequest?.title ? (
                      <Text style={[typography.caption, { color: colors.primaryDark }]} numberOfLines={1}>
                        {formatServiceTitle(conversation.serviceRequest.title)}
                      </Text>
                    ) : null}
                    {muted ? <BellOff size={14} color={colors.textMuted} /> : null}
                    {conversation.unreadCount ? (
                      <Badge label={t('messaging.newBadge', { count: conversation.unreadCount })} tone="accent" />
                    ) : null}
                  </View>
                </View>
              </Card>
            );
          })}
        </View>
      ) : (
        <EmptyState
          icon={<MessageCircle size={28} color={colors.primary} />}
          title={
            filter === 'hidden'
              ? t('messaging.hiddenEmpty')
              : query || filter === 'unread'
                ? t('messaging.noMatches')
                : t('messaging.noConversations')
          }
          message={
            filter === 'hidden'
              ? t('messaging.hiddenEmptyBody')
              : query || filter === 'unread'
                ? t('messaging.noMatchesBody')
                : isProvider
                  ? t('messaging.providerEmpty')
                  : t('messaging.clientEmpty')
          }
          actionLabel={
            filter === 'hidden'
              ? undefined
              : (query || filter === 'unread') && items.length
                ? t('messaging.showAll')
                : isProvider
                  ? t('messaging.providerWorkspaceAction')
                  : t('messaging.browseProviders')
          }
          onAction={() =>
            (query || filter === 'unread') && items.length
              ? (setQuery(''), setFilter('all'))
              : router.push(isProvider ? '/provider' : '/explore')
          }
        />
      )}

      <BottomSheet
        visible={Boolean(optionsFor)}
        title={t('messaging.options')}
        onClose={() => setOptionsFor(null)}
      >
        <View style={{ gap: spacing.sm }}>
          {optionsFor && preferences.hidden.includes(optionsFor.id) ? (
            <Card variant="flat" onPress={() => void unhideConversation()} style={styles.optionRow}>
              <Text style={[typography.body, { color: colors.text }]}>{t('messaging.unhide')}</Text>
            </Card>
          ) : null}
          {optionsFor?.serviceRequest?.id || optionsFor?.provider?.id ? (
            <Card variant="flat" onPress={openOptionsTarget} style={styles.optionRow}>
              <Text style={[typography.body, { color: colors.text }]}>
                {optionsFor.serviceRequest?.id ? t('messaging.viewRequest') : t('messaging.viewProfile')}
              </Text>
            </Card>
          ) : null}
          <Card variant="flat" onPress={() => void toggleMute()} style={styles.optionRow}>
            <Text style={[typography.body, { color: colors.text }]}>
              {preferences.muted.includes(optionsFor?.id ?? '')
                ? t('messaging.unmute')
                : t('messaging.mute')}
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
  row: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  detail: { flex: 1, gap: 4 },
  line: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  optionRow: { gap: 4 },
  onlineDot: { position: 'absolute', right: 0, bottom: 0, width: 12, height: 12, borderRadius: 6, borderWidth: 2 },
});
