'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from '@/components/link';
import { Phone } from 'lucide-react';
import { EmptyState, ErrorState, LoadingBlock, PageHeader } from '@/components/ui/page';
import { pastClientsApi, type AdminPastClient } from '@/lib/api';

export default function AdminPastClientsPage() {
  const [decided, setDecided] = useState(false);
  const [list, setList] = useState<AdminPastClient[] | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(() => {
    setFailed(false);
    pastClientsApi.adminList(decided).then(setList, () => setFailed(true));
  }, [decided]);
  useEffect(() => {
    setList(null);
    load();
  }, [load]);

  const decide = (id: string, status: 'SHOWN' | 'REFUSED') => void pastClientsApi.decide(id, status).then(load, () => setFailed(true));

  return (
    <main className="page-workspace py-6 md:py-8">
      <PageHeader title="Past clients" description="People who say they hired a provider before BII LocalFinder. Call the number if you are not sure it is a real client. The words show on the provider’s page only after you say yes." />
      <div className="mb-5 flex gap-2" role="group" aria-label="Show">
        {[false, true].map((value) => (
          <button key={String(value)} type="button" aria-pressed={decided === value} onClick={() => setDecided(value)} className={decided === value ? 'chip-active' : 'chip-interactive'}>
            {value ? 'Decided' : 'To check'}
          </button>
        ))}
      </div>
      {failed && <ErrorState className="mb-5" title="Something did not work" onRetry={load} />}
      {!list && !failed && <LoadingBlock label="Loading…" />}
      {list?.length === 0 && <EmptyState title={decided ? 'Nothing decided yet' : 'Nothing to check'} body="New ones come here, and you get a message." />}
      <ul className="space-y-4">
        {list?.map((item) => (
          <li key={item.id} className="surface-card p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <p className="wrap-anywhere text-lg font-semibold text-ink-950">{item.name}</p>
              {item.status !== 'WAITING' && <span className={`badge ${item.status === 'SHOWN' ? 'badge-success' : 'badge-neutral'}`}>{item.status === 'SHOWN' ? 'On the page' : 'Refused'}</span>}
            </div>
            <p className="wrap-anywhere text-md text-ink-700">
              About <Link href={`/admin/users/${item.provider.userId}`} className="font-semibold underline underline-offset-4">{item.provider.businessName}</Link> · {item.work}
            </p>
            <p className="wrap-anywhere mt-3 max-w-prose whitespace-pre-line text-ink-800">{item.comment}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              {item.status === 'WAITING' && <button type="button" className="btn-primary" onClick={() => decide(item.id, 'SHOWN')}>Show on the page</button>}
              {item.status !== 'REFUSED' && (
                <button type="button" className="btn-secondary" onClick={() => window.confirm('Refuse this? The phone number is deleted and you cannot undo it.') && decide(item.id, 'REFUSED')}>
                  {item.status === 'SHOWN' ? 'Take off the page' : 'Refuse'}
                </button>
              )}
              {item.phone && <a href={`tel:${item.phone}`} className="btn-ghost"><Phone className="h-4 w-4" aria-hidden="true" />{item.phone}</a>}
            </div>
          </li>
        ))}
      </ul>
    </main>
  );
}
