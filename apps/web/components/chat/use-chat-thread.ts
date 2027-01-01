'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError, messagingApi } from '@/lib/api';
import {
  isTemporary,
  loadOutbox,
  mergeMessages,
  newClientMessageId,
  saveOutbox,
  type OutboxItem,
} from '@/lib/chat';
import { CHECK_EVERY_MS, LiveCheck } from '@/lib/live-check';
import { getSocket, reviveSocket } from '@/lib/socket';

const PAGE = 50;

/**
 * Everything a chat needs to be dependable:
 * - live events when the connection is up;
 * - a small "what changed?" request every few seconds, so messages, edits and
 *   read ticks still arrive when live events do not;
 * - an outbox that keeps trying, using one id per message so the other person
 *   never receives it twice.
 */
export function useChatThread({
  id,
  userId,
  enabled,
  onPricing,
}: {
  id: string;
  userId?: string;
  enabled: boolean;
  onPricing: () => void;
}) {
  const [messages, setMessages] = useState<any[]>([]);
  const [outbox, setOutbox] = useState<OutboxItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [offline, setOffline] = useState(false);
  const [hasOlder, setHasOlder] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [partnerReadAt, setPartnerReadAt] = useState<string | null>(null);
  const [typing, setTyping] = useState(false);
  const [onlineIds, setOnlineIds] = useState<Set<string>>(new Set());

  const messagesRef = useRef<any[]>([]);
  const outboxRef = useRef<OutboxItem[]>([]);
  const cursor = useRef<string | undefined>(undefined);
  const checking = useRef(false);
  const checkAgain = useRef(false);
  const unreached = useRef(false);
  const live = useRef(new LiveCheck());
  const sending = useRef(false);
  const lastReadId = useRef<string | null>(null);
  const lastTypingSent = useRef(0);
  const pricingRef = useRef(onPricing);
  pricingRef.current = onPricing;

  const applyMessages = useCallback((next: any[]) => {
    messagesRef.current = next;
    setMessages(next);
  }, []);

  const applyOutbox = useCallback(
    (change: (items: OutboxItem[]) => OutboxItem[]) => {
      outboxRef.current = change(outboxRef.current);
      setOutbox(outboxRef.current);
      if (userId) saveOutbox(userId, id, outboxRef.current);
    },
    [id, userId],
  );

  const markRead = useCallback(() => {
    if (document.visibilityState !== 'visible') return;
    const newest = [...messagesRef.current].reverse().find((message) => message.senderId !== userId);
    if (!newest || newest.id === lastReadId.current) return;
    const previous = lastReadId.current;
    lastReadId.current = newest.id;
    messagingApi.markRead(id).catch(() => {
      lastReadId.current = previous;
    });
  }, [id, userId]);

  const receive = useCallback(
    (incoming: any[], replace = false) => {
      const known = new Map(messagesRef.current.map((message) => [message.id, message.updatedAt ?? '']));
      applyMessages(replace ? incoming : mergeMessages(messagesRef.current, incoming));
      const confirmed = new Set(incoming.map((message) => message.clientMessageId).filter(Boolean));
      if (outboxRef.current.some((item) => confirmed.has(item.clientMessageId))) {
        applyOutbox((items) => items.filter((item) => !confirmed.has(item.clientMessageId)));
      }
      markRead();
      // A new card, or one whose price or booking moved on.
      return incoming.some((message) => message.kind !== 'TEXT' && (message.updatedAt ?? '') > (known.get(message.id) ?? ''));
    },
    [applyMessages, applyOutbox, markRead],
  );

  const flush = useCallback(async () => {
    if (sending.current) return;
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
        try {
          const attachments = [...(item.attachments ?? [])];
          for (const { file, durationMs } of (item.files ?? []).slice(attachments.length)) {
            const uploaded = await messagingApi.uploadAttachment(id, file);
            attachments.push({
              storageKey: uploaded.storageKey,
              ...(file.type === 'application/pdf' ? { fileName: file.name.slice(-150) } : {}),
              ...(durationMs ? { durationMs: Math.round(durationMs) } : {}),
            });
            item.attachments = attachments;
          }
          const message = await messagingApi.send(id, {
            clientMessageId: item.clientMessageId,
            body: item.body,
            location: item.location,
            replyToId: item.replyTo?.id,
            ...(attachments.length ? { attachments } : {}),
          });
          applyOutbox((items) => items.filter((entry) => entry.clientMessageId !== item.clientMessageId));
          applyMessages(mergeMessages(messagesRef.current, [message]));
          item.files?.forEach(({ url }) => URL.revokeObjectURL(url));
        } catch (error) {
          // No connection: keep trying for as long as it takes. A server that
          // keeps answering with an error gets a few tries, then we say so.
          const answered = error instanceof ApiError && error.status > 0;
          const attempts = (item.attempts ?? 0) + (answered ? 1 : 0);
          if (isTemporary(error) && attempts < 5) {
            patch({ status: 'waiting', attachments: item.attachments, attempts });
            break;
          }
          patch({
            status: 'failed',
            attachments: item.attachments,
            error: error instanceof ApiError ? error.message : undefined,
          });
        }
      }
    } finally {
      sending.current = false;
    }
  }, [applyMessages, applyOutbox, id]);

  /** `full` also refreshes offers, whose status can change without a new message. */
  const check = useCallback(
    async (full = false) => {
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
          const found = result.messages.filter((message: any) => message.senderId !== userId && !known.has(message.id));
          live.current.finished(found.map((message: any) => message.id), Boolean(getSocket()?.connected));
        }
        if (result.partnerLastReadAt) setPartnerReadAt(result.partnerLastReadAt);
        setFailed(false);
        setOffline(false);
        unreached.current = false;
        reviveSocket();
        void flush();
      } catch (error) {
        unreached.current = true;
        if (cursor.current === undefined) setFailed(true);
        else if (isTemporary(error)) setOffline(true);
      } finally {
        checking.current = false;
        setLoading(false);
      }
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

  useEffect(() => {
    if (!enabled || !userId) return;
    cursor.current = undefined;
    live.current = new LiveCheck();
    lastReadId.current = null;
    applyMessages([]);
    setLoading(true);
    outboxRef.current = loadOutbox(userId, id);
    setOutbox(outboxRef.current);
    void check();

    const timer = setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      const busy = unreached.current || outboxRef.current.some((item) => item.status !== 'failed');
      if (live.current.due(Boolean(getSocket()?.connected), busy)) void check();
    }, CHECK_EVERY_MS);
    const wake = () => {
      if (document.visibilityState !== 'visible') return;
      markRead();
      void check();
    };
    const lost = () => setOffline(true);
    // We close it ourselves only when somebody logs out.
    const dropped = (reason: string) => reason !== 'io client disconnect' && wake();
    document.addEventListener('visibilitychange', wake);
    window.addEventListener('online', wake);
    window.addEventListener('offline', lost);

    const socket = getSocket();
    let typingTimer: ReturnType<typeof setTimeout> | undefined;
    const join = () => {
      live.current.connected();
      socket?.emit('conversation:join', id);
      void check();
    };
    const onMessage = (message: any) => {
      if (message?.conversationId !== id) return;
      live.current.heard(message.id);
      if (message.senderId !== userId) setTyping(false);
      if (receive([message])) {
        pricingRef.current();
        void check(true);
      }
    };
    const onRead = (payload: any) => {
      if (payload?.conversationId === id && payload.userId !== userId) setPartnerReadAt(payload.readAt);
    };
    const onTyping = (payload: any) => {
      if (payload?.userId === userId || (payload?.conversationId && payload.conversationId !== id)) return;
      setTyping(Boolean(payload?.isTyping));
      clearTimeout(typingTimer);
      // The "stopped" event can get lost with the connection.
      if (payload?.isTyping) typingTimer = setTimeout(() => setTyping(false), 5_000);
    };
    const onPresence = ({ userId: who, online }: any) =>
      setOnlineIds((current) => {
        const next = new Set(current);
        if (online) next.add(who);
        else next.delete(who);
        return next;
      });
    const onSnapshot = ({ userIds }: any) => setOnlineIds(new Set(userIds));
    socket?.on('connect', join);
    socket?.on('disconnect', dropped);
    socket?.on('message:new', onMessage);
    socket?.on('message:updated', onMessage);
    socket?.on('message:read', onRead);
    socket?.on('typing', onTyping);
    socket?.on('presence:update', onPresence);
    socket?.on('presence:snapshot', onSnapshot);
    if (socket?.connected) socket.emit('conversation:join', id);

    return () => {
      clearInterval(timer);
      clearTimeout(typingTimer);
      document.removeEventListener('visibilitychange', wake);
      window.removeEventListener('online', wake);
      window.removeEventListener('offline', lost);
      socket?.emit('conversation:leave', id);
      socket?.off('connect', join);
      socket?.off('disconnect', dropped);
      socket?.off('message:new', onMessage);
      socket?.off('message:updated', onMessage);
      socket?.off('message:read', onRead);
      socket?.off('typing', onTyping);
      socket?.off('presence:update', onPresence);
      socket?.off('presence:snapshot', onSnapshot);
    };
  }, [applyMessages, check, enabled, id, markRead, receive, userId]);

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
        items.map((item) => (item.clientMessageId === clientMessageId ? { ...item, status: 'waiting', attempts: 0 } : item)),
      );
      void flush();
    },
    [applyOutbox, flush],
  );

  const discard = useCallback(
    (clientMessageId: string) => applyOutbox((items) => items.filter((item) => item.clientMessageId !== clientMessageId)),
    [applyOutbox],
  );

  const loadOlder = useCallback(async () => {
    const oldest = messagesRef.current[0];
    if (!oldest) return;
    setLoadingOlder(true);
    try {
      const older = await messagingApi.olderMessages(id, oldest.createdAt);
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
    messages,
    outbox,
    loading,
    failed,
    offline,
    hasOlder,
    loadingOlder,
    partnerReadAt,
    typing,
    onlineIds,
    send,
    retry,
    discard,
    loadOlder,
    setTypingState,
    refresh: check,
    receive,
  };
}
