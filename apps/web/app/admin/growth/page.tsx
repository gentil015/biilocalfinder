'use client';

import { useCallback, useEffect, useState } from 'react';
import { AdvertResults } from '@/components/advert-results';
import { API_URL } from '@/lib/api';
import { ErrorState, LoadingBlock, PageHeader, Panel, StatCard } from '@/components/ui/page';

interface CountRow {
  name?: string;
  countryCode?: string | null;
  _count?: { _all?: number };
}

interface GrowthSummary {
  total?: number;
  byName?: CountRow[];
  byCountry?: CountRow[];
}

const LAUNCH_STEPS = [
  'Choose a city where people joined the waiting list.',
  'Keep the region on “waitlist” while you collect providers.',
  'Get 5 to 10 verified providers for one service in that city.',
  'Ask a developer to set the region to “live” and release it.',
  'Watch the numbers on this page for the first weeks.',
];

export default function AdminGrowthPage() {
  const [data, setData] = useState<GrowthSummary | null>(null);
  const [error, setError] = useState(false);

  const load = useCallback(async () => {
    setError(false);
    try {
      const response = await fetch(`${API_URL}/api/analytics-events/admin/summary?days=30`, { credentials: 'include' });
      if (!response.ok) throw new Error(String(response.status));
      setData(await response.json());
    } catch {
      setError(true);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <main className="page-workspace py-6 md:py-8">
      <PageHeader title="Growth" description="What visitors did in the last 30 days, and where they came from." />
      <AdvertResults />
      {error && <ErrorState title="We could not load the numbers" onRetry={() => void load()} />}
      {!data && !error && <LoadingBlock label="Loading growth numbers…" />}
      {data && (
        <>
          <section className="stat-strip" aria-label="Last 30 days">
            <StatCard label="Recorded actions" value={(data.total ?? 0).toLocaleString()} />
            <StatCard label="Live region" value="Rwanda" sub="Other countries join a waiting list" />
          </section>
          <div className="grid items-start gap-5 lg:grid-cols-2">
            <CountList title="Actions" rows={(data.byName ?? []).map((row) => [humanise(row.name ?? 'Unknown'), row._count?._all ?? 0])} empty="No actions recorded yet." />
            <CountList title="Countries" rows={(data.byCountry ?? []).map((row) => [row.countryCode || 'Unknown', row._count?._all ?? 0])} empty="No country recorded yet." />
          </div>
        </>
      )}
      <Panel title="Opening a new city" className="mt-5">
        <ol className="max-w-prose list-decimal space-y-2 pl-5 text-md text-ink-700">
          {LAUNCH_STEPS.map((step) => <li key={step}>{step}</li>)}
        </ol>
      </Panel>
    </main>
  );
}

function humanise(name: string) {
  const text = name.replace(/[_.]/g, ' ').toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function CountList({ title, rows, empty }: { title: string; rows: [string, number][]; empty: string }) {
  const most = Math.max(1, ...rows.map(([, count]) => count));
  return (
    <Panel title={title}>
      {rows.length === 0 ? (
        <p className="text-md text-ink-600">{empty}</p>
      ) : (
        <ul className="space-y-4">
          {rows.map(([label, count], index) => (
            <li key={`${label}-${index}`}>
              <span className="flex justify-between gap-4 text-md">
                <span className="wrap-anywhere text-ink-700">{label}</span>
                <span className="tabular font-semibold text-ink-950">{count.toLocaleString()}</span>
              </span>
              <span className="mt-1.5 block h-2 rounded-sm bg-ink-100" aria-hidden="true">
                <span className="block h-full rounded-sm bg-brand-700" style={{ width: `${(count / most) * 100}%` }} />
              </span>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
