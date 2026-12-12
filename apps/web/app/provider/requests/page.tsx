'use client';

import { useI18n } from '@/components/locale-provider';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { AlertCircle, Inbox } from 'lucide-react';
import { requestsApi, ApiError } from '@/lib/api';
import { EmptyState, LoadingBlock, PageHeader } from '@/components/ui/page';

type RequestSection = 'new' | 'reviewing' | 'conversations' | 'confirmed' | 'completed';

const SECTIONS: RequestSection[] = ['new', 'reviewing', 'conversations', 'confirmed', 'completed'];

function sectionFor(request: any): RequestSection {
  const status = request?.status;
  const bookingStatus = request?.booking?.status;
  const quotes: any[] = request?.quotes ?? [];

  if (
    bookingStatus === 'COMPLETED' ||
    bookingStatus === 'CANCELLED' ||
    status === 'CANCELLED' ||
    status === 'EXPIRED'
  ) {
    return 'completed';
  }
  if (
    request?.booking ||
    status === 'ACCEPTED' ||
    status === 'BOOKED' ||
    quotes.some((q) => q.status === 'ACCEPTED')
  ) {
    return 'confirmed';
  }
  if (status === 'NEGOTIATING' || quotes.some((q) => q.status !== 'PENDING')) {
    return 'conversations';
  }
  if (status === 'QUOTED' || quotes.length > 0) {
    return 'reviewing';
  }
  return 'new';
}

export default function IncomingRequestsPage() {
  const { t, formats, translateMessage: tr } = useI18n();
  const [requests, setRequests] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [decliningId, setDecliningId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<{ id: string; message: string } | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    setLoading(true);
    setError(null);
    requestsApi
      .incoming()
      .then(setRequests)
      .catch((err: unknown) => setError(err instanceof ApiError ? err.message : t('provider.requests.error')))
      .finally(() => setLoading(false));
  }, [t, reloadKey]);

  async function decline(id: string) {
    if (decliningId) return;
    setDecliningId(id);
    setActionError(null);
    try {
      await requestsApi.decline(id);
      setRequests((current) => current.filter((r) => r.id !== id));
    } catch (err) {
      setActionError({ id, message: err instanceof ApiError ? err.message : t('requestActions.error') });
    } finally {
      setDecliningId(null);
    }
  }

  const grouped = SECTIONS.map((section) => ({
    section,
    items: requests.filter((r) => sectionFor(r) === section),
  }));

  return (
    <main className="page-narrow py-6 md:py-8">
      <PageHeader
        eyebrow={t('provider.requests.eyebrow')}
        title={t('provider.requests.title')}
        description={t('provider.requests.description')}
      />

      {loading && <LoadingBlock label={t('provider.requests.loading')} />}

      {error && (
        <div className="alert alert-error" role="alert">
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <div>
            <p>{error}</p>
            <button
              type="button"
              onClick={() => setReloadKey((key) => key + 1)}
              className="btn-secondary btn-sm mt-2"
            >
              {tr('Try again')}
            </button>
          </div>
        </div>
      )}

      {!loading && !error && requests.length === 0 && (
        <EmptyState
          icon={Inbox}
          title={t('provider.requests.emptyTitle')}
          body={t('provider.requests.emptyBody')}
        />
      )}

      {!loading &&
        !error &&
        grouped.map(({ section, items }) => (
          <section key={section} className="mt-8">
            <h2 className="mb-3 text-base font-bold text-ink-950">
              {t(`provider.requests.section.${section}` as const)}
            </h2>
            {items.length === 0 ? (
              <p className="rounded-xl border border-dashed border-ink-200 bg-ink-50 px-4 py-5 text-sm text-ink-500">
                {t(`provider.requests.section.${section}.empty` as const)}
              </p>
            ) : (
              <ul className="space-y-3">
                {items.map((r) => {
                  const location = r.locationNote?.trim() || r.location?.name || t('provider.requests.noLocation');
                  const requirement = r.description || r.additionalNotes || '';
                  const busy = decliningId === r.id;

                  return (
                    <li key={r.id} className="surface-card p-4 sm:p-5">
                      <Link href={`/provider/requests/${r.id}`} className="group block">
                        <h3 className="truncate text-sm font-bold text-ink-950 group-hover:text-brand-700">
                          {r.title}
                        </h3>
                        <dl className="mt-3 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
                          <div>
                            <dt className="text-xs font-semibold text-ink-400">
                              {t('provider.requests.service')}
                            </dt>
                            <dd className="font-medium text-ink-900">
                              {r.service?.name ?? t('provider.requests.noService')}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-xs font-semibold text-ink-400">
                              {t('provider.requests.date')}
                            </dt>
                            <dd className="font-medium text-ink-900">
                              {r.preferredDate ? formats.date(r.preferredDate) : t('provider.requests.noDate')}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-xs font-semibold text-ink-400">
                              {t('provider.requests.location')}
                            </dt>
                            <dd className="font-medium text-ink-900">{location}</dd>
                          </div>
                          <div className="sm:col-span-2">
                            <dt className="text-xs font-semibold text-ink-400">
                              {t('provider.requests.requirements')}
                            </dt>
                            <dd className="whitespace-pre-wrap text-ink-700">
                              {requirement || t('provider.requests.noDetails')}
                            </dd>
                          </div>
                        </dl>
                      </Link>
                      <div className="mt-4 flex flex-wrap gap-2 border-t border-ink-100 pt-4">
                        <Link href={`/provider/requests/${r.id}#quote`} className="btn-primary btn-sm">
                          {t('requestActions.accept')}
                        </Link>
                        <Link href="/messages" className="btn-secondary btn-sm">
                          {t('requestActions.discuss')}
                        </Link>
                        <button
                          type="button"
                          disabled={busy}
                          aria-busy={busy}
                          onClick={() => decline(r.id)}
                          className="btn-secondary btn-sm"
                        >
                          {busy ? t('requestActions.declining') : t('requestActions.cantHelp')}
                        </button>
                      </div>
                      {actionError && actionError.id === r.id && !busy && (
                        <p className="mt-2 text-xs font-medium text-danger-700" role="alert">
                          {actionError.message}
                        </p>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        ))}
    </main>
  );
}
