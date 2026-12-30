'use client';

import { useEffect, useId, useState } from 'react';
import { Repeat } from 'lucide-react';
import Link from '@/components/link';
import { useI18n } from '@/components/locale-provider';
import { useMoneyLabel } from '@/components/pricing';
import { useConfirm } from '@/components/ui/confirm-dialog';
import { FieldLabel } from '@/components/ui/field-label';
import { ApiError, regularApi, type RegularBooking, type RegularEvery, type RegularRow } from '@/lib/api';
import { firstVisit, visitTime } from '@/lib/first-visit';
import { formatBusinessName, formatDisplayName } from '@/lib/format';

const EVERY: Record<RegularEvery, string> = { WEEK: 'Every week', TWO_WEEKS: 'Every 2 weeks', MONTH: 'Every month' };
const WHEN: Intl.DateTimeFormatOptions = { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'Africa/Kigali' };

/** The same work with the same person: ask for it, answer it, see the next visit, stop it. */
export function RegularCard({ booking, name, onChanged }: { booking: any; name: string; onChanged: () => void | Promise<void> }) {
  const { translateMessage: tr, formats } = useI18n();
  const money = useMoneyLabel();
  const { confirm, dialog } = useConfirm();
  const titleId = useId();
  const [open, setOpen] = useState(false);
  const [every, setEvery] = useState<RegularEvery>('WEEK');
  const [first, setFirst] = useState(() => firstVisit(booking.scheduledAt));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const regular: RegularBooking | null = booking.regular;
  const client = booking.viewerRole === 'CLIENT';
  const say = (text: string) => tr(text).replace('{name}', name);
  const running = regular && ['ASKED', 'ACTIVE'].includes(regular.status) ? regular : null;
  if (!running && !(client && booking.status === 'COMPLETED')) return null;

  async function run(work: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    try {
      await work();
      setOpen(false);
      await onChanged();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not send. Try again.');
    } finally {
      setBusy(false);
    }
  }
  async function stop(id: string) {
    const sure = await confirm({
      title: tr('Stop this regular booking?'),
      body: tr('No new visits will be booked, and planned visits are cancelled. The other person gets a message.'),
      confirmLabel: tr('Yes, stop it'),
      cancelLabel: tr('Keep it'),
      destructive: true,
    });
    if (sure) await run(() => regularApi.stop(id));
  }

  const problem = error && <p role="alert" className="error-text">{tr(error)}</p>;
  const heading = (text: string) => (
    <h2 id={titleId} className="card-title flex items-center gap-2">
      <Repeat className="h-5 w-5 shrink-0 text-ink-500" aria-hidden="true" />
      {say(text)}
    </h2>
  );

  if (!running) {
    return (
      <section className="surface-card mt-6 space-y-4 p-5" aria-labelledby={titleId}>
        {heading('Do you need {name} regularly?')}
        <p className="body-text">
          {say(regular?.status === 'DECLINED' ? '{name} could not come regularly last time. You can ask again with another day.' : 'Ask once. Then each visit is booked for you.')}
        </p>
        {!open ? (
          <button type="button" className="btn-secondary" onClick={() => setOpen(true)}>{tr('Plan regular visits')}</button>
        ) : (
          <form
            noValidate
            className="space-y-5"
            onSubmit={(event) => {
              event.preventDefault();
              if (!first.day || !first.time) return setError('Choose the first day and the time.');
              void run(() => regularApi.ask({ bookingId: booking.id, every, startAt: visitTime(first.day, first.time) }));
            }}
          >
            <fieldset>
              <legend className="label">{tr('How often?')}</legend>
              <div className="mt-2 flex flex-wrap gap-2">
                {(Object.keys(EVERY) as RegularEvery[]).map((value) => (
                  <button key={value} type="button" aria-pressed={every === value} onClick={() => setEvery(value)} className={every === value ? 'chip-active' : 'chip-interactive'}>
                    {tr(EVERY[value])}
                  </button>
                ))}
              </div>
            </fieldset>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="field">
                <FieldLabel htmlFor={`${titleId}-day`} label={tr('First day')} required />
                <input id={`${titleId}-day`} type="date" min={new Date().toLocaleDateString('en-CA')} value={first.day} onChange={(event) => setFirst({ ...first, day: event.target.value })} />
              </div>
              <div className="field">
                <FieldLabel htmlFor={`${titleId}-time`} label={tr('Start time')} required />
                <input id={`${titleId}-time`} type="time" value={first.time} onChange={(event) => setFirst({ ...first, time: event.target.value })} />
              </div>
            </div>
            <p className="hint">
              {tr('The price stays the same: {price} for each visit.').replace('{price}', money(booking.agreedPrice, booking.currency))} {say('{name} must say yes first.')}
            </p>
            {problem}
            <button className="btn-primary btn-lg w-full" disabled={busy} aria-busy={busy}>{busy ? tr('Sending…') : say('Ask {name}')}</button>
          </form>
        )}
      </section>
    );
  }

  const asked = running.status === 'ASKED';
  const answering = asked && !client;
  return (
    <section className="surface-card mt-6 space-y-3 p-5" aria-labelledby={titleId}>
      {dialog}
      {heading(answering ? 'Can you work for {name} regularly?' : asked ? 'Waiting for {name} to say yes' : 'Regular booking')}
      <dl className="grid gap-4 sm:grid-cols-2">
        <div>
          <dt className="text-sm text-ink-600">{tr(EVERY[running.every])}</dt>
          <dd className="mt-0.5 font-semibold text-ink-950">{money(running.price, running.currency)}</dd>
        </div>
        <div>
          <dt className="text-sm text-ink-600">{tr(asked ? 'First visit' : 'Next visit')}</dt>
          <dd className="mt-0.5 font-semibold text-ink-950">
            {running.nextBookingId && running.nextBookingId !== booking.id
              ? <Link href={`/bookings/${running.nextBookingId}`} className="text-link">{formats.date(running.nextAt, WHEN)}</Link>
              : formats.date(running.nextAt, WHEN)}
          </dd>
        </div>
      </dl>
      {!asked && <p className="hint">{tr('To skip one visit, cancel only that booking. The next ones stay.')}</p>}
      {answering && <p className="hint">{tr('Say yes once. Each visit is then booked for you, and you can stop at any time.')}</p>}
      {problem}
      {answering ? (
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-primary" disabled={busy} onClick={() => void run(() => regularApi.answer(running.id, true))}>{tr('Yes, I can')}</button>
          <button type="button" className="btn-secondary" disabled={busy} onClick={() => void run(() => regularApi.answer(running.id, false))}>{tr('No, I cannot')}</button>
        </div>
      ) : (
        <button type="button" className="btn-secondary" disabled={busy} onClick={() => void (asked ? run(() => regularApi.stop(running.id)) : stop(running.id))}>
          {tr(asked ? 'Take it back' : 'Stop regular visits')}
        </button>
      )}
    </section>
  );
}

