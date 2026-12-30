'use client';

import { useI18n } from '@/components/locale-provider';
import { useEffect, useState } from 'react';
import Link from '@/components/link';
import { ArrowRight, Eye, Search, TrendingUp } from 'lucide-react';
import { providerAnalyticsApi, ProviderAnalyticsSummary } from '@/lib/api';
import { ErrorState, LoadingBlock, PageHeader, Panel } from '@/components/ui/page';
import { ProviderProfileNav } from '@/components/provider-profile-nav';

export default function ProviderAnalyticsPage() {
  const { translateMessage: tr } = useI18n();
  const [data, setData] = useState<ProviderAnalyticsSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    setLoading(true);
    providerAnalyticsApi
      .get()
      .then(setData)
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, [reloadKey]);

  if (loading)
    return (
      <main className="page-narrow py-6 md:py-10">
        <LoadingBlock label={tr("Loading analytics…")} />
      </main>
    );

  if (!data)
    return (
      <main className="page-narrow py-6 md:py-10">
        <ErrorState title="Couldn't load analytics." onRetry={() => setReloadKey((key) => key + 1)} />
      </main>
    );

  const funnel = [
    { label: 'Profile views', value: data.profileViews },
    { label: 'Service views', value: data.serviceViews },
    { label: 'Requests', value: data.requests },
    { label: 'Offers sent', value: data.quotesSent },
    { label: 'Bookings', value: data.bookings },
  ];
  const most = Math.max(1, ...funnel.map((step) => step.value));

  return (
    <main className="page-narrow py-6 md:py-10">
      <PageHeader title={tr("Results")} description={tr(data.periodLabel)} />

      <ProviderProfileNav className="mb-6" />

      {/* The path a client takes, so a drop shows which step to work on. */}
      <section className="surface-card mb-6 p-5" aria-labelledby="funnel-heading">
        <h2 id="funnel-heading" className="card-title">{tr('From view to job')}</h2>
        <dl className="mt-4 space-y-4">
          {funnel.map((step) => (
            <div key={step.label} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1.5">
              <dt className="text-md text-ink-800">{tr(step.label)}</dt>
              <dd className="tabular font-semibold text-ink-950">{step.value}</dd>
              <span className="col-span-2 h-2 rounded-sm bg-ink-100" aria-hidden="true">
                <span className="block h-full rounded-sm bg-brand-700" style={{ width: `${(step.value / most) * 100}%` }} />
              </span>
            </div>
          ))}
        </dl>
        <p className="mt-5 border-t border-ink-200 pt-4 text-md text-ink-700">
          {tr('Offers that became bookings')}: <span className="tabular font-semibold text-ink-950">{data.conversionRate}%</span>
        </p>
      </section>

      {data.profileViews === 0 && (
        <Panel
          className="mb-6"
          title={tr("Get your first views")}
          description={tr("Your numbers will fill in as clients find you. These are the quickest ways to get noticed.")}
        >
          <ul className="divide-y divide-ink-200">
            {[
              { href: '/provider/offerings/new', label: 'List a service clients can search for' },
              { href: '/provider/profile', label: 'Add a description and profile photo' },
              { href: '/provider/portfolio', label: 'Upload a few photos of past work' },
            ].map((item) => (
              <li key={item.href}>
                <Link href={item.href} className="group flex items-center gap-2.5 py-3 first:pt-0 last:pb-0">
                  <span className="min-w-0 flex-1 text-sm font-medium text-ink-700">{tr(item.label)}</span>
                  <ArrowRight
                    className="h-4 w-4 shrink-0 text-ink-300 group-hover:translate-x-0.5 group-hover:text-brand-600"
                    aria-hidden="true"
                  />
                </Link>
              </li>
            ))}
          </ul>
        </Panel>
      )}

      <Panel title={tr("Trending services")} description={tr("Which of your services are drawing the most attention.")} className="mb-6">
        <dl className="detail-list">
          <div className="detail-row">
            <dt className="flex items-center gap-2">
              <Search className="h-4 w-4 text-ink-400" aria-hidden="true" />
              <span className="detail-key">{tr("Top searched service")}</span>
            </dt>
            <dd className={`detail-value ${!data.topSearchedService ? 'font-medium text-ink-500' : ''}`}>
              {data.topSearchedService ? data.topSearchedService.serviceName : tr('Not enough data yet')}
            </dd>
          </div>
          <div className="detail-row">
            <dt className="flex items-center gap-2">
              <Eye className="h-4 w-4 text-ink-400" aria-hidden="true" />
              <span className="detail-key">{tr("Most viewed service")}</span>
            </dt>
            <dd className={`detail-value ${!data.mostViewedService ? 'font-medium text-ink-500' : ''}`}>
              {data.mostViewedService ? data.mostViewedService.serviceName : tr('Not enough data yet')}
            </dd>
          </div>
        </dl>
      </Panel>

      {data.profileViews > 0 && data.requests === 0 && (
        <div className="alert alert-warning">
          <TrendingUp className="h-4 w-4 shrink-0" aria-hidden="true" />
          {tr("People are viewing your profile but not contacting you — consider adding more portfolio photos.")}
        </div>
      )}
    </main>
  );
}