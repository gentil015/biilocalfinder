'use client';

import { useCallback, useEffect, useState } from 'react';
import { ErrorState, LoadingBlock, Panel } from '@/components/ui/page';
import { growthApi, type AdvertResults as Results } from '@/lib/api';
import { SITE_URL } from '@/lib/seo';

const STEPS = [
  ['visitors', 'Visitors'],
  ['searched', 'Searched'],
  ['foundNobody', 'Found nobody'],
  ['askedUs', 'Asked us'],
  ['clients', 'New clients'],
  ['providers', 'New providers'],
  ['requests', 'Requests'],
  ['priced', 'Got a price'],
  ['booked', 'Booked'],
] as const;

/** What each advert brought, from the first visit to the booking. */
export function AdvertResults() {
  const [days, setDays] = useState(30);
  const [data, setData] = useState<Results | null>(null);
  const [failed, setFailed] = useState(false);
  const load = useCallback(() => {
    setFailed(false);
    growthApi.advertResults(days).then(setData, () => setFailed(true));
  }, [days]);
  useEffect(() => load(), [load]);

  return (
    <>
      <Panel
        title="What each advert brought"
        actions={
          <select aria-label="Period" value={days} onChange={(event) => setDays(Number(event.target.value))} className="!w-auto">
            {[7, 30, 90].map((value) => <option key={value} value={value}>{`Last ${value} days`}</option>)}
          </select>
        }
        className="mb-5"
      >
        {failed && <ErrorState title="We could not load the numbers" onRetry={load} />}
        {!data && !failed && <LoadingBlock label="Loading…" />}
        {data?.rows.length === 0 && <p className="text-md text-ink-600">No visits counted yet.</p>}
        {!!data?.rows.length && (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[56rem] text-md">
              <thead>
                <tr className="border-b border-ink-200 text-left text-sm text-ink-600">
                  <th scope="col" className="py-2 pr-4 font-semibold">Came from</th>
                  {STEPS.map(([key, label]) => <th key={key} scope="col" className="px-2 py-2 text-right font-semibold [overflow-wrap:normal] [word-break:normal]">{label}</th>)}
                </tr>
              </thead>
              <tbody>
                {data.rows.map((row) => (
                  <tr key={`${row.source}|${row.campaign}`} className="border-b border-ink-200 last:border-0">
                    <th scope="row" className="wrap-anywhere max-w-64 py-3 pr-4 text-left font-semibold text-ink-950">
                      {row.source ?? 'Typed the address or unknown'}
                      {row.campaign && <span className="block text-sm font-normal text-ink-600">{row.campaign}</span>}
                    </th>
                    {STEPS.map(([key]) => <td key={key} className={`tabular px-2 py-3 text-right ${row[key] ? 'text-ink-950' : 'text-ink-500'}`}>{row[key].toLocaleString()}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-3 text-sm text-ink-600">A visitor is one browser. Your own visits as admin are left out. Visits in the app are not counted.</p>
      </Panel>
      <div className="mb-5 grid items-start gap-5 lg:grid-cols-2">
        <Panel title="Searched, but we had nobody">
          {data?.missing.length ? (
            <ul className="divide-y divide-ink-200">
              {data.missing.map((item) => (
                <li key={item.words} className="flex justify-between gap-4 py-2.5 text-md">
                  <span className="wrap-anywhere text-ink-950">{item.words}</span>
                  <span className="tabular shrink-0 text-ink-600">{item.people} {item.people === 1 ? 'person' : 'people'}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-md text-ink-600">Nothing yet. This list shows which providers to look for first.</p>
          )}
        </Panel>
        <LinkMaker />
      </div>
    </>
  );
}

const PAGES = [
  ['/', 'Home'],
  ['/ideas', 'Ideas'],
  ['/search', 'Search'],
  ['/categories/photography', 'Photographers'],
  ['/categories/catering', 'Catering'],
  ['/categories/decoration', 'Decoration'],
  ['/join', 'Sign-up for providers'],
];
const PLACES = ['facebook', 'instagram', 'tiktok', 'whatsapp', 'google', 'poster'];

/** An address with a mark, so visits from this advert are counted apart. */
function LinkMaker() {
  const [page, setPage] = useState('/');
  const [source, setSource] = useState(PLACES[0]);
  const [name, setName] = useState('');
  const [copied, setCopied] = useState(false);
  const link = `${SITE_URL}${page}?${new URLSearchParams({ utm_source: source, utm_medium: 'advert', utm_campaign: name.trim().toLowerCase().replace(/\s+/g, '-') || 'advert' })}`;
  useEffect(() => setCopied(false), [link]);
  return (
    <Panel title="Make a link for an advert">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block"><span className="label mb-1.5 block">Page it opens</span>
          <select value={page} onChange={(event) => setPage(event.target.value)}>{PAGES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
        </label>
        <label className="block"><span className="label mb-1.5 block">Where you put it</span>
          <select value={source} onChange={(event) => setSource(event.target.value)}>{PLACES.map((value) => <option key={value}>{value}</option>)}</select>
        </label>
        <label className="block sm:col-span-2"><span className="label mb-1.5 block">Name of the advert</span>
          <input maxLength={60} placeholder="e.g. January weddings" value={name} onChange={(event) => setName(event.target.value)} />
        </label>
      </div>
      <p className="wrap-anywhere mt-4 rounded-xl bg-ink-100 p-3 text-sm text-ink-950">{link}</p>
      <button type="button" className="btn-primary mt-3" onClick={() => navigator.clipboard.writeText(link).then(() => setCopied(true), () => undefined)}>{copied ? 'Copied' : 'Copy the link'}</button>
    </Panel>
  );
}
