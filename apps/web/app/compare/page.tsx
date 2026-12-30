'use client';

import { useI18n } from '@/components/locale-provider';
import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from '@/components/link';
import { Check, Star } from 'lucide-react';
import { providersApi, ApiError } from '@/lib/api';
import { VerificationLabel } from '@/components/verification-badge';
import { Avatar } from '@/components/ui/avatar';
import { EmptyState, ErrorState, PageHeader } from '@/components/ui/page';
import { useCurrency } from '@/components/currency-provider';
import { AvailabilityBadge } from '@/components/availability-badge';
import { formatAddress, formatBusinessName } from '@/lib/format';

interface Row {
  key: string;
  label: string;
  /** Which way is better; null when more is not simply better. */
  better: 'higher' | 'lower' | null;
  render: (p: any) => React.ReactNode;
  value: (p: any) => number | null;
}

function useRows(): Row[] {
  const { translateMessage: tr } = useI18n();
  const { formatMoney } = useCurrency();
  const none = (text: string) => <span className="text-ink-600">{tr(text)}</span>;
  return [
    {
      key: 'price',
      label: tr('Price from'),
      better: 'lower',
      render: (p) => (p.startingPrice != null ? formatMoney(p.startingPrice, p.currency) : none('Ask for a price')),
      value: (p) => (p.startingPrice != null ? Number(p.startingPrice) : null),
    },
    {
      key: 'rating',
      label: tr('Reviews'),
      better: 'higher',
      render: (p) =>
        Number(p.reviewCount) > 0 ? (
          <span className="inline-flex flex-wrap items-center gap-1">
            <Star className="h-4 w-4 fill-rating-400 text-rating-400" aria-hidden="true" />
            {Number(p.rating).toFixed(1)}
            <span className="font-normal text-ink-600">({p.reviewCount})</span>
          </span>
        ) : (
          none('No reviews yet')
        ),
      value: (p) => (Number(p.reviewCount) > 0 ? Number(p.rating) : null),
    },
    {
      key: 'completedJobs',
      label: tr('Finished jobs here'),
      better: 'higher',
      render: (p) => String(p.completedJobCount ?? 0),
      value: (p) => Number(p.completedJobCount ?? 0),
    },
    {
      key: 'responseRate',
      label: tr('Requests answered'),
      better: 'higher',
      render: (p) =>
        p.responseRateSummary
          ? `${p.responseRateSummary.percentage}% (${p.responseRateSummary.answeredRequests}/${p.responseRateSummary.totalRequests})`
          : none('No requests yet'),
      value: (p) => (p.responseRateSummary ? Number(p.responseRateSummary.percentage) : null),
    },
    {
      key: 'experience',
      label: tr('Years of experience'),
      better: 'higher',
      render: (p) => (p.yearsOfExperience != null ? String(p.yearsOfExperience) : none('Not given')),
      value: (p) => (p.yearsOfExperience != null ? Number(p.yearsOfExperience) : null),
    },
    {
      key: 'verified',
      label: tr('Checked by us'),
      better: null,
      render: (p) =>
        p.verificationStatus === 'VERIFIED' || p.adminVerified ? (
          <VerificationLabel status={p.verificationStatus} businessVerified={p.businessVerified} adminVerified={p.adminVerified} short />
        ) : (
          none('Not yet')
        ),
      value: () => null,
    },
    {
      key: 'availability',
      label: tr('Available'),
      better: null,
      render: (p) => <AvailabilityBadge availability={p.availability} />,
      value: () => null,
    },
  ];
}

/** Index of the provider that wins a row, so the table can highlight it. */
function bestIndex(row: Row, providers: any[]): number | null {
  if (!row.better) return null;
  const scored = providers
    .map((p, i) => ({ i, v: row.value(p) }))
    .filter((entry): entry is { i: number; v: number } => entry.v != null);
  if (scored.length < 2) return null;
  const target = row.better === 'higher' ? Math.max(...scored.map((s) => s.v)) : Math.min(...scored.map((s) => s.v));
  const winners = scored.filter((s) => s.v === target);
  // A tie isn't a win — highlighting both defeats the purpose.
  return winners.length === 1 ? winners[0].i : null;
}

