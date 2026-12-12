'use client';

import { useI18n } from '@/components/locale-provider';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Bell, BellRing, CheckCheck, Settings } from 'lucide-react';
import { notificationsApi } from '@/lib/api';
import { notificationHref } from '@/lib/notification-links';
import { getSocket } from '@/lib/socket';
import { useSession } from '@/components/auth-provider';
import { EmptyState } from '@/components/ui/page';

interface NotificationItem {
  id: string;
  type: string;
  title: string;
  body: string | null;
  data: Record<string, unknown> | null;
  actionUrl?: string | null;
  actionLabel?: string | null;
  readAt: string | null;
  createdAt: string;
}

export function NotificationBell({ align = 'right' }: { align?: 'left' | 'right' }) {
  const { translateMessage: tr, formats } = useI18n();
  const { isProvider, isAdmin } = useSession();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const seenIds = useRef(new Set<string>());

  useEffect(() => {
    notificationsApi
      .list()
      .then((res) => {
        setItems(res.items);
        setUnreadCount(res.unreadCount);
        res.items.forEach((item: NotificationItem) => seenIds.current.add(item.id));
      })
      .catch(() => {
        /* not logged in — bell just stays empty */
      });

    const socket = getSocket();
    if (!socket) return;
    const onNew = (notification: NotificationItem) => {
      if (seenIds.current.has(notification.id)) return;
      seenIds.current.add(notification.id);
      setItems((prev) => [notification, ...prev].slice(0, 20));
      if (!notification.readAt) setUnreadCount((c) => c + 1);
    };
    socket.on('notification:new', onNew);
    return () => {
      socket.off('notification:new', onNew);
    };
  }, []);

  // Close on outside click / Escape so the popover behaves like a menu.
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (!wrapperRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  function openPanel() {
    setOpen((value) => !value);
  }

  async function markAllRead() {
    if (unreadCount === 0) return;
    const previousItems = items;
    const previousCount = unreadCount;
    const readAt = new Date().toISOString();
    setItems((prev) => prev.map((item) => (item.readAt ? item : { ...item, readAt })));
    setUnreadCount(0);
    try {
      await notificationsApi.markAllRead();
    } catch {
      setItems(previousItems);
      setUnreadCount(previousCount);
    }
  }

  function markItemRead(item: NotificationItem) {
    if (item.readAt) return;
    setItems((prev) => prev.map((n) => (n.id === item.id ? { ...n, readAt: new Date().toISOString() } : n)));
    setUnreadCount((c) => Math.max(c - 1, 0));
    notificationsApi.markRead(item.id).catch(() => undefined);
  }

  return (
    <div ref={wrapperRef} className="relative">
      <button
        type="button"
        onClick={openPanel}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={tr(unreadCount > 0 ? `Notifications, ${unreadCount} unread` : 'Notifications')}
        className="icon-btn relative h-9 w-9"
      >
        {unreadCount > 0 ? (
          <BellRing className="h-[18px] w-[18px] text-ink-900" aria-hidden="true" />
        ) : (
          <Bell className="h-[18px] w-[18px]" aria-hidden="true" />
        )}
        {unreadCount > 0 && (
          <span className="tabular absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-danger-600 px-1 text-[10px] font-bold text-white dark:text-home-night ring-2 ring-surface">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-modal="false"
          aria-label={tr("Notifications")}
          className={`animate-scale-in fixed inset-x-2 top-14 z-50 max-h-[70vh] overflow-auto rounded-xl border border-ink-200 bg-surface shadow-xl sm:absolute sm:inset-auto sm:top-auto sm:mt-2 sm:w-[22rem] sm:max-h-[70vh] ${
            align === 'left' ? 'sm:left-0 sm:origin-top-left' : 'sm:right-0 sm:origin-top-right'
          }`}
        >
          <div className="flex items-center justify-between gap-3 border-b border-ink-200 px-4 py-3">
            <p className="eyebrow-muted">{tr("Notifications")}</p>
            <div className="flex items-center gap-3">
              {items.length > 0 && (
                <span className="tabular text-2xs font-semibold text-ink-400">
                  {items.length} {tr(items.length === 1 ? 'item' : 'items')}
                </span>
              )}
              {unreadCount > 0 && (
                <button type="button" onClick={() => void markAllRead()} className="flex items-center gap-1 text-2xs font-semibold text-brand-700 hover:underline">
                  <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" /> {tr('Mark all read')}
                </button>
              )}
            </div>
          </div>

          {items.length === 0 ? (
            <EmptyState icon={Bell} title={tr("No notifications yet.")} className="border-0 px-4 py-10" />
          ) : (
            <ul className="max-h-96 divide-y divide-ink-100 overflow-y-auto">
              {items.map((n) => {
                const href = notificationHref(n, isProvider, isAdmin);
                const content = (
                  <>
                    <p className="text-sm font-semibold text-ink-900">{tr(n.title)}</p>
                    {n.body && <p className="mt-0.5 text-sm leading-relaxed text-ink-500">{tr(n.body)}</p>}
                    <p className="tabular mt-1 text-2xs text-ink-400">
                      <time dateTime={n.createdAt}>{formats.date(n.createdAt, { dateStyle: 'medium', timeStyle: 'short' })}</time>
                    </p>
                  </>
                );
                return (
                  <li key={n.id}>
                    {href ? (
                      <Link
                        href={href}
                        onClick={() => {
                          markItemRead(n);
                          void notificationsApi.trackClick(n.id).catch(() => undefined);
                          setOpen(false);
                        }}
                        className={`block px-4 py-3 transition-colors hover:bg-ink-50/70 ${
                          n.readAt ? '' : 'bg-brand-50/40'
                        }`}
                      >
                        {content}
                      </Link>
                    ) : (
                      <div className={`px-4 py-3 ${n.readAt ? '' : 'bg-brand-50/40'}`}>{content}</div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}

          <div className="border-t border-ink-200 p-1.5">
            <Link
              href="/notifications"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-semibold text-ink-600 transition hover:bg-ink-50 hover:text-ink-950"
            >
              <Bell className="h-3.5 w-3.5" aria-hidden="true" /> {tr("View all notifications")}
            </Link>
            <Link
              href="/settings/notifications"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-semibold text-ink-600 transition hover:bg-ink-50 hover:text-ink-950"
            >
              <Settings className="h-3.5 w-3.5" aria-hidden="true" /> {tr("Notification settings")}
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
