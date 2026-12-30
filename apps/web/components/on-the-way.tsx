'use client';

import { useEffect, useState } from 'react';
import { Check, Navigation, Phone } from 'lucide-react';
import { useI18n } from '@/components/locale-provider';
import { ApiError, bookingsApi } from '@/lib/api';
import { MINUTES, travelDay } from '@/lib/now';

/**
 * "I am on my way" and "I have arrived". The provider presses it; we never
 * follow a phone. The client's page looks again every half minute.
 */
export function OnTheWay({ booking, name, onChanged }: { booking: any; name: string; onChanged: () => Promise<void> | void }) {
  const { translateMessage: tr, formats } = useI18n();
  const [busy, setBusy] = useState(false);
  const [changing, setChanging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const provider = booking.viewerRole === 'PROVIDER';
  const waiting = !provider && booking.status === 'CONFIRMED' && !booking.arrivedAt && travelDay(booking.scheduledAt);

  useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(() => document.visibilityState === 'visible' && void onChanged(), 30_000);
    return () => clearInterval(timer);
  }, [waiting, onChanged]);

  if (booking.status !== 'CONFIRMED') return null;
  if (!booking.onTheWayAt && !booking.arrivedAt && (!provider || !travelDay(booking.scheduledAt))) return null;

  async function say(act: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    try {
      await act();
      setChanging(false);
      await onChanged();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not update booking');
    } finally {
      setBusy(false);
    }
  }

  const time = booking.arriveBy ? formats.date(booking.arriveBy, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'Africa/Kigali' }) : '';
  const choose = provider && !booking.arrivedAt && (!booking.onTheWayAt || changing);
  const [title, body] = booking.arrivedAt
    ? provider
      ? [tr('The client knows that you arrived'), tr('Press “Start job” when you begin.')]
      : [`${name} ${tr('has arrived')}`, tr('If you do not see them, call them.')]
    : booking.onTheWayAt
      ? provider
        ? [`${tr('The client expects you at about')} ${time}`, tr('Tell them when you are there.')]
        : [`${name} ${tr('is on the way')}`, `${tr('They should be there at about')} ${time}.`]
      : [tr('Going to the job?'), tr('Tell the client when you will be there. We do not follow your phone.')];

  return (
    <section className="mb-6 rounded-3xl bg-sun p-5 text-home-night" aria-labelledby="way-heading" aria-live="polite">
      <div className="flex gap-4">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-home-night text-white" aria-hidden="true">
          {booking.arrivedAt ? <Check className="h-6 w-6" /> : <Navigation className="h-6 w-6" />}
        </span>
        <div className="min-w-0">
          <h2 id="way-heading" className="wrap-anywhere font-display text-h2 !text-home-night">{title}</h2>
          <p className="mt-0.5 text-md">{body}</p>
        </div>
      </div>
      {choose && (
        <div className="mt-4">
          <p className="mb-2 text-md font-semibold">{tr('I am on my way. I will be there in:')}</p>
          <div className="flex flex-wrap gap-2">
            {MINUTES.map((minutes) => (
              <button key={minutes} type="button" disabled={busy} onClick={() => void say(() => bookingsApi.onTheWay(booking.id, minutes))} className="min-h-11 rounded-full bg-white px-4 font-semibold text-home-night disabled:opacity-60">
                {minutes} min
              </button>
            ))}
          </div>
        </div>
      )}
      {provider && booking.onTheWayAt && !booking.arrivedAt && !changing && (
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" disabled={busy} onClick={() => void say(() => bookingsApi.arrived(booking.id))} className="min-h-11 rounded-full bg-home-night px-5 font-semibold text-white disabled:opacity-60">
            {tr('I have arrived')}
          </button>
          <button type="button" disabled={busy} onClick={() => setChanging(true)} className="min-h-11 rounded-full px-4 font-semibold underline underline-offset-4">
            {tr('Change the time')}
          </button>
        </div>
      )}
      {!provider && booking.contact?.phone && (
        <a href={`tel:${booking.contact.phone.replace(/[^\d+]/g, '')}`} className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-full bg-home-night px-5 font-semibold !text-white">
          <Phone className="h-5 w-5" aria-hidden="true" />
          {tr('Call')}
        </a>
      )}
      {error && <p className="mt-3 font-semibold" role="alert">{tr(error)}</p>}
    </section>
  );
}