/** Above the list of bookings: all regular work of this person. */
export function RegularList() {
  const { translateMessage: tr, formats } = useI18n();
  const [rows, setRows] = useState<RegularRow[]>([]);
  useEffect(() => {
    // The list of bookings works without it.
    regularApi.mine().then(setRows).catch(() => setRows([]));
  }, []);
  if (!rows.length) return null;
  return (
    <section className="mb-6" aria-labelledby="regular-heading">
      <h2 id="regular-heading" className="section-title mb-3">{tr('Regular bookings')}</h2>
      <ul className="surface-card divide-y divide-ink-200 overflow-hidden">
        {rows.map((row) => {
          const waiting = row.status === 'ASKED';
          const name = row.side === 'CLIENT' ? formatBusinessName(row.with) : formatDisplayName(row.with);
          return (
            <li key={row.id}>
              <Link href={`/bookings/${row.bookingId}`} className="flex items-center gap-3 px-4 py-4 hover:bg-ink-50 sm:px-5">
                <Repeat className="h-5 w-5 shrink-0 text-ink-500" aria-hidden="true" />
                <span className="min-w-0 flex-1">
                  <span className="card-title line-clamp-2">{name} · {tr(EVERY[row.every])}</span>
                  <span className={`mt-1 block text-md ${waiting && row.side === 'PROVIDER' ? 'font-semibold text-ink-950' : 'text-ink-700'}`}>
                    {waiting ? tr(row.side === 'PROVIDER' ? 'Waiting for your answer' : 'Waiting for their answer') : `${tr('Next visit')}: ${formats.date(row.nextAt, WHEN)}`}
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
