'use client';

import { useI18n } from '@/components/locale-provider';
import { useCallback, useEffect, useState } from 'react';
import Link from '@/components/link';
import { MessagesSquare } from 'lucide-react';
import { messagingApi } from '@/lib/api';
import { messagePreview } from '@/lib/chat';
import { getSocket, reviveSocket } from '@/lib/socket';
import { useSession } from '@/components/auth-provider';
import { Avatar } from '@/components/ui/avatar';
import { PageHeader, EmptyState, LoadingBlock } from '@/components/ui/page';
import { AuthLoading, SignInRequired, useAuthGate } from '@/components/sign-in-required';
import {
  formatBusinessName,
  formatDisplayName,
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
    let last = Date.now();
    const timer = setInterval(() => {
      if (getSocket()?.connected && Date.now() - last < 45_000) return;
      last = Date.now();
      refreshVisible();
    }, 15_000);
    document.addEventListener('visibilitychange', refreshVisible);
    const socket = getSocket();
    socket?.on('conversation:updated', refreshVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refreshVisible);
      socket?.off('conversation:updated', refreshVisible);
    };
  }, [allowed, refresh]);

  if (authLoading) return <main className="page-narrow py-6 md:py-10"><AuthLoading /></main>;
  if (!allowed) {
    return (
      <SignInRequired
        title={tr('Messages')}
        description={tr('Chats with providers, whether you messaged them directly or started with a service request.')}
      />
    );
  }

  return (
    <main className="page-narrow py-6 md:py-10">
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
        <ul className="surface-card divide-y divide-ink-200 overflow-hidden">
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
          const unread = c.unreadCount > 0;
          return (
            <li key={c.id}>
              <Link
                href={`/messages/${c.id}`}
                className="flex items-center gap-3.5 p-4 hover:bg-ink-50/70 sm:px-5"
              >
                <Avatar src={other?.provider?.logoUrl ?? other?.provider?.user?.avatarUrl ?? other?.client?.user?.avatarUrl} name={name} className="h-12 w-12 text-base" />

                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline gap-3">
                    <span className={`min-w-0 flex-1 truncate text-md text-ink-950 ${unread ? 'font-bold' : 'font-semibold'}`}>{name}</span>
                    {lastMessage && (
                      <time dateTime={lastMessage.createdAt} className="shrink-0 text-sm text-ink-600">
                        {new Date(lastMessage.createdAt).toDateString() === new Date().toDateString()
                          ? formats.date(lastMessage.createdAt, { hour: '2-digit', minute: '2-digit' })
                          : formats.date(lastMessage.createdAt, { day: 'numeric', month: 'short' })}
                      </time>
                    )}
                  </span>
                  {c.serviceRequest?.title && (
                    <span className="block truncate text-sm text-ink-600">{formatServiceTitle(c.serviceRequest.title)}</span>
                  )}
                  <span className="mt-0.5 flex items-center gap-3">
                    <span className={`min-w-0 flex-1 truncate text-md ${unread ? 'font-semibold text-ink-950' : 'text-ink-600'}`}>
                      {!lastMessage
                        ? tr('No messages yet')
                        : `${lastMessage.senderId === user?.id && !lastMessage.deletedAt ? `${tr('You')}: ` : ''}${messagePreview(lastMessage, tr)}`}
                    </span>
                    {unread && (
                      <span className="count-pill" aria-label={`${c.unreadCount} ${tr('new')}`}>
                        {c.unreadCount}
                      </span>
                    )}
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
      )}
    </main>
  );
}
