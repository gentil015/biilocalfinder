'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { ErrorState, LoadingBlock, PageHeader } from '@/components/ui/page';
import { ApiError, priceGuideApi, type AdminGuideService, type GuideUnit } from '@/lib/api';

const UNITS: Record<GuideUnit, string> = { JOB: 'Whole job', HOUR: 'Hour', DAY: 'Day', MONTH: 'Month', PERSON: 'Person' };
const amount = (value: number) => value.toLocaleString('en');
const known = (label: string, found: AdminGuideService['asked']) =>
  found && `${label}: ${found.low === found.high ? amount(found.low) : `${amount(found.low)} to ${amount(found.high)}, middle ${amount(found.middle)}`} (${found.count})`;

function Row({ service, onSaved }: { service: AdminGuideService; onSaved: () => void }) {
  const { price } = service;
  const [form, setForm] = useState({ unit: price?.unit ?? ('JOB' as GuideUnit), low: price ? String(price.low) : '', high: price ? String(price.high) : '', withoutParts: price?.withoutParts ?? false });
  const [message, setMessage] = useState<{ bad: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const facts = [known('Providers ask', service.asked), known('Finished jobs', service.agreed)].filter(Boolean);

  async function run(action: () => Promise<unknown>, text: string) {
    setBusy(true);
    setMessage(null);
    try {
      await action();
      setMessage({ bad: false, text });
      onSaved();
    } catch (err) {
      setMessage({ bad: true, text: err instanceof ApiError ? err.message : 'Could not save. Try again.' });
    } finally {
      setBusy(false);
    }
  }

  function save(published: boolean) {
    const low = Number(form.low);
    const high = Number(form.high);
    if (!low || !high || low < 100 || high < low) return setMessage({ bad: true, text: 'Write both prices in RWF. The highest cannot be less than the lowest.' });
    void run(() => priceGuideApi.save(service.id, { unit: form.unit, low, high, withoutParts: form.withoutParts, published }), published ? 'Everyone can see it now.' : 'Saved. Only admins see it.');
  }

  return (
    <li className="py-5">
      <div className="flex flex-wrap items-baseline gap-x-3">
        <h3 className="card-title">{service.name}</h3>
        <span className={`text-sm font-semibold ${price?.published ? 'text-success-700' : 'text-ink-600'}`}>{price ? (price.published ? 'On the website' : 'Hidden') : 'No price yet'}</span>
      </div>
      <p className="text-sm text-ink-600">{facts.length ? facts.join(' · ') : 'No prices on the platform yet. Ask two or three providers.'}</p>
      <div className="mt-3 flex flex-wrap items-end gap-3">
        {(['low', 'high'] as const).map((key) => (
          <label key={key} className="block">
            <span className="label mb-1 block">{key === 'low' ? 'Lowest (RWF)' : 'Highest (RWF)'}</span>
            <input type="number" inputMode="numeric" min={100} value={form[key]} onChange={(event) => setForm({ ...form, [key]: event.target.value })} className="!w-36" aria-label={`${key === 'low' ? 'Lowest' : 'Highest'} price: ${service.name}`} />
          </label>
        ))}
        <label className="block">
          <span className="label mb-1 block">For each</span>
          <select value={form.unit} onChange={(event) => setForm({ ...form, unit: event.target.value as GuideUnit })} className="!w-auto" aria-label={`Unit: ${service.name}`}>
            {Object.entries(UNITS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <label className="flex min-h-11 items-center gap-2 text-md"><input type="checkbox" checked={form.withoutParts} onChange={(event) => setForm({ ...form, withoutParts: event.target.checked })} />Parts not included</label>
        <button type="button" disabled={busy} onClick={() => save(true)} className="btn-primary">{price?.published ? 'Save' : 'Show on the website'}</button>
        <button type="button" disabled={busy} onClick={() => save(false)} className="btn-secondary">{price?.published ? 'Hide' : 'Save hidden'}</button>
        {price && (
          <button type="button" disabled={busy} className="btn-ghost" onClick={() => window.confirm(`Delete the price of ${service.name}?`) && void run(async () => { await priceGuideApi.remove(service.id); setForm({ unit: 'JOB', low: '', high: '', withoutParts: false }); }, 'Deleted.')}>Delete</button>
        )}
      </div>
      {message && <p className={`mt-2 text-sm ${message.bad ? 'error-text' : 'text-success-700'}`} role={message.bad ? 'alert' : 'status'}>{message.text}</p>}
    </li>
  );
}

export default function AdminPriceGuidePage() {
  const [services, setServices] = useState<AdminGuideService[] | null>(null);
  const [failed, setFailed] = useState(false);
  const load = useCallback(() => {
    setFailed(false);
    priceGuideApi.list().then(setServices, () => setFailed(true));
  }, []);
  useEffect(() => load(), [load]);

  const groups = useMemo(() => {
    const found = new Map<string, AdminGuideService[]>();
    for (const service of services ?? []) found.set(service.category.name, [...(found.get(service.category.name) ?? []), service]);
    return [...found];
  }, [services]);
  const shown = services?.filter((service) => service.price?.published).length;

  return (
    <main className="page-workspace py-6 md:py-8">
      <PageHeader title="Price guide" description="What each service usually costs in Kigali. Write only prices you checked. Nobody sees a price before you press “Show on the website”." />
      {failed && <ErrorState className="mb-5" title="Something did not work" onRetry={load} />}
      {!services && !failed && <LoadingBlock label="Loading…" />}
      {services && <p className="mb-4 text-md text-ink-700">{shown} of {services.length} services have a price on the website.</p>}
      <div className="space-y-3">
        {groups.map(([name, rows]) => (
          <details key={name} className="surface-card px-5">
            <summary className="flex min-h-14 cursor-pointer items-center justify-between gap-4 font-semibold text-ink-950">
              {name}
              <span className="text-sm font-normal text-ink-600">{rows.filter((row) => row.price?.published).length} of {rows.length}</span>
            </summary>
            <ul className="divide-y divide-ink-200 border-t border-ink-200">{rows.map((service) => <Row key={service.id} service={service} onSaved={load} />)}</ul>
          </details>
        ))}
      </div>
    </main>
  );
}
