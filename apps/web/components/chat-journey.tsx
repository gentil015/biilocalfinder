'use client';

import { useEffect, useState } from 'react';
import { adminApi, type AdminChatJourney } from '@/lib/api';

const PERIODS = [7, 30, 90];
const STEPS = [
  { key: 'chats', label: 'Chats' },
  { key: 'quotes', label: 'Got a quote' },
  { key: 'bookings', label: 'Booked' },
  { key: 'completed', label: 'Completed' },
] as const;

/** For admins: where people stop between the first message and a finished job. */
export function ChatJourney() {
  const [days, setDays] = useState(30);
  const [journey, setJourney] = useState<AdminChatJourney | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let current = true;
    setFailed(false);
    adminApi
      .chatJourney(days)
      .then((result) => current && setJourney(result))
      .catch(() => current && setFailed(true));
    return () => {
      current = false;
    };
  }, [days]);

  return (
    <section aria-labelledby="journey-heading">
      <h2 id="journey-heading" className="section-title">From chat to finished job</h2>
      <p className="mt-1 text-sm text-ink-600">Chats that started in this period, and how far they came.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {PERIODS.map((period) => (
          <button key={period} type="button" aria-pressed={days === period} onClick={() => setDays(period)} className={days === period ? 'chip-active' : 'chip-interactive'}>
            {period} days
          </button>
        ))}
      </div>
      {failed ? (
        <p role="alert" className="error-text mt-3">Could not load these numbers. Open the page again.</p>
      ) : (
        <>
          <dl className="surface-card mt-3 grid grid-cols-2 gap-px overflow-hidden bg-ink-200 lg:grid-cols-4">
            {STEPS.map(({ key, label }) => (
              <div key={key} className="flex flex-col bg-surface px-5 py-4">
                <dt className="text-sm text-ink-600">{label}</dt>
                <dd className="tabular mt-1 font-display text-h1 text-ink-950">{journey ? journey[key] : '–'}</dd>
                <dd className="text-sm text-ink-600">
                  {key === 'chats' ? 'with at least one message' : journey?.chats ? `${Math.round((journey[key] / journey.chats) * 100)}% of chats` : 'of chats'}
                </dd>
              </div>
            ))}
          </dl>
          {!!journey?.confirmedLater && (
            <p className="mt-2 text-sm text-ink-600">
              Not counted above: {journey.confirmedLater} {journey.confirmedLater === 1 ? 'job' : 'jobs'} hired outside BII and confirmed later by both people.
            </p>
          )}
        </>
      )}
    </section>
  );
}
