'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from '@/components/link';
import { ChevronRight, Plus } from 'lucide-react';
import { needsNow } from '@/lib/now';
import { bookingsApi, messagingApi, providerAnalyticsApi, providerInsightsApi, providerOnboardingApi, requestsApi, type ProviderAnalyticsSummary, type ProviderLicence } from '@/lib/api';
import { onboardingStepPath } from '@/lib/onboarding';
import { requestStage } from '@/lib/provider-requests';
import { formatServiceTitle } from '@/lib/format';
import { useAuth } from '@/components/auth-provider';
import { useI18n } from '@/components/locale-provider';
import { ProfileStrength, type ProfileChecklistItem } from '@/components/provider-getting-started';
import { AlertsCard } from '@/components/alerts-card';
import { PlanNudge } from '@/components/plan-reasons';
import { ErrorState, LoadingBlock, PageHeader } from '@/components/ui/page';

interface HomeData {
  requests: any[];
  bookings: any[];
  conversations: any[];
  stats: ProviderAnalyticsSummary | null;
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
  const [permit, setPermit] = useState<ProviderLicence | null>(null);
  const [profile, setProfile] = useState<{ percent: number; checklist: ProfileChecklistItem[]; advice: { action: string; label: string }[] } | null>(null);

  const load = useCallback(async () => {
    setData(null);
    // Someone who has not finished setup goes back to the step they left.
    const setup = await providerOnboardingApi.getState().catch(() => null);
    if (setup && setup.onboardingStep !== 'COMPLETED') {
      router.replace(onboardingStepPath(setup.onboardingStep));
      return;
    }
    const [requests, bookings, conversations, insights, stats] = await Promise.allSettled([
      requestsApi.incoming(),
      bookingsApi.mineAsProvider(),
      messagingApi.conversations(),
      providerInsightsApi.get(),
      providerAnalyticsApi.get(),
    ]);
    const list = (result: PromiseSettledResult<any[]>) => (result.status === 'fulfilled' ? result.value : []);
    if (insights.status === 'fulfilled') {
      setProfile({
        percent: insights.value?.profileStrength?.percent ?? 0,
        checklist: insights.value?.profileStrength?.checklist ?? [],
        advice: insights.value?.recommendedActions ?? [],
      });
    }
    setPermit(setup?.licences.find((licence) => licence.canSend && licence.status !== 'WAITING') ?? null);
    setData({
      requests: list(requests).filter((r) => requestStage(r) === 'new'),
      bookings: list(bookings).filter((b) => ACTIVE_BOOKING.includes(b.status)),
      conversations: list(conversations).filter((c) => c.unreadCount > 0),
      stats: stats.status === 'fulfilled' ? stats.value : null,
      partial: [requests, bookings, conversations].some((result) => result.status === 'rejected'),
    });
  }, [router]);

  useEffect(() => {
    void load();
  }, [load]);

  if (!data) {
    return (
      <main className="page-narrow py-6 md:py-10">
        <LoadingBlock label={tr('Loading…')} />
      </main>
    );
  }

  const { requests, bookings, conversations, stats, partial } = data;

  // One list, in the order the work should be done: new money first, then
  // people waiting for an answer, then jobs to move forward.
  const todo: Todo[] = [
    ...(permit
      ? [{
          id: 'permit',
          kind: tr('Permit for electrical work'),
          href: '/provider/permit',
          title: tr(permit.allowed ? 'Send your permit to keep your electrical services visible.' : 'Clients cannot see your electrical services.'),
          detail: permit.dueAt || permit.expiresAt ? `${tr(permit.dueAt ? 'Last day to send it:' : 'Valid until')} ${formats.date((permit.dueAt ?? permit.expiresAt)!)}` : '',
          action: tr('Send permit'),
        }]
      : []),
    ...requests.map((r) => ({
      id: r.id,
      kind: tr(needsNow(r) ? 'Needs someone now' : 'New request'),
      href: `/provider/requests/${r.id}`,
      title: formatServiceTitle(r.title),
      detail: [r.client?.user?.firstName, r.locationNote, r.preferredDate && formats.date(r.preferredDate)].filter(Boolean).join(' · '),
      action: tr('Send my price'),
    })),
    ...conversations.map((c) => {
      const client = c.participants?.find((p: any) => p.client)?.client?.user;
      return {
        id: c.id,
        kind: tr('New message'),
        href: `/messages/${c.id}`,
        title: client ? `${client.firstName ?? ''} ${client.lastName ?? ''}`.trim() : tr('Message'),
        detail: c.messages?.[0]?.body || c.serviceRequest?.title || '',
        action: tr('Reply'),
      };
    }),
    ...bookings.map((b) => ({
      id: b.id,
      kind: tr('Job'),
      href: `/bookings/${b.id}`,
      title: formatServiceTitle(b.serviceRequest?.title ?? b.serviceRequest?.service?.name),
      detail: [b.client?.user?.firstName, b.scheduledAt && formats.date(b.scheduledAt)].filter(Boolean).join(' · '),
      action: tr(b.status === 'ACCEPTED' ? 'Confirm the job' : b.status === 'CONFIRMED' ? 'Start the job' : 'Finish the job'),
    })),
  ];
  const shown = todo.slice(0, 6);

