'use client';

import { useI18n } from '@/components/locale-provider';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Plus, ClipboardList, AlertCircle } from 'lucide-react';
import { requestsApi, ApiError } from '@/lib/api';
import { requestJourney } from '@/components/request-journey';
import { PageHeader, EmptyState, LoadingBlock } from '@/components/ui/page';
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
    <main className="page-narrow py-6 md:py-8">
      <PageHeader
        eyebrow={t('requests.list.eyebrow')}
        title={t('requests.list.title')}
        description={t('requests.list.description')}
        actions={
          <Link href="/requests/new" className="btn-primary">
            <Plus className="h-4 w-4" aria-hidden="true" /> {t('requests.list.new')}
          </Link>
        }
      />

      {loading && <LoadingBlock label={t('requests.list.loading')} />}

      {error && (
        <div className="alert alert-error" role="alert">
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="flex-1">{error}</span>
          <button
            type="button"
            onClick={() => setReloadKey((key) => key + 1)}
            className="shrink-0 rounded-lg border border-danger-200 bg-surface px-3 py-1.5 text-xs font-bold text-danger-700 transition hover:bg-danger-50"
          >
            {translateMessage('Try again')}
          </button>
        </div>
      )}

      {!loading && !error && requests.length === 0 && (
        <EmptyState
          icon={ClipboardList}
          title={t('requests.list.emptyTitle')}
          body={t('requests.list.emptyBody')}
          action={
            <Link href="/requests/new" className="btn-primary btn-sm">
              <Plus className="h-4 w-4" aria-hidden="true" /> {t('requests.list.emptyAction')}
            </Link>
          }
        />
      )}

      <ul className="space-y-3">
        {requests.map((r) => {
          const journey = requestJourney(r, r.quotes ?? []);
          const quoteCount = r.quotes?.length ?? 0;

          return (
            <li key={r.id}>
              <Link
                href={`/requests/${r.id}`}
                className="surface-card-interactive group flex items-start justify-between gap-4 p-4 sm:p-5"
              >
                <div className="min-w-0 flex-1">
                  <h3
                    className="truncate text-sm font-bold text-ink-950 group-hover:text-brand-700"
                    title={formatServiceTitle(r.title)}
                  >
                    {formatServiceTitle(r.title)}
                  </h3>
                  <p className="wrap-anywhere mt-1 line-clamp-2 text-sm text-ink-500">{r.description}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-semibold text-brand-700">
                      {t(journey.headline, journey.headlineValues)}
                    </span>
                    {quoteCount > 0 && (
                      <span className="chip py-0.5 text-2xs">
                        {quoteCount === 1
                          ? t('requests.list.oneQuote', { count: quoteCount })
                          : t('requests.list.quotes', { count: quoteCount })}
                      </span>
                    )}
                    {r.service?.name && (
                      <span className="font-medium text-ink-400" title={formatServiceTitle(r.service.name)}>
                        {formatServiceTitle(r.service.name)}
                      </span>
                    )}
                  </div>
                  <p className="wrap-anywhere mt-1 line-clamp-2 text-xs leading-relaxed text-ink-400">
                    {t(journey.next, journey.nextValues)}
                  </p>
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </main>
  );
}
