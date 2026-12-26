'use client';

import { useCallback, useEffect, useState } from 'react';
import { isLoggedIn, quotesApi, type OpenOffer } from '@/lib/api';
import { getSocket } from '@/lib/socket';

const REFRESH_MS = 30_000;

/**
 * The signed-in client's offers that can still be accepted. Live notifications
 * refresh them at once; the timer covers a lost connection, and only runs
 * while the page is on screen.
 */
export function useOpenOffers(signedIn: boolean) {
  const [offers, setOffers] = useState<OpenOffer[]>([]);

  const reload = useCallback(async () => {
    if (!isLoggedIn()) return [];
    const next = await quotesApi.open();
    setOffers(next);
    return next;
  }, []);

  useEffect(() => {
    if (!signedIn) {
      setOffers([]);
      return;
    }
    // Offers are an extra here: without them the chat still answers.
    const refresh = () => {
      if (document.visibilityState === 'visible') void reload().catch(() => undefined);
    };
    refresh();
    const timer = window.setInterval(refresh, REFRESH_MS);
    document.addEventListener('visibilitychange', refresh);
    const socket = getSocket();
    const onNotification = (item: { type?: string }) => {
      if (item?.type?.startsWith('NEW_QUOTE') || item?.type?.startsWith('QUOTE_')) refresh();
    };
    socket?.on('notification:new', onNotification);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
      socket?.off('notification:new', onNotification);
    };
  }, [signedIn, reload]);

  return { offers, reload };
}
