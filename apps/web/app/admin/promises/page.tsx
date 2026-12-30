'use client';

import Link from '@/components/link';
import { useCallback, useEffect, useState } from 'react';
import { Mail, Phone, Search } from 'lucide-react';
import { EmptyState, ErrorState, LoadingBlock, PageHeader } from '@/components/ui/page';
import { promiseApi, type AdminPromise } from '@/lib/api';

const STATUS: Record<AdminPromise['status'], string> = { NEW: 'New', WORKING: 'Looking for someone', HELPED: 'Helped', CLOSED: 'Closed' };
const REASON: Record<AdminPromise['reason'], string> = { NO_SHOW: 'The provider did not come', CANCELLED: 'The provider cancelled', BAD_WORK: 'The work is bad' };
const date = (value: string | null) => (value ? new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : 'no day');

function Person({ role, name, phone, email }: { role: string; name: string; phone: string | null; email: string | null }) {
  return (
    <div>
      <p className="text-sm text-ink-600">{role}</p>
      <p className="font-semibold text-ink-950">{name}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {phone && <a href={`tel:${phone}`} className="btn-secondary btn-sm"><Phone className="h-4 w-4" aria-hidden="true" />{phone}</a>}
        {email && <a href={`mailto:${email}`} className="btn-secondary btn-sm wrap-anywhere"><Mail className="h-4 w-4" aria-hidden="true" />{email}</a>}
      </div>
    </div>
  );
}

export default function AdminPromisesPage() {
  const [done, setDone] = useState(false);
  const [list, setList] = useState<AdminPromise[] | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(() => {
    setFailed(false);
    promiseApi.list(done).then(setList, () => setFailed(true));
  }, [done]);
  useEffect(() => {
    setList(null);
    load();
  }, [load]);

  const change = (id: string, data: Parameters<typeof promiseApi.change>[1]) => promiseApi.change(id, data).then(load, () => setFailed(true));

  return (
    <main className="page-workspace py-6 md:py-8">
      <PageHeader title="BII Promise" description="These clients had a problem with a job. Call both sides, then find another provider. The oldest is first." />
      <div className="mb-5 flex gap-2" role="group" aria-label="Show">
        {[false, true].map((value) => (
          <button key={String(value)} type="button" aria-pressed={done === value} onClick={() => setDone(value)} className={done === value ? 'chip-active' : 'chip-interactive'}>{value ? 'Finished' : 'Open'}</button>
        ))}
      </div>
      {failed && <ErrorState className="mb-5" title="Something did not work" onRetry={load} />}
      {!list && !failed && <LoadingBlock label="Loading…" />}
      {list?.length === 0 && <EmptyState title={done ? 'Nothing finished yet' : 'Nobody is waiting'} body="New ones come here, and you get a message." />}
      <ul className="space-y-4">
        {list?.map((item) => {
          const { client, provider, serviceRequest: job } = item.booking;
          return (
            <li key={item.id} className="surface-card p-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0">
                  <h2 className="text-lg font-semibold text-ink-950">{REASON[item.reason]}</h2>
                  <p className="text-md text-ink-700">{[job.service?.name ?? job.title, job.locationNote, date(item.booking.scheduledAt ?? job.preferredDate), `${Number(item.booking.agreedPrice).toLocaleString('en')} ${item.booking.currency}`].filter(Boolean).join(' · ')}</p>
                  <p className="text-sm text-ink-600">Asked on {new Date(item.createdAt).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</p>
                </div>
                <select aria-label={`Status: ${client.user.firstName}`} value={item.status} onChange={(event) => void change(item.id, { status: event.target.value as AdminPromise['status'] })} className="!w-auto">
                  {Object.entries(STATUS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </div>
              {item.note && <blockquote className="wrap-anywhere mt-3 border-l-2 border-ink-300 pl-3 text-md text-ink-800">{item.note}</blockquote>}
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <Person role="Client" name={`${client.user.firstName} ${client.user.lastName}`} phone={client.user.phone} email={client.user.email} />
                <Person role={item.timesForProvider > 1 ? `Provider, named ${item.timesForProvider} times` : 'Provider'} name={provider.businessName} phone={provider.user.phone} email={provider.user.email} />
              </div>
              <textarea
                rows={2}
                maxLength={1000}
                defaultValue={item.adminNote ?? ''}
                aria-label={`Note: ${client.user.firstName}`}
                placeholder="Your note: who you called and what they said"
                onBlur={(event) => event.target.value.trim() !== (item.adminNote ?? '') && void change(item.id, { adminNote: event.target.value.trim() })}
                className="mt-4"
              />
              {job.service && <Link href={`/search?serviceId=${job.service.id}`} target="_blank" className="btn-primary mt-3"><Search className="h-4 w-4" aria-hidden="true" />Find another provider</Link>}
            </li>
          );
        })}
      </ul>
    </main>
  );
}
