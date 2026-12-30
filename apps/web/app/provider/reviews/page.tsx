'use client';

import { useI18n } from '@/components/locale-provider';
import { useCallback, useEffect, useState } from 'react';
import Link from '@/components/link';
import { Star, BadgeCheck } from 'lucide-react';
import { reviewsApi, ApiError } from '@/lib/api';
import { PastClientInvites } from '@/components/past-client-invites';
import { PageHeader, EmptyState, LoadingBlock, ErrorState } from '@/components/ui/page';
import { formatDisplayName } from '@/lib/format';

export default function ProviderReviewsPage() {
  const { translateMessage: tr } = useI18n();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [unansweredOnly, setUnansweredOnly] = useState(false);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const load = useCallback(
    () => {
      setLoadError(null);
      return reviewsApi
        .mine({ unanswered: unansweredOnly })
        .then(setData)
        .catch((err: unknown) =>
          setLoadError(err instanceof ApiError ? err.message : 'Could not load your reviews'),
        )
        .finally(() => setLoading(false));
    },
    [unansweredOnly],
  );

  useEffect(() => {
    setLoading(true);
    void load();
  }, [load]);

  async function respond(reviewId: string) {
    const text = (drafts[reviewId] ?? '').trim();
    if (text.length < 2) return;
    setBusyId(reviewId);
    setError(null);
    try {
      await reviewsApi.respond(reviewId, text);
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not send your response');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <main className="page-narrow py-6 md:py-10">
      <PageHeader
        title={tr("Your reviews")}
        description={
          data
            ? `${data.total} ${tr(data.total === 1 ? 'review' : 'reviews')}${data.unanswered > 0 ? `, ${data.unanswered} ${tr('without an answer')}` : ''}`
            : undefined
        }
        actions={
          <button
            onClick={() => setUnansweredOnly((v) => !v)}
            aria-pressed={unansweredOnly}
            className={unansweredOnly ? 'chip-active' : 'chip-interactive'}
          >
            {tr("Without an answer")}
          </button>
        }
      />

      <PastClientInvites />

      {loading && <LoadingBlock label={tr("Loading your reviews…")} />}

      {error && (
        <div className="alert alert-error mb-4">
          
          {tr(error)}
        </div>
      )}

      {loadError && (
        <ErrorState
          title={loadError}
          onRetry={() => {
            setLoading(true);
            void load();
          }}
        />
      )}

      {!loading && !error && !loadError && data?.items?.length === 0 && (
        <EmptyState
          icon={Star}
          title={tr("No reviews yet")}
          body={tr("Reviews appear here after clients complete a booking with you. Keep your services and availability up to date to get your first one.")}
          action={
            <Link href="/provider/availability" className="btn-secondary btn-sm">
              {tr('Check your availability')}
            </Link>
          }
        />
      )}

      <ul className="space-y-4">
        {data?.items?.map((r: any) => (
          <li key={r.id} className="surface-card p-4 sm:p-5">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
              <span className="text-sm font-semibold text-ink-900" title={formatDisplayName(r.reviewer.name)}>{formatDisplayName(r.reviewer.name)}</span>
              <span className="flex items-center gap-1 text-sm">
                <Star className="h-3.5 w-3.5 fill-rating-400 text-rating-400" aria-hidden="true" />
                <span className="font-semibold tabular text-ink-800">{r.rating}</span>
              </span>
              {r.verifiedBooking && (
                <span className="badge badge-success">
                  <BadgeCheck className="h-3 w-3" aria-hidden="true" />
                  {tr("Verified booking")}
                </span>
              )}
            </div>
            {r.comment && <p className="prose-copy wrap-anywhere mt-2">{r.comment}</p>}

            {r.providerResponse ? (
              <div className="mt-3 rounded-lg border-l-2 border-brand-300 bg-brand-50/60 p-3.5 text-sm">
                <p className="mb-1 text-xs font-semibold text-brand-700">{tr("Your response")}</p>
                <p className="wrap-anywhere text-ink-700">{r.providerResponse.text}</p>
              </div>
            ) : (
              <div className="mt-4 flex flex-col items-start gap-2">
                <textarea
                  rows={2}
                  value={drafts[r.id] ?? ''}
                  onChange={(e) => setDrafts((prev) => ({ ...prev, [r.id]: e.target.value }))}
                  placeholder={tr("Write an answer everyone can read")}
                  aria-label={`Respond to ${formatDisplayName(r.reviewer.name)}'s review`}
                />
                <button
                  onClick={() => respond(r.id)}
                  disabled={busyId === r.id}
                  className="btn-secondary"
                >
                  {tr(busyId === r.id ? 'Sending…' : 'Publish my answer')}
                </button>
              </div>
            )}
          </li>
        ))}
      </ul>
    </main>
  );
}