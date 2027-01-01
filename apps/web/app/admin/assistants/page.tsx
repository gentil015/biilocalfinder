'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from '@/components/link';
import { EmptyState, ErrorState, LoadingBlock, PageHeader, Panel, StatCard } from '@/components/ui/page';
import { adminAssistantsApi, type AssistantOverview } from '@/lib/api';
import { assistantName } from '@/lib/assistant-name';

const english = (text: string) => text;
const day = (value: string) => new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

export default function AdminAssistantsPage() {
  const [data, setData] = useState<AssistantOverview | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(() => {
    setFailed(false);
    adminAssistantsApi.overview().then(setData, () => setFailed(true));
  }, []);
  useEffect(load, [load]);

  const problems = data?.tools.reduce((sum, tool) => sum + tool.failed, 0) ?? 0;

  return (
    <main className="page-workspace space-y-6 py-6 md:py-8">
      <PageHeader title="AI assistants" description="Customers who use BII LocalFinder from Claude or another assistant. What they asked is not kept." />
      {failed && <ErrorState title="Something did not work" onRetry={load} />}
      {!data && !failed && <LoadingBlock label="Loading…" />}
      {data && (
        <>
          <section className="stat-strip" aria-label="Overview">
            <StatCard
              label="Connected now"
              value={data.connected.reduce((sum, one) => sum + one.customers, 0).toLocaleString()}
              sub={data.connected.map((one) => `${assistantName(one.name, english)}: ${one.customers}`).join(' · ') || 'Nobody yet'}
            />
            <StatCard label={`Requests in ${data.days} days`} value={data.requests.toLocaleString()} sub={`${data.bookings} became a booking`} />
            <StatCard label="Cancelled by assistant" value={data.cancelled.toLocaleString()} />
            <StatCard label="Calls that broke" value={problems.toLocaleString()} tone={problems > 0 ? 'warning' : 'neutral'} />
          </section>

          <Panel title={`What assistants used in ${data.days} days`}>
            {data.tools.length === 0 ? (
              <p className="text-md text-ink-600">Nothing yet.</p>
            ) : (
              <ul className="divide-y divide-ink-200">
                {data.tools.map((tool) => (
                  <li key={tool.tool} className="flex flex-wrap items-baseline justify-between gap-x-4 py-2.5">
                    <span className="wrap-anywhere font-semibold text-ink-900">{tool.tool.replace(/_/g, ' ')}</span>
                    <span className="tabular text-sm text-ink-600">
                      {[`${tool.calls.toLocaleString()} ${tool.calls === 1 ? 'call' : 'calls'}`, tool.refused && `${tool.refused} refused`, tool.failed && `${tool.failed} broke`].filter(Boolean).join(' · ')}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel title="Connected customers">
            {data.latest.length === 0 ? (
              <EmptyState title="Nobody is connected" body="Customers appear here after they connect an assistant." />
            ) : (
              <ul className="divide-y divide-ink-200">
                {data.latest.map((item) => (
                  <li key={item.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
                    <div className="min-w-0 flex-1">
                      <Link href={`/admin/users/${item.user.id}`} className="text-link">{`${item.user.firstName} ${item.user.lastName}`.trim()}</Link>
                      <p className="text-sm text-ink-600">
                        {[
                          assistantName(item.name, english),
                          item.scopes.includes('bookings:write') ? 'can ask for prices and cancel' : 'can only read',
                          `since ${day(item.createdAt)}`,
                          item.lastUsedAt && `last used ${day(item.lastUsedAt)}`,
                        ].filter(Boolean).join(' · ')}
                      </p>
                    </div>
                    <button
                      type="button"
                      className="btn-secondary btn-sm"
                      onClick={() => void adminAssistantsApi.end(item.id).then(load, () => setFailed(true))}
                    >
                      End connection
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </>
      )}
    </main>
  );
}