  return (
    <main className="page-workspace py-6 md:py-10">
      <PageHeader
        title={user?.firstName ? `${tr('Hello')}, ${user.firstName}` : tr('Hello')}
        actions={
          <Link href="/provider/offerings/new" className="btn-secondary">
            <Plus className="h-4 w-4" aria-hidden="true" />
            {tr('Add a service')}
          </Link>
        }
      />
      <AlertsCard
        className="mb-6"
        title={tr('Answer first, get more jobs')}
        body={tr('Get an alert the moment a client asks for your price, also when this page is closed.')}
      />

      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="min-w-0 space-y-8">
          <section aria-labelledby="todo-heading">
            <h2 id="todo-heading" className="section-title">
              {tr('Needs you now')} {todo.length > 0 && <span className="tabular font-normal text-ink-600">({todo.length})</span>}
            </h2>
            {partial && <ErrorState className="mt-4" title="Some information could not be loaded." onRetry={() => void load()} />}
            {todo.length === 0 && !partial && (
              <p className="surface-panel mt-4 p-5 text-md text-ink-800">{tr('Nothing is waiting. We will tell you when a client writes.')}</p>
            )}
            {todo.length > 0 && (
              <ul className="surface-card mt-4 divide-y divide-ink-200 overflow-hidden">
                {shown.map((item) => (
                  <li key={item.id}>
                    <Link href={item.href} className="flex flex-col gap-x-6 gap-y-2 px-5 py-4 hover:bg-ink-50 sm:flex-row sm:items-center">
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-medium text-ink-600">{item.kind}</span>
                        <span className="card-title mt-0.5 line-clamp-2">{item.title}</span>
                        {item.detail && <span className="mt-0.5 line-clamp-1 text-md text-ink-600">{item.detail}</span>}
                      </span>
                      <span className="flex shrink-0 items-center gap-1 text-md font-semibold text-brand-700">
                        {item.action}
                        <ChevronRight className="h-4 w-4" aria-hidden="true" />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            {todo.length > shown.length && (
              <p className="mt-3 flex flex-wrap gap-x-5">
                <Link href="/provider/requests" className="btn-link">{tr('All requests')}</Link>
                <Link href="/messages" className="btn-link">{tr('All messages')}</Link>
                <Link href="/bookings" className="btn-link">{tr('All bookings')}</Link>
              </p>
            )}
          </section>

          {stats && (
            <section aria-labelledby="stats-heading">
              <div className="flex items-baseline justify-between gap-4">
                <h2 id="stats-heading" className="section-title">{tr(stats.periodLabel)}</h2>
                <Link href="/provider/analytics" className="btn-link">{tr('Details')}</Link>
              </div>
              <dl className="surface-card mt-3 grid grid-cols-2 gap-px overflow-hidden bg-ink-200 sm:grid-cols-4">
                {[
                  [tr('Profile views'), stats.profileViews],
                  [tr('Requests'), stats.requests],
                  [tr('Offers sent'), stats.quotesSent],
                  [tr('Bookings'), stats.bookings],
                ].map(([label, value]) => (
                  <div key={label} className="flex flex-col-reverse bg-surface px-5 py-4">
                    <dt className="text-sm text-ink-600">{label}</dt>
                    <dd className="tabular font-display text-h1 text-ink-950">{formats.number(Number(value))}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )}

          <PlanNudge />
        </div>

        {profile && <ProfileStrength {...profile} />}
      </div>
    </main>
  );
}

interface Todo {
  id: string;
  kind: string;
  href: string;
  title: string;
  detail: string;
  action: string;
}
