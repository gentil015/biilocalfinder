'use client';

import { useCallback, useEffect, useState } from 'react';
import { MapPin, MessageCircle, Phone, Trash2 } from 'lucide-react';
import { JoinLinkMaker } from '@/components/join-link';
import { EmptyState, ErrorState, LoadingBlock, PageHeader } from '@/components/ui/page';
import { growthApi, type FindSomeoneRequest } from '@/lib/api';

const STATUS: Record<FindSomeoneRequest['status'], string> = { NEW: 'New', LOOKING: 'Looking', FOUND: 'Found someone', CLOSED: 'Closed' };

/** The businesses from Google Maps they want us to call. The website writes the links into the note. */
const businessLinks = (note: string | null) => note?.match(/https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=Google&query_place_id=[\w-]+/g) ?? [];

export default function AdminFindSomeonePage() {
  const [done, setDone] = useState(false);
  const [list, setList] = useState<FindSomeoneRequest[] | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(() => {
    setFailed(false);
    growthApi.peopleToFind(done).then(setList, () => setFailed(true));
  }, [done]);
  useEffect(() => {
    setList(null);
    load();
  }, [load]);

  const change = (action: Promise<unknown>) => action.then(load, () => setFailed(true));

  return (
    <main className="page-workspace py-6 md:py-8">
      <PageHeader title="People to find" description="These visitors found nobody and left their number. Find a person, then call them. The oldest is first." />
      <div className="mb-5 flex gap-2" role="group" aria-label="Show">
        {[false, true].map((value) => (
          <button key={String(value)} type="button" aria-pressed={done === value} onClick={() => setDone(value)} className={done === value ? 'chip-active' : 'chip-interactive'}>
            {value ? 'Finished' : 'Open'}
          </button>
        ))}
      </div>
      {failed && <ErrorState className="mb-5" title="Something did not work" onRetry={load} />}
      {!list && !failed && <LoadingBlock label="Loading…" />}
      {list?.length === 0 && <EmptyState title={done ? 'Nothing finished yet' : 'Nobody is waiting'} body="New ones come here, and you get a message." />}
      <ul className="space-y-4">
        {list?.map((item) => (
          <li key={item.id} className="surface-card p-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="wrap-anywhere text-lg font-semibold text-ink-950">{item.need}</p>
                <p className="text-md text-ink-700">{[item.place, item.name].filter(Boolean).join(' · ')}</p>
                <p className="text-sm text-ink-600">{new Date(item.createdAt).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</p>
              </div>
              <select aria-label={`Status: ${item.need}`} value={item.status} onChange={(event) => void change(growthApi.changePersonToFind(item.id, { status: event.target.value as FindSomeoneRequest['status'] }))} className="!w-auto">
                {Object.entries(STATUS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </div>
            <textarea
              rows={2}
              maxLength={1000}
              defaultValue={item.note ?? ''}
              aria-label={`Note: ${item.need}`}
              placeholder="Your note: who you called and what they said"
              onBlur={(event) => event.target.value.trim() !== (item.note ?? '') && void change(growthApi.changePersonToFind(item.id, { note: event.target.value.trim() }))}
              className="mt-4"
            />
            <div className="mt-3 flex flex-wrap gap-2">
              <a href={`tel:${item.phone}`} className="btn-primary"><Phone className="h-4 w-4" aria-hidden="true" />{item.phone}</a>
              <a href={`https://wa.me/${item.phone.replace(/\D/g, '')}`} target="_blank" rel="noreferrer" className="btn-secondary"><MessageCircle className="h-4 w-4" aria-hidden="true" />WhatsApp</a>
              {businessLinks(item.note).map((link, index, all) => (
                <a key={link} href={link} target="_blank" rel="noreferrer" className="btn-secondary"><MapPin className="h-4 w-4" aria-hidden="true" />Business to call{all.length > 1 ? ` ${index + 1}` : ''}</a>
              ))}
              <button type="button" className="btn-ghost" onClick={() => window.confirm('Delete this request and the phone number?') && void change(growthApi.removePersonToFind(item.id))}>
                <Trash2 className="h-4 w-4" aria-hidden="true" />Delete
              </button>
            </div>
          </li>
        ))}
      </ul>
      <JoinLinkMaker />
    </main>
  );
}
