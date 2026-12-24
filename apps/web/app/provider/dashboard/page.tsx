'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { AlertCircle, CalendarCheck, CheckCircle2, ChevronRight, Inbox, MessageSquare, PenLine, Plus, type LucideIcon } from 'lucide-react';
import { bookingsApi, messagingApi, providerInsightsApi, providerOnboardingApi, requestsApi } from '@/lib/api';
import { onboardingStepPath } from '@/lib/onboarding';
import { requestStage } from '@/lib/provider-requests';
import { formatServiceTitle } from '@/lib/format';
import { useAuth } from '@/components/auth-provider';
import { useI18n } from '@/components/locale-provider';
import { ProviderQuickStart, isQuickStartComplete, type ProfileChecklistItem } from '@/components/provider-getting-started';
import { LoadingBlock, PageHeader } from '@/components/ui/page';

interface HomeData {
  requests: any[];
  bookings: any[];
  conversations: any[];
  /** At least one of the lists above could not be loaded. */
  partial: boolean;
}

const ACTIVE_BOOKING = ['ACCEPTED', 'CONFIRMED', 'IN_PROGRESS'];

/**
 * The provider's home answers one question: what needs me now? Everything
 * else (statistics, profile, settings) is one tap away in the menu.
 */
export default function ProviderHomePage() {
  const { translateMessage: tr, formats } = useI18n();
  const { user } = useAuth();
  const router = useRouter();
  const [data, setData] = useState<HomeData | null>(null);
  const [checklist, setChecklist] = useState<ProfileChecklistItem[]>([]);

  const load = useCallback(async () => {
    setData(null);
    // Someone who has not finished setup goes back to the step they left.
    const setup = await providerOnboardingApi.getState().catch(() => null);
    if (setup && setup.onboardingStep !== 'COMPLETED') {
      router.replace(onboardingStepPath(setup.onboardingStep));
      return;
    }
    const [requests, bookings, conversations, insights] = await Promise.allSettled([
      requestsApi.incoming(),
      bookingsApi.mineAsProvider(),
      messagingApi.conversations(),
      providerInsightsApi.get(),
    ]);
    const list = (result: PromiseSettledResult<any[]>) => (result.status === 'fulfilled' ? result.value : []);
    if (insights.status === 'fulfilled') setChecklist(insights.value?.profileStrength?.checklist ?? []);
    setData({
      requests: list(requests).filter((r) => requestStage(r) === 'new'),
      bookings: list(bookings).filter((b) => ACTIVE_BOOKING.includes(b.status)),
      conversations: list(conversations).filter((c) => c.unreadCount > 0),
      partial: [requests, bookings, conversations].some((result) => result.status === 'rejected'),
    });
  }, [router]);

  useEffect(() => {
    void load();
  }, [load]);

  if (!data) {
    return (
      <main className="page-narrow py-6 md:py-8">
        <LoadingBlock label={tr('Loading…')} />
      </main>
    );
  }

  const { requests, bookings, conversations, partial } = data;
  const waiting = requests.length + conversations.length;

  return (
    <main className="page-narrow space-y-6 py-6 md:py-8">
      <PageHeader
        title={user?.firstName ? `${tr('Hello')}, ${user.firstName}` : tr('Hello')}
        description={waiting > 0 ? tr('These people are waiting for your reply.') : undefined}
      />

      {partial && (
        <div className="alert alert-error" role="alert">
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="flex-1">{tr('Some information could not be loaded.')}</span>
          <button type="button" onClick={() => void load()} className="btn-secondary btn-sm">{tr('Try again')}</button>
        </div>
      )}

      {waiting === 0 && !partial && (
        <div className="flex items-center gap-3 rounded-2xl bg-home-mist p-5 text-sm text-ink-700">
          <CheckCircle2 className="h-5 w-5 shrink-0 text-success-600" aria-hidden="true" />
          {tr('No new requests. We will tell you when one arrives.')}
        </div>
      )}

      <TodoList
        title={tr('New requests')}
        icon={Inbox}
        allHref="/provider/requests"
        allLabel={tr('See all')}
        items={requests.map((r) => ({
          id: r.id,
          href: `/provider/requests/${r.id}`,
          title: formatServiceTitle(r.title),
          detail: [r.client?.user?.firstName, r.locationNote, r.preferredDate && formats.date(r.preferredDate)]
            .filter(Boolean)
            .join(' · '),
          action: tr('Send my price'),
        }))}
      />
      <TodoList
        title={tr('Unread messages')}
        icon={MessageSquare}
        allHref="/messages"
        allLabel={tr('See all')}
        items={conversations.map((c) => {
          const client = c.participants?.find((p: any) => p.client)?.client?.user;
          return {
            id: c.id,
            href: `/messages/${c.id}`,
            title: client ? `${client.firstName ?? ''} ${client.lastName ?? ''}`.trim() : tr('Message'),
            detail: c.messages?.[0]?.body || c.serviceRequest?.title || '',
            action: tr('Reply'),
          };
        })}
      />
      <TodoList
        title={tr('Your jobs')}
        icon={CalendarCheck}
        allHref="/bookings"
        allLabel={tr('See all')}
        items={bookings.map((b) => ({
          id: b.id,
          href: `/bookings/${b.id}`,
          title: formatServiceTitle(b.serviceRequest?.title ?? b.serviceRequest?.service?.name),
          detail: [b.client?.user?.firstName, b.scheduledAt && formats.date(b.scheduledAt)].filter(Boolean).join(' · '),
          action: tr(b.status === 'ACCEPTED' ? 'Confirm' : b.status === 'CONFIRMED' ? 'Start' : 'Finish'),
        }))}
      />

      {checklist.length > 0 && !isQuickStartComplete(checklist) && <ProviderQuickStart checklist={checklist} />}

      <div className="flex flex-wrap gap-2">
        <Link href="/provider/offerings/new" className="btn-secondary">
          <Plus className="h-4 w-4" aria-hidden="true" />
          {tr('Add a service')}
        </Link>
        <Link href="/provider/ai" className="btn-secondary">
          <PenLine className="h-4 w-4" aria-hidden="true" />
          {tr('Help me write')}
        </Link>
      </div>
    </main>
  );
}

function TodoList({
  title,
  icon: Icon,
  items,
  allHref,
  allLabel,
}: {
  title: string;
  icon: LucideIcon;
  items: { id: string; href: string; title: string; detail: string; action: string }[];
  allHref: string;
  allLabel: string;
}) {
  if (items.length === 0) return null;
  return (
    <section>
      <div className="mb-2.5 flex items-baseline justify-between gap-4">
        <h2 className="card-title">
          {title} <span className="font-sans text-sm font-semibold text-ink-500">({items.length})</span>
        </h2>
        {items.length > 3 && <Link href={allHref} className="text-link text-sm font-semibold">{allLabel}</Link>}
      </div>
      <ul className="surface-card divide-y divide-ink-100">
        {items.slice(0, 3).map((item) => (
          <li key={item.id}>
            <Link href={item.href} className="flex items-center gap-3 p-4 transition hover:bg-ink-50">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-700">
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-bold text-ink-950">{item.title}</span>
                {item.detail && <span className="block truncate text-sm text-ink-500">{item.detail}</span>}
              </span>
              <span className="flex shrink-0 items-center gap-0.5 text-sm font-semibold text-brand-700">
                {item.action}
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