function CompareContent() {
  const { translateMessage: tr } = useI18n();
  const rows = useRows();
  const searchParams = useSearchParams();
  const ids = (searchParams.get('ids') ?? '').split(',').filter(Boolean);
  const [providers, setProviders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (ids.length < 2) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    providersApi
      .compare(ids)
      .then(setProviders)
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Could not load these providers'))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ids.join(','), reloadKey]);

  if (ids.length < 2) {
    return (
      <main className="page-narrow py-6 md:py-10">
        <PageHeader title="Compare providers" />
        <EmptyState
          title="Choose two or three providers"
          body="Tick Compare on the providers you like in search. Their prices, reviews and finished jobs appear here side by side."
          action={<Link href="/search" className="btn-primary">{tr('Find providers')}</Link>}
        />
      </main>
    );
  }

  if (loading || error) {
    return (
      <main className="page-workspace py-6 md:py-10">
        <PageHeader title="Compare providers" back={{ href: '/search', label: 'Back to search' }} />
        {error ? (
          <ErrorState title={error} onRetry={() => setReloadKey((key) => key + 1)} />
        ) : (
          <div className="space-y-3" role="status" aria-label={tr('Loading providers')}>
            {[1, 2, 3, 4, 5, 6].map((i) => <div key={i} className="skeleton h-14 w-full" />)}
          </div>
        )}
      </main>
    );
  }

  const columns = { gridTemplateColumns: `repeat(${providers.length}, minmax(0, 1fr))` };

  return (
    <main className="page-workspace py-6 md:py-10">
      <PageHeader title="Compare providers" description="The best figure in each row is marked." back={{ href: '/search', label: 'Back to search' }} />

      {/* The question sits above its answers, so two or three providers fit
          side by side on a small phone too. */}
      <div role="table" aria-label={tr('Compare providers')} className="surface-card">
        <div role="row" className="sticky top-14 z-10 grid gap-x-2 sm:gap-x-4 rounded-t-xl border-b border-ink-200 bg-surface px-4 py-4 sm:px-5 md:top-16" style={columns}>
          {providers.map((p) => (
            <div key={p.id} role="columnheader" className="min-w-0">
              <Link href={`/providers/${p.id}`} className="block">
                <Avatar src={p.avatarUrl} name={formatBusinessName(p.businessName)} className="h-12 w-12 text-base" />
                <span className="mt-2 line-clamp-2 font-display font-semibold leading-tight text-ink-950 hover:underline sm:text-h3">{formatBusinessName(p.businessName)}</span>
                {p.city && <span className="mt-0.5 block text-sm text-ink-600">{formatAddress(p.city)}</span>}
              </Link>
            </div>
          ))}
        </div>
        {rows.map((row) => {
          const best = bestIndex(row, providers);
          return (
            <div key={row.key} role="row" className="border-b border-ink-200 px-4 py-3.5 last:border-b-0 sm:px-5">
              <p role="rowheader" className="text-sm text-ink-600">{row.label}</p>
              <div role="presentation" className="mt-1 grid gap-x-2 sm:gap-x-4" style={columns}>
                {providers.map((p, index) => (
                  <div key={p.id} role="cell" className="tabular min-w-0 text-sm sm:text-md font-semibold text-ink-950">
                    {row.render(p)}
                    {index === best && (
                      <span className="mt-0.5 flex items-center gap-1 text-sm font-semibold text-brand-700">
                        <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                        {tr('Best')}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          );
        })}
        <div role="row" className="grid gap-x-2 sm:gap-x-4 border-t border-ink-200 px-4 py-4 sm:px-5" style={columns}>
          {providers.map((p) => (
            <div key={p.id} role="cell">
              <Link href={`/requests/new?providerId=${p.id}`} aria-label={`${tr('Ask for a price')}: ${formatBusinessName(p.businessName)}`} className="btn-primary w-full !whitespace-normal !px-2 text-center text-sm leading-tight sm:text-md">
                {tr('Ask for a price')}
              </Link>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}

export default function ComparePage() {
  return (
    <Suspense fallback={null}>
      <CompareContent />
    </Suspense>
  );
}
