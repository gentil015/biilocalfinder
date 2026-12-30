'use client';

import { useI18n } from '@/components/locale-provider';
import { useEffect, useState } from 'react';
import Link from '@/components/link';
import { Plus } from 'lucide-react';
import { requestsApi, ApiError } from '@/lib/api';
import { JobRow, JobsTabs } from '@/components/jobs-tabs';
import { requestJourney } from '@/components/request-journey';
import { EmptyState, ErrorState, LoadingBlock, PageHeader } from '@/components/ui/page';
import { formatServiceTitle } from '@/lib/format';

export default function MyRequestsPage() {
  const { t, translateMessage } = useI18n();
  const [requests, setRequests] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    requestsApi
      .mine()
      .then((data) => !cancelled && setRequests(data))
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof ApiError ? err.message : t('requests.list.error'));
      })
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [t, reloadKey]);

  return (
    <main className="page-narrow py-6 md:py-10">
      <PageHeader
        title={translateMessage('My jobs')}
        actions={
          <Link href="/requests/new" className="btn-primary">
            <Plus className="h-4 w-4" aria-hidden="true" /> {t('requests.list.new')}
          </Link>
        }
      />

      <JobsTabs />

      {error ? (
        <ErrorState title={error} onRetry={() => setReloadKey((key) => key + 1)} />
      ) : loading ? (
        <LoadingBlock label={t('requests.list.loading')} />
      ) : requests.length === 0 ? (
        <EmptyState
          title={t('requests.list.emptyTitle')}
          body={t('requests.list.emptyBody')}
          action={
            <Link href="/requests/new" className="btn-primary">
              {t('requests.list.emptyAction')}
            </Link>
          }
        />
      ) : (
        <ul className="surface-card divide-y divide-ink-200 overflow-hidden">
          {requests.map((r) => {
            const journey = requestJourney(r, r.quotes ?? []);
            const offers = r.quotes?.length ?? 0;
            return (
              <JobRow
                key={r.id}
                href={`/requests/${r.id}`}
                title={formatServiceTitle(r.title)}
                state={t(journey.headline, journey.headlineValues)}
                waiting={journey.tone === 'warning'}
                detail={[
                  r.service?.name && formatServiceTitle(r.service.name),
                  offers > 0 && t(offers === 1 ? 'requests.list.oneQuote' : 'requests.list.quotes', { count: offers }),
                ]
                  .filter(Boolean)
                  .join(' · ')}
              />
            );
          })}
        </ul>
      )}
    </main>
  );
}
