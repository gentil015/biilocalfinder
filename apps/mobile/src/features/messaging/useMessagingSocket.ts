import { useEffect, useRef } from 'react';
import type { Socket } from 'socket.io-client';
import { connectSocket } from '@/src/services/socket';

interface MessagingEventHandlers {
  onConversationUpdated?: (payload: { conversationId: string; serviceRequestId?: string | null; lastMessage?: unknown }) => void;
  onPresenceUpdate?: (payload: { userId: string; online: boolean }) => void;
  onPresenceSnapshot?: (payload: { userIds: string[] }) => void;
  onMessageNew?: (payload: any) => void;
  onMessageUpdated?: (payload: any) => void;
  onTyping?: (payload: { conversationId?: string; userId: string; isTyping: boolean }) => void;
  onMessageRead?: (payload: { conversationId: string; userId: string; readAt: string }) => void;
}

export function useMessagingSocket(handlers: MessagingEventHandlers) {
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;

  useEffect(() => {
    let cancelled = false;
    let attached = false;
    let dispose: (() => void) | undefined;

    const attach = (active: Socket) => {
      if (attached || cancelled) return;
      attached = true;
      const conversationUpdated = (payload: any) => handlersRef.current.onConversationUpdated?.(payload);
      const presenceUpdate = (payload: any) => handlersRef.current.onPresenceUpdate?.(payload);
      const presenceSnapshot = (payload: any) => handlersRef.current.onPresenceSnapshot?.(payload);
      const messageNew = (payload: any) => handlersRef.current.onMessageNew?.(payload);
      const messageUpdated = (payload: any) => handlersRef.current.onMessageUpdated?.(payload);
      const typing = (payload: any) => handlersRef.current.onTyping?.(payload);
      const messageRead = (payload: any) => handlersRef.current.onMessageRead?.(payload);
      active.on('conversation:updated', conversationUpdated);
      active.on('presence:update', presenceUpdate);
      active.on('presence:snapshot', presenceSnapshot);
      active.on('message:new', messageNew);
      active.on('message:updated', messageUpdated);
      active.on('typing', typing);
      active.on('message:read', messageRead);
      return () => {
        active.off('conversation:updated', conversationUpdated);
        active.off('presence:update', presenceUpdate);
        active.off('presence:snapshot', presenceSnapshot);
        active.off('message:new', messageNew);
        active.off('message:updated', messageUpdated);
        active.off('typing', typing);
        active.off('message:read', messageRead);
      };
    };

    void connectSocket().then((connected) => {
      if (connected) dispose = attach(connected);
    });

    return () => {
      cancelled = true;
      dispose?.();
    };
  }, []);
}
