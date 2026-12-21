'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Archive, Bell, CheckCheck, Search, Settings, Trash2 } from 'lucide-react';
import { useI18n } from '@/components/locale-provider';
import { useSession } from '@/components/auth-provider';
import { EmptyState, LoadingBlock, PageHeader, Panel } from '@/components/ui/page';
import { AuthLoading, SignInRequired, useAuthGate } from '@/components/sign-in-required';
import { notificationsApi } from '@/lib/api';
import { notificationHref } from '@/lib/notification-links';

interface NotificationItem {
  id: string;
  type: string;
  title: string;
  body: string | null;
  data: Record<string, unknown> | null;
  actionUrl?: string | null;
  actionLabel?: string | null;
  readAt: string | null;
  archivedAt?: string | null;
  createdAt: string;
}

type Scope = 'all' | 'unread' | 'archived';

const QUICK_FILTERS = ['all', 'BOOKINGS', 'MESSAGES', 'REMINDERS', 'PAYMENTS', 'ACCOUNT'] as const;
type QuickFilter = (typeof QUICK_FILTERS)[number];

export default function NotificationsPage() {
  const { translateMessage: tr, formats } = useI18n();
  const { isProvider, isAdmin } = useSession();
  const { allowed, loading: authLoading } = useAuthGate();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [total, setTotal] = useState(0);
  const [unreadCount, setUnreadCount] = useState(0);
  const [scope, setScope] = useState<Scope>('all');
  const [filter, setFilter] = useState<QuickFilter>('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!allowed) return;
    setLoading(true);
    setError(null);
    try {
      const result = await notificationsApi.list(1, {
        limit: 100,
        category: filter !== 'all' && filter !== 'REMINDERS' ? filter : undefined,
        remindersOnly: filter === 'REMINDERS',
        unreadOnly: scope === 'unread',
        archived: scope === 'archived',
      });
      setItems(result.items ?? []);
      setTotal(result.total ?? 0);
      setUnreadCount(result.unreadCount ?? 0);
    } catch {
      setError(tr('Could not load notifications.'));
    } finally {
      setLoading(false);
    }
  }, [allowed, filter, scope, tr]);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return items;
    return items.filter((item) =>
      `${item.title} ${item.body ?? ''}`.toLowerCase().includes(term),
    );
  }, [items, search]);

  async function mutate(id: string, action: 'read' | 'archive' | 'remove') {
    setBusyId(id);
    try {
      if (action === 'read') await notificationsApi.markRead(id);
      if (action === 'archive') await notificationsApi.archive(id);
      if (action === 'remove') await notificationsApi.remove(id);
      await load();
    } catch {
      setError(tr('Could not update that notification.'));
    } finally {
      setBusyId(null);
    }
  }

  async function markAll() {
    setBusyId('all');
    try {
      await notificationsApi.markAllRead();
      await load();
    } catch {
      setError(tr('Could not update notifications.'));
    } finally {
      setBusyId(null);
    }
  }

  if (authLoading) return <main className="page-narrow py-6 md:py-8"><AuthLoading /></main>;
  if (!allowed) {
    return (
      <SignInRequired
        eyebrow={tr('Inbox')}
        title={tr('Notification center')}
        description={tr('Review updates, open the right page, and manage what you receive.')}
      />
    );
  }

  return (
    <main className="page-narrow py-6 md:py-8">
      <PageHeader
        eyebrow={tr('Inbox')}
        title={tr('Notification center')}
        description={tr('Review updates, open the right page, and manage what you receive.')}
        actions={
          <Link href="/settings/notifications" className="btn-secondary btn-sm">
            <Settings className="h-4 w-4" aria-hidden="true" />
            {tr('Notification settings')}
          </Link>
        }
      />

      {error ? (
        <div className="alert alert-error mb-4 flex flex-wrap items-center gap-3" role="alert">
          <span className="flex-1">{error}</span>
          <button type="button" onClick={() => void load()} className="btn-secondary btn-sm shrink-0">
            {tr('Try again')}
          </button>
        </div>
      ) : null}

      <Panel
        title={tr('Activity')}
        description={`${total} ${tr(total === 1 ? 'notification' : 'notifications')} · ${unreadCount} ${tr('unread')}`}
        bodyClassName="p-0"
      >
        <div className="flex flex-col gap-3 border-b border-ink-200 p-4 sm:flex-row sm:items-center">
          <div className="flex flex-1 items-center gap-2 rounded-xl border border-ink-200 px-3">
            <Search className="h-4 w-4 text-ink-400" aria-hidden="true" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={tr('Search notifications')}
              aria-label={tr('Search notifications')}
              className="h-10 w-full bg-transparent text-sm outline-none"
            />
          </div>
          <div className="flex flex-wrap gap-1" role="group" aria-label={tr('Notification category')}>
            {QUICK_FILTERS.map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => setFilter(value)}
                aria-pressed={filter === value}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  filter === value ? 'bg-brand-700 text-white' : 'bg-ink-50 text-ink-600 hover:bg-ink-100'
                }`}
              >
                {tr(value === 'all' ? 'All' : value === 'REMINDERS' ? 'Reminders' : value[0] + value.slice(1).toLowerCase())}
              </button>
            ))}
          </div>
          <div className="flex gap-1 rounded-xl bg-ink-50 p-1">
            {(['all', 'unread', 'archived'] as Scope[]).map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => setScope(value)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  scope === value ? 'bg-surface text-ink-900 shadow-sm' : 'text-ink-500'
                }`}
              >
                {tr(value === 'all' ? 'All' : value === 'unread' ? 'Unread' : 'Archived')}
              </button>
            ))}
          </div>
          {scope !== 'archived' && unreadCount > 0 ? (
            <button type="button" className="btn-secondary btn-sm" disabled={busyId === 'all'} onClick={() => void markAll()}>
              <CheckCheck className="h-4 w-4" aria-hidden="true" />
              {tr('Mark all read')}
            </button>
          ) : null}
        </div>

        {loading ? (
          <div className="p-4"><LoadingBlock label={tr('Loading notifications')} /></div>
        ) : error && filtered.length === 0 ? (
          <EmptyState
            icon={Bell}
            title={tr('We couldn’t load your notifications.')}
            body={tr('Check your connection and try again.')}
            action={
              <button type="button" onClick={() => void load()} className="btn-primary btn-sm">
                {tr('Try again')}
              </button>
            }
            className="border-0 py-12"
          />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={Bell}
            title={tr('You’re all caught up.')}
            body={
              search.trim()
                ? tr('No notifications match your search.')
                : scope === 'unread'
                  ? tr('You have read everything here.')
                  : scope === 'archived'
                    ? tr('Nothing archived yet.')
                    : tr('New updates about bookings, messages and payments will appear here.')
            }
            className="border-0 py-12"
          />
        ) : (
          <ul className="divide-y divide-ink-100">
            {filtered.map((item) => {
              const href = notificationHref(item, isProvider, isAdmin);
              return (
                <li key={item.id} className={`flex gap-3 px-4 py-4 ${item.readAt ? '' : 'bg-brand-50/30'}`}>
                  <Bell className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" aria-hidden="true" />
                  <div className="min-w-0 flex-1">
                    {href ? (
                      <Link
                        href={href}
                        onClick={() => {
                          void notificationsApi.trackClick(item.id).catch(() => undefined);
                          if (!item.readAt) void mutate(item.id, 'read');
                        }}
                        className="text-sm font-semibold text-ink-900 hover:underline"
                      >
                        {tr(item.title)}
                      </Link>
                    ) : (
                      <p className="text-sm font-semibold text-ink-900">{tr(item.title)}</p>
                    )}
                    {item.body ? <p className="mt-1 text-sm text-ink-600">{tr(item.body)}</p> : null}
                    <p className="mt-1 text-xs text-ink-400">
                      <time dateTime={item.createdAt}>{formats.date(item.createdAt, { dateStyle: 'medium', timeStyle: 'short' })}</time>
                    </p>
                  </div>
                  <div className="flex shrink-0 items-start gap-1">
                    {!item.readAt && scope !== 'archived' ? (
                      <button type="button" className="icon-btn h-8 w-8" aria-label={tr('Mark as read')} disabled={busyId === item.id} onClick={() => void mutate(item.id, 'read')}>
                        <CheckCheck className="h-4 w-4" aria-hidden="true" />
                      </button>
                    ) : null}
                    {!item.archivedAt && scope !== 'archived' ? (
                      <button type="button" className="icon-btn h-8 w-8" aria-label={tr('Archive')} disabled={busyId === item.id} onClick={() => void mutate(item.id, 'archive')}>
                        <Archive className="h-4 w-4" aria-hidden="true" />
                      </button>
                    ) : null}
                    <button type="button" className="icon-btn h-8 w-8" aria-label={tr('Delete')} disabled={busyId === item.id} onClick={() => void mutate(item.id, 'remove')}>
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Panel>
    </main>
  );
}
