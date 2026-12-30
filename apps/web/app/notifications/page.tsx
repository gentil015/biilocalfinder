'use client';

import Link from '@/components/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Archive, Check, Search, Settings, Trash2 } from 'lucide-react';
import { useI18n } from '@/components/locale-provider';
import { useSession } from '@/components/auth-provider';
import { EmptyState, ErrorState, LoadingBlock, PageHeader } from '@/components/ui/page';
import { AuthLoading, SignInRequired, useAuthGate } from '@/components/sign-in-required';
import { AlertsCard } from '@/components/alerts-card';
import { NotificationButtons, NotificationFace, NotificationPicture, type NotificationItem } from '@/components/notification-parts';
import { showUnreadOnIcon } from '@/lib/push';
import { notificationsApi } from '@/lib/api';
import { notificationHref } from '@/lib/notification-links';

type Scope = 'all' | 'unread' | 'archived';

const QUICK_FILTERS = ['all', 'BOOKINGS', 'MESSAGES', 'REMINDERS', 'PAYMENTS', 'ACCOUNT'] as const;
type QuickFilter = (typeof QUICK_FILTERS)[number];

export default function NotificationsPage() {
  const { translateMessage: tr, formats } = useI18n();
  const { isProvider, isAdmin } = useSession();
  const { allowed, loading: authLoading } = useAuthGate();
  const [items, setItems] = useState<NotificationItem[]>([]);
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
      setUnreadCount(result.unreadCount ?? 0);
      void showUnreadOnIcon(result.unreadCount ?? 0);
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

  const days = useMemo(() => {
    const today = new Date().toDateString();
    const yesterday = new Date(Date.now() - 86_400_000).toDateString();
    const groups: { label: string; items: NotificationItem[] }[] = [];
    for (const item of filtered) {
      const day = new Date(item.createdAt).toDateString();
      const label = day === today ? tr('Today') : day === yesterday ? tr('Yesterday') : formats.date(item.createdAt, { dateStyle: 'medium' });
      const last = groups[groups.length - 1];
      if (last?.label === label) last.items.push(item);
      else groups.push({ label, items: [item] });
    }
    return groups;
  }, [filtered, formats, tr]);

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

  if (authLoading) return <main className="page-narrow py-6 md:py-10"><AuthLoading /></main>;
  if (!allowed) {
    return (
      <SignInRequired
        title={tr('Notifications')}
      />
    );
  }

  return (
    <main className="page-narrow py-6 md:py-10">
      <PageHeader
        title={tr('Notifications')}
        actions={
          <>
            {scope !== 'archived' && unreadCount > 0 && (
              <button type="button" className="btn-secondary" disabled={busyId === 'all'} onClick={() => void markAll()}>
                {tr('Mark all as read')}
              </button>
            )}
            <Link href="/settings/notifications" className="icon-btn" aria-label={tr('Notification settings')} title={tr('Notification settings')}>
              <Settings className="h-5 w-5" aria-hidden="true" />
            </Link>
          </>
        }
      />

      <AlertsCard
        className="mb-6"
        title={tr('Hear it first')}
        body={tr(isProvider ? 'Get an alert when a client writes or asks for your price.' : 'Get an alert when someone sends you a price or a message.')}
      />

      <div className="tabs" role="group" aria-label={tr('Show')}>
        {(['all', 'unread', 'archived'] as Scope[]).map((value) => (
          <button key={value} type="button" onClick={() => setScope(value)} aria-pressed={scope === value} className="tab">
            {tr(value === 'all' ? 'All' : value === 'unread' ? 'Unread' : 'Archived')}
            {value === 'unread' && unreadCount > 0 && <span className="count-pill">{unreadCount}</span>}
          </button>
        ))}
      </div>

      <div className="my-4 flex flex-col gap-3 sm:flex-row sm:items-center">
        <label className="relative block sm:w-64">
          <span className="sr-only">{tr('Search notifications')}</span>
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-500" aria-hidden="true" />
          <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder={tr('Search notifications')} className="!pl-10" />
        </label>
        <div className="scroll-x flex flex-1 gap-2" role="group" aria-label={tr('Notification category')}>
          {QUICK_FILTERS.map((value) => (
            <button key={value} type="button" onClick={() => setFilter(value)} aria-pressed={filter === value} className={`shrink-0 ${filter === value ? 'chip-active' : 'chip-interactive'}`}>
              {tr(value === 'all' ? 'Everything' : value === 'REMINDERS' ? 'Reminders' : value[0] + value.slice(1).toLowerCase())}
            </button>
          ))}
        </div>
      </div>

      {error && <ErrorState className="mb-4" title={error} onRetry={() => void load()} />}

      {loading ? (
        <LoadingBlock label={tr('Loading notifications')} />
      ) : filtered.length === 0 ? (
        !error && (
          <EmptyState
            title={tr(search.trim() ? 'No notifications match your search.' : 'You’re all caught up.')}
            body={
              search.trim()
                ? undefined
                : scope === 'unread'
                  ? tr('You have read everything here.')
                  : scope === 'archived'
                    ? tr('Nothing archived yet.')
                    : tr('News about your jobs, messages and account appears here.')
            }
          />
        )
      ) : (
        <div className="space-y-6">
          {days.map(({ label, items: list }) => (
            <section key={label} aria-label={label}>
              <h2 className="mb-2 text-sm font-semibold text-ink-600">{label}</h2>
              <ul className="surface-card divide-y divide-ink-200 overflow-hidden">
                {list.map((item) => {
                  const href = notificationHref(item, isProvider, isAdmin);
                  const unread = !item.readAt;
                  const opened = () => {
                    void notificationsApi.trackClick(item.id).catch(() => undefined);
                    if (unread) void mutate(item.id, 'read');
                  };
                  return (
                    <li key={item.id} className={`relative flex gap-3 px-4 py-4 sm:gap-4 sm:px-5 ${unread ? 'bg-sun/10' : ''}`}>
                      <NotificationFace item={item} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start gap-2">
                          <Link href={href} onClick={opened} className="min-w-0 flex-1 rounded-md">
                            <span className={`text-md text-ink-950 ${unread ? 'font-semibold' : 'font-medium'}`}>
                              {tr(item.title)}
                              {unread && <span className="sr-only"> ({tr('Unread')})</span>}
                            </span>
                            {item.body && <span className="wrap-anywhere mt-0.5 block text-md text-ink-700">{tr(item.body)}</span>}
                            <time dateTime={item.createdAt} className="mt-1 block text-sm text-ink-600">
                              {formats.date(item.createdAt, { timeStyle: 'short' })}
                            </time>
                            <NotificationPicture item={item} />
                          </Link>
                          <div className="-mr-2 -mt-2 flex shrink-0">
                            {unread && scope !== 'archived' && (
                              <button type="button" className="icon-btn max-sm:hidden" aria-label={tr('Mark as read')} title={tr('Mark as read')} disabled={busyId === item.id} onClick={() => void mutate(item.id, 'read')}>
                                <Check className="h-[18px] w-[18px]" aria-hidden="true" />
                              </button>
                            )}
                            {!item.archivedAt && scope !== 'archived' ? (
                              <button type="button" className="icon-btn" aria-label={tr('Archive')} title={tr('Archive')} disabled={busyId === item.id} onClick={() => void mutate(item.id, 'archive')}>
                                <Archive className="h-[18px] w-[18px]" aria-hidden="true" />
                              </button>
                            ) : (
                              <button type="button" className="icon-btn" aria-label={tr('Delete')} title={tr('Delete')} disabled={busyId === item.id} onClick={() => void mutate(item.id, 'remove')}>
                                <Trash2 className="h-[18px] w-[18px]" aria-hidden="true" />
                              </button>
                            )}
                          </div>
                        </div>
                        <NotificationButtons item={item} onOpen={opened} />
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}
    </main>
  );
}
