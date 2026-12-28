'use client';

import { useCallback, useEffect, useState } from 'react';
import { EmptyState, ErrorState, LoadingBlock, PageHeader } from '@/components/ui/page';
import { faultsApi, type Fault } from '@/lib/api';

const SOURCE = { WEB: 'Website', APP: 'Mobile app', API: 'Server' };
const when = (value: string) => new Date(value).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

export default function AdminFaultsPage() {
  const [fixed, setFixed] = useState(false);
  const [list, setList] = useState<Fault[] | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(() => {
    setFailed(false);
    faultsApi.list(fixed).then(setList, () => setFailed(true));
  }, [fixed]);
  useEffect(() => {
    setList(null);
    load();
  }, [load]);

  return (
    <main className="page-workspace py-6 md:py-8">
      <PageHeader title="Faults" description="What broke on the website, in the app and on the server. Copy one to your developer. A fault that comes back after “Fixed” opens again and you get a message." />
      <div className="mb-5 flex gap-2" role="group" aria-label="Show">
        {[false, true].map((value) => (
          <button key={String(value)} type="button" aria-pressed={fixed === value} onClick={() => setFixed(value)} className={fixed === value ? 'chip-active' : 'chip-interactive'}>
            {value ? 'Fixed' : 'Open'}
          </button>
        ))}
      </div>
      {failed && <ErrorState className="mb-5" title="Something did not work" onRetry={load} />}
      {!list && !failed && <LoadingBlock label="Loading…" />}
      {list?.length === 0 && <EmptyState title={fixed ? 'Nothing marked as fixed' : 'Nothing is broken'} body="New faults come here, and you get a message." />}
      <ul className="space-y-4">
        {list?.map((item) => (
          <li key={item.id} className="surface-card p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <p className="wrap-anywhere min-w-0 flex-1 font-semibold text-ink-950">{item.message}</p>
              <button type="button" className="btn-secondary btn-sm" onClick={() => void faultsApi.setFixed(item.id, !fixed).then(load, () => setFailed(true))}>
                {fixed ? 'Open again' : 'Fixed'}
              </button>
            </div>
            <p className="wrap-anywhere mt-1 text-sm text-ink-600">
              {[SOURCE[item.source], item.page, `${item.count} ${item.count === 1 ? 'time' : 'times'}`, `last ${when(item.lastAt)}`, `first ${when(item.firstAt)}`].filter(Boolean).join(' · ')}
            </p>
            {(item.stack || item.device) && (
              <details className="mt-3">
                <summary className="cursor-pointer text-sm font-semibold text-ink-800">Details for the developer</summary>
                <pre className="wrap-anywhere mt-2 max-h-72 overflow-auto whitespace-pre-wrap rounded-lg bg-ink-100 p-3 text-xs text-ink-800">{[item.device, item.stack].filter(Boolean).join('\n\n')}</pre>
              </details>
            )}
          </li>
        ))}
      </ul>
    </main>
  );
}
