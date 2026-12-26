import { useQuery } from '@tanstack/react-query';
import { useEffect } from 'react';
import type { Socket } from 'socket.io-client';
import { requestsApi } from '@/src/services/api/endpoints/requests';
import { connectSocket } from '@/src/services/socket';
import type { OpenOffer } from '@/src/types/api';

const NONE: OpenOffer[] = [];

/**
 * The client's offers that can still be accepted. A live notification refreshes
 * them at once; the timer covers a lost connection.
 */
export function useOpenOffers(enabled: boolean) {
  const { data, refetch } = useQuery({
    queryKey: ['quotes', 'open'],
    queryFn: requestsApi.openOffers,
    enabled,
    refetchInterval: 30_000,
  });

  useEffect(() => {
    if (!enabled) return;
    let socket: Socket | null = null;
    let left = false;
    const onNotification = (item?: { type?: string }) => {
      if (item?.type === 'NEW_QUOTE' || item?.type?.startsWith('QUOTE_')) void refetch();
    };
    void connectSocket()
      .then((active) => {
        if (left) return;
        socket = active;
        active?.on('notification:new', onNotification);
      })
      .catch(() => undefined);
    return () => {
      left = true;
      socket?.off('notification:new', onNotification);
    };
  }, [enabled, refetch]);

  return { offers: data ?? NONE, refetch };
}
