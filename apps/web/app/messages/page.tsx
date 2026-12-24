'use client';

import { useI18n } from '@/components/locale-provider';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { MessagesSquare } from 'lucide-react';
import { messagingApi } from '@/lib/api';
import { messagePreview } from '@/lib/chat';
import { getSocket, reviveSocket } from '@/lib/socket';
import { useSession } from '@/components/auth-provider';
import { PageHeader, EmptyState, LoadingBlock } from '@/components/ui/page';
import { AuthLoading, SignInRequired, useAuthGate } from '@/components/sign-in-required';
import {
  formatBusinessName,
  formatDisplayName,
  formatInitials,
  formatServiceTitle,
} from '@/lib/format';

export default function ConversationsPage() {
  const { translateMessage: tr, formats } = useI18n();
  const { user } = useSession();
  const { allowed, loading: authLoading } = useAuthGate();
  const [conversations, setConversations] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const refresh = useCallback(
    () =>
      messagingApi
        .conversations()
        .then((items) => {
          setConversations(items);
          setError(false);
          reviveSocket();
        })
        // Keep showing the list we have when a background refresh fails.
        .catch(() => setError(true)),
    [],
  );

  useEffect(() => {
    if (!allowed) return;
    setLoading(true);
    void refresh().finally(() => setLoading(false));
    // Live updates when connected, and a slower check for when they are not.
    const refreshVisible = () => {
      if (document.visibilityState === 'visible') void refresh();
    };
    const timer = setInterval(refreshVisible, 15_000);
    document.addEventListener('visibilitychange', refreshVisible);
    const socket = getSocket();
    socket?.on('conversation:updated', refreshVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refreshVisible);
      socket?.off('conversation:updated', refreshVisible);
    };
  }, [allowed, refresh]);

  if (authLoading) return <main className="page-narrow py-6 md:py-8"><AuthLoading /></main>;
  if (!allowed) {
    return (
      <SignInRequired
        eyebrow={tr('Inbox')}
        title={tr('Messages')}
        description={tr('Chats with providers, whether you messaged them directly or started with a service request.')}
      />
    );
  }

  return (
    <main className="page-narrow py-6 md:py-8">
      <PageHeader
        title={tr('Messages')}
      />

      {loading && <LoadingBlock label={tr('Loading your inbox…')} />}

      {!loading && error && conversations.length === 0 && (
        <EmptyState
          icon={MessagesSquare}
          title={tr('We couldn’t load your messages.')}
          body={tr('Check your connection and try again. Your conversations are still safe.')}
          action={
            <button
              type="button"
              className="btn-primary btn-sm"
              onClick={() => {
                setLoading(true);
                void refresh().finally(() => setLoading(false));
              }}
            >
              {tr('Try again')}
            </button>
          }
        />
      )}

      {!loading && !error && conversations.length === 0 && (
        <EmptyState
          icon={MessagesSquare}
          title={tr('No conversations yet')}
          body={tr('Message a provider from their profile, or post a request and let them reply.')}
          action={
            <Link href="/requests/new" className="btn-primary btn-sm">
              {tr('Post a request')}
            </Link>
          }
        />
      )}

      {!loading && conversations.length > 0 && (
        <ul className="surface-card divide-y divide-ink-100 overflow-hidden">
        {conversations.map((c) => {
          const other = c.participants?.find((p: any) => {
            const participantUserId = p.provider?.user?.id ?? p.client?.user?.id;
            return participantUserId && participantUserId !== user?.id;
          });
          const otherPersonName = `${other?.client?.user?.firstName ?? ''} ${other?.client?.user?.lastName ?? ''}`.trim();
          // c.provider is the thread's provider, which is the reader when the
          // reader is that provider — only use it if the other side is unknown.
          const providerName = other?.provider?.businessName || (other ? null : c.provider?.businessName);
          const name = providerName
            ? formatBusinessName(providerName)
            : otherPersonName
              ? formatDisplayName(otherPersonName)
              : tr('Conversation');
          const lastMessage = c.messages?.[0];
          const initial = formatInitials(name);
          return (
            <li key={c.id}>
              <Link
                href={`/messages/${c.id}`}
                className="flex items-center gap-3.5 p-4 transition hover:bg-ink-50/70 sm:px-5"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand-500 to-brand-700 font-display text-sm font-extrabold text-white dark:text-home-night">
                  {initial}
                </span>

                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-2 text-sm font-bold text-ink-950" title={name}>
                    <span className="truncate">{name}</span>
                    {lastMessage && (
                      <time dateTime={lastMessage.createdAt} className="ml-auto shrink-0 text-2xs font-medium text-ink-500">
                        {new Date(lastMessage.createdAt).toDateString() === new Date().toDateString()
                          ? formats.date(lastMessage.createdAt, { hour: '2-digit', minute: '2-digit' })
                          : formats.date(lastMessage.createdAt, { day: 'numeric', month: 'short' })}
                      </time>
                    )}
                    {c.unreadCount > 0 && (
                      <span className="shrink-0 rounded-full bg-brand-700 px-2 py-0.5 text-2xs font-bold text-white dark:text-home-night">
                        {c.unreadCount} {tr('new')}
                      </span>
                    )}
                  </p>
                  {lastMessage ? (
                    <p className={`wrap-anywhere mt-0.5 line-clamp-1 text-sm ${c.unreadCount > 0 ? 'font-semibold text-ink-900' : 'text-ink-500'}`}>
                      {lastMessage.senderId === user?.id && !lastMessage.deletedAt ? `${tr('You')}: ` : ''}
                      {messagePreview(lastMessage, tr)}
                    </p>
                  ) : (
                    <p className="mt-0.5 text-sm text-ink-400">{tr('No messages yet')}</p>
                  )}
                </div>

                {c.serviceRequest?.title && (
                  <span
                    className="hidden max-w-[40%] truncate rounded-full bg-ink-100 px-2.5 py-1 text-2xs font-semibold text-ink-600 sm:block"
                    title={formatServiceTitle(c.serviceRequest.title)}
                  >
                    {formatServiceTitle(c.serviceRequest.title)}
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
      )}
    </main>
  );
}
