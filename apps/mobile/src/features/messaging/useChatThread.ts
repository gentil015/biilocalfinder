import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import {
  isTemporary,
  mergeMessages,
  newClientMessageId,
  type OutboxItem,
} from '@/src/features/messaging/chat';
import { useMessagingSocket } from '@/src/features/messaging/useMessagingSocket';
import { filesApi } from '@/src/services/api/endpoints/files';
import { messagingApi } from '@/src/services/api/endpoints/messaging';
import { toApiError } from '@/src/services/api/errors';
import { CHECK_EVERY_MS, LiveCheck } from '@/src/features/messaging/live-check';
import { connectSocket, getSocket } from '@/src/services/socket';
import { cacheStore } from '@/src/services/storage/token-store';
import type { ChatMessage } from '@/src/types/api';

const PAGE = 50;

/**
 * Everything a chat needs to be dependable, the same way as on the website:
 * - live events when the connection is up;
 * - a small "what changed?" request every few seconds, so messages, edits and
 *   read ticks still arrive when live events do not;
 * - an outbox that keeps trying, using one id per message so the other person
 *   never receives it twice.
 */
export function useChatThread({
  id,
  userId,
  onPricing,
}: {
  id: string | undefined;
  userId: string | undefined;
  onPricing: () => void;
}) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [outbox, setOutbox] = useState<OutboxItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [offline, setOffline] = useState(false);
  const [hasOlder, setHasOlder] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [partnerReadAt, setPartnerReadAt] = useState<string | null>(null);
  const [typing, setTyping] = useState(false);
  const [onlineIds, setOnlineIds] = useState<string[]>([]);

  const alive = useRef(true);
  const messagesRef = useRef<ChatMessage[]>([]);
  const outboxRef = useRef<OutboxItem[]>([]);
  const cursor = useRef<string | undefined>(undefined);
  const checking = useRef(false);
  const checkAgain = useRef(false);
  const unreached = useRef(false);
  const live = useRef(new LiveCheck());
  const sending = useRef(false);
  const lastReadId = useRef<string | null>(null);
  const lastTypingSent = useRef(0);
  const typingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pricingRef = useRef(onPricing);
  pricingRef.current = onPricing;
  const outboxKey = `messaging.outbox.${userId}.${id}`;

  const applyMessages = useCallback((next: ChatMessage[]) => {
    messagesRef.current = next;
    if (alive.current) setMessages(next);
  }, []);

  const applyOutbox = useCallback(
    (change: (items: OutboxItem[]) => OutboxItem[]) => {
      outboxRef.current = change(outboxRef.current);
      if (alive.current) setOutbox(outboxRef.current);
      // Unsent words and places survive closing the app. A picked photo lives in
      // temporary storage the phone may empty, so it is only kept while open.
      const kept = outboxRef.current
        .filter((item) => !item.files?.length)
        .map((item) => ({ ...item, status: item.status === 'failed' ? 'failed' : 'waiting' }));
      void (kept.length ? cacheStore.set(outboxKey, kept) : cacheStore.remove(outboxKey));
    },
    [outboxKey],
  );

  const markRead = useCallback(() => {
    if (!id || AppState.currentState === 'background') return;
    const newest = [...messagesRef.current].reverse().find((message) => message.senderId !== userId);
    if (!newest || newest.id === lastReadId.current) return;
    const previous = lastReadId.current;
    lastReadId.current = newest.id;
    messagingApi.markRead(id).catch(() => {
      lastReadId.current = previous;
    });
  }, [id, userId]);

  const receive = useCallback(
    (incoming: ChatMessage[], replace = false) => {
      const known = new Map(messagesRef.current.map((message) => [message.id, message.updatedAt ?? '']));
      applyMessages(replace ? incoming : mergeMessages(messagesRef.current, incoming));
      const confirmed = new Set(incoming.map((message) => message.clientMessageId).filter(Boolean));
      if (outboxRef.current.some((item) => confirmed.has(item.clientMessageId))) {
        applyOutbox((items) => items.filter((item) => !confirmed.has(item.clientMessageId)));
      }
      markRead();
      // A new card, or one whose price or booking moved on.
      return incoming.some((message) => message.kind && message.kind !== 'TEXT' && (message.updatedAt ?? '') > (known.get(message.id) ?? ''));
    },
    [applyMessages, applyOutbox, markRead],
  );

  const flush = useCallback(async () => {
    if (!id || sending.current) return;
    sending.current = true;
    try {
      for (;;) {
        // In order: a later message must not overtake an earlier one.
        const item = outboxRef.current.find((entry) => entry.status !== 'failed');
        if (!item) break;
        const patch = (change: Partial<OutboxItem>) =>
          applyOutbox((items) =>
            items.map((entry) => (entry.clientMessageId === item.clientMessageId ? { ...entry, ...change } : entry)),
          );
        patch({ status: 'sending', error: undefined });
        const attachments = [...(item.attachments ?? [])];
        try {
          for (const file of (item.files ?? []).slice(attachments.length)) {
            const uploaded = await filesApi.uploadMessageAttachment(id, file);
            attachments.push({
              storageKey: uploaded.storageKey,
              ...(file.durationMs ? { durationMs: Math.round(file.durationMs) } : {}),
            });
          }
          const message = await messagingApi.sendMessage(id, item.body, attachments, {
            clientMessageId: item.clientMessageId,
            replyToId: item.replyTo?.id,
            location: item.location,
          });
          applyOutbox((items) => items.filter((entry) => entry.clientMessageId !== item.clientMessageId));
          applyMessages(mergeMessages(messagesRef.current, [message]));
        } catch (reason) {
          // No connection: keep trying for as long as it takes. A server that
          // keeps answering with an error gets a few tries, then we say so.
          const apiError = toApiError(reason);
          const attempts = (item.attempts ?? 0) + (apiError.status > 0 ? 1 : 0);
          if (isTemporary(apiError) && attempts < 5) {
            patch({ status: 'waiting', attachments, attempts });
            break;
          }
          patch({ status: 'failed', attachments, error: apiError.message });
        }
      }
    } finally {
      sending.current = false;
    }
  }, [applyMessages, applyOutbox, id]);

  /** `full` also refreshes offers, whose status can change without a new message. */
  const check = useCallback(
    async (full = false) => {
      if (!id) return;
      if (checking.current) {
        checkAgain.current = true;
        return;
      }
      checking.current = true;
      live.current.started();
      let pricing = false;
      try {
        const since = full ? undefined : cursor.current;
        const result = await messagingApi.updates(id, since);
        if (!alive.current) return;
        const first = cursor.current === undefined;
        cursor.current = result.cursor;
        const jumped = since !== undefined && result.reset;
        if (first || jumped) setHasOlder(result.messages.length >= PAGE);
        if (full && !first) {
          // Offer cards carry their status inside, so take the fresh copy as is.
          const fresh = new Map(result.messages.map((message) => [message.id, message]));
          applyMessages(messagesRef.current.map((message) => fresh.get(message.id) ?? message));
        }
        const known = new Set(messagesRef.current.map((message) => message.id));
        pricing = receive(result.messages, jumped) && !first;
        if (!first && !jumped) {
          const found = result.messages.filter((message) => message.senderId !== userId && !known.has(message.id));
          live.current.finished(found.map((message) => message.id), Boolean(getSocket()?.connected));
        }
        if (result.partnerLastReadAt) setPartnerReadAt(result.partnerLastReadAt);
        setError(null);
        setOffline(false);
        unreached.current = false;
        // The server drops a live connection whose sign-in expired. By now the
        // sign-in has been renewed, so connecting again works.
        if (!getSocket()?.connected) void connectSocket().catch(() => undefined);
        void flush();
      } catch (reason) {
        if (!alive.current) return;
        unreached.current = true;
        if (cursor.current === undefined) setError(reason);
        else if (isTemporary(toApiError(reason))) setOffline(true);
      } finally {
        checking.current = false;
        if (alive.current) setLoading(false);
      }
      if (!alive.current) return;
      if (pricing) {
        pricingRef.current();
        void check(true);
      } else if (checkAgain.current) {
        checkAgain.current = false;
        void check();
      }
    },
    [applyMessages, flush, id, receive, userId],
  );

  const showTyping = useCallback((isTyping: boolean) => {
    if (typingTimer.current) clearTimeout(typingTimer.current);
    setTyping(isTyping);
    // The "stopped" event can get lost with the connection.
    if (isTyping) typingTimer.current = setTimeout(() => setTyping(false), 5_000);
  }, []);

  const onLive = (message: ChatMessage) => {
    if (message?.conversationId !== id) return;
    live.current.heard(message.id);
    if (message.senderId !== userId) showTyping(false);
    if (receive([message])) {
      pricingRef.current();
      void check(true);
    }
  };

  useMessagingSocket({
    onMessageNew: onLive,
    onMessageUpdated: onLive,
    onMessageRead: ({ conversationId, userId: reader, readAt }) => {
      if (conversationId === id && reader !== userId) setPartnerReadAt(readAt);
    },
    onTyping: ({ conversationId, userId: who, isTyping }) => {
      if (who !== userId && (!conversationId || conversationId === id)) showTyping(isTyping);
    },
    onPresenceUpdate: ({ userId: who, online }) =>
      setOnlineIds((current) => (online ? [...new Set([...current, who])] : current.filter((entry) => entry !== who))),
    onPresenceSnapshot: ({ userIds }) => setOnlineIds(userIds),
  });

  useEffect(() => {
    if (!id || !userId) return;
    alive.current = true;
    live.current = new LiveCheck();
    let joined: ReturnType<typeof getSocket> = null;
    // We close it ourselves only when somebody logs out.
    const dropped = (reason: string) => {
      if (reason !== 'io client disconnect' && AppState.currentState !== 'background') void check();
    };
    const join = () => {
      live.current.connected();
      joined?.emit('conversation:join', id);
      void check();
    };
    void cacheStore.get<OutboxItem[]>(outboxKey).then((stored) => {
      if (!alive.current) return;
      if (Array.isArray(stored) && stored.length) {
        applyOutbox((items) => [...stored.filter((old) => !items.some((item) => item.clientMessageId === old.clientMessageId)), ...items]);
      }
      void check();
    });
    void connectSocket()
      .then((socket) => {
        if (!socket || !alive.current) return;
        joined = socket;
        socket.on('connect', join);
        socket.on('disconnect', dropped);
        if (socket.connected) socket.emit('conversation:join', id);
      })
      .catch(() => undefined);

    const timer = setInterval(() => {
      if (AppState.currentState === 'background') return;
      const busy = unreached.current || outboxRef.current.some((item) => item.status !== 'failed');
      if (live.current.due(Boolean(getSocket()?.connected), busy)) void check();
    }, CHECK_EVERY_MS);
    const appState = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      markRead();
      void check();
    });
    return () => {
      alive.current = false;
      clearInterval(timer);
      appState.remove();
      if (typingTimer.current) clearTimeout(typingTimer.current);
      joined?.off('connect', join);
      joined?.off('disconnect', dropped);
      getSocket()?.emit('conversation:leave', id);
    };
  }, [applyOutbox, check, id, markRead, outboxKey, userId]);

  const send = useCallback(
    (message: Pick<OutboxItem, 'body' | 'location' | 'replyTo' | 'files'>) => {
      applyOutbox((items) => [
        ...items,
        {
          ...message,
          clientMessageId: newClientMessageId(),
          createdAt: new Date().toISOString(),
          status: 'sending',
        },
      ]);
      void flush();
    },
    [applyOutbox, flush],
  );

  const retry = useCallback(
    (clientMessageId: string) => {
      applyOutbox((items) =>
        items.map((item) =>
          item.clientMessageId === clientMessageId ? { ...item, status: 'waiting', attempts: 0 } : item,
        ),
      );
      void flush();
    },
    [applyOutbox, flush],
  );

  const discard = useCallback(
    (clientMessageId: string) =>
      applyOutbox((items) => items.filter((item) => item.clientMessageId !== clientMessageId)),
    [applyOutbox],
  );

  const loadOlder = useCallback(async () => {
    const oldest = messagesRef.current[0];
    if (!oldest || !id) return;
    setLoadingOlder(true);
    try {
      const older = await messagingApi.messages(id, { limit: PAGE, before: oldest.createdAt });
      applyMessages(mergeMessages(messagesRef.current, older));
      setHasOlder(older.length >= PAGE);
    } catch {
      setOffline(true);
    } finally {
      setLoadingOlder(false);
    }
  }, [applyMessages, id]);

  const setTypingState = useCallback(
    (isTyping: boolean) => {
      const now = Date.now();
      if (isTyping && now - lastTypingSent.current < 2_000) return;
      if (!isTyping && lastTypingSent.current === 0) return;
      lastTypingSent.current = isTyping ? now : 0;
      const socket = getSocket();
      if (socket?.connected) socket.emit('typing', { conversationId: id, isTyping });
    },
    [id],
  );

  return {
    messages, outbox, loading, error, offline, hasOlder, loadingOlder, partnerReadAt, typing, onlineIds,
    send, retry, discard, loadOlder, setTypingState, refresh: check, receive,
  };
}
