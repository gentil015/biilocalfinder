'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { useSession } from '@/components/auth-provider';
import { notificationsApi } from '@/lib/api';
import { claimAlerts } from '@/lib/push';

/** Links in alerts and emails end in ?n=<message>: opening one marks it read. */
export function NotificationArrival() {
  const { user } = useSession();
  const pathname = usePathname();
  const userId = user?.id;

  useEffect(() => {
    if (userId) claimAlerts().catch(() => undefined);
  }, [userId]);

  useEffect(() => {
    if (!userId) return;
    const url = new URL(window.location.href);
    const id = url.searchParams.get('n');
    if (!id || !/^[\w-]{10,}$/.test(id)) return;
    url.searchParams.delete('n');
    window.history.replaceState(window.history.state, '', url);
    void notificationsApi.markRead(id).catch(() => undefined);
    void notificationsApi.trackClick(id).catch(() => undefined);
  }, [userId, pathname]);

  return null;
}
