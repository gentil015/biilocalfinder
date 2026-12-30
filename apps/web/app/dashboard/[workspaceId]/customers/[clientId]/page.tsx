'use client';

import { use, useCallback, useEffect, useState } from 'react';
import Link from '@/components/link';
import { MessageSquare, Phone, Star } from 'lucide-react';
import { ApiError } from '@/lib/api';
import { businessApi, type CustomerDetail } from '@/lib/business-api';
import { formatCurrency } from '@/lib/format';
import { bookingStatusLabel } from '@/components/booking-flow';
import { useI18n } from '@/components/locale-provider';
import { useAction } from '@/components/business/use-business';
import { ErrorState, LoadingBlock, PageHeader, Panel } from '@/components/ui/page';

export default function CustomerPage({ params }: { params: Promise<{ workspaceId: string; clientId: string }> }) {
  const { workspaceId, clientId } = use(params);
  const { translateMessage: tr, t, formats } = useI18n();
  const { busy, run, alert } = useAction();
  const [customer, setCustomer] = useState<CustomerDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState('');

  const load = useCallback(async () => {
    setError(null);
    try {
      setCustomer(await businessApi.customer(workspaceId, clientId));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'We could not load this customer.');
    }
  }, [workspaceId, clientId]);
  useEffect(() => void load(), [load]);

  async function addNote(event: React.FormEvent) {
    event.preventDefault();
    if (await run('note', () => businessApi.addNote(workspaceId, clientId, note))) {
      setNote('');
      await load();
    }
  }
  const back = { href: `/dashboard/${workspaceId}/customers`, label: 'All customers' };

  if (error) {
    return (
      <main className="page-narrow py-6 md:py-8">
        <PageHeader title="Customer" back={back} />
        <ErrorState title={error} onRetry={() => void load()} />
      </main>
    );
  }
  if (!customer) return <main className="page-narrow py-6 md:py-8"><LoadingBlock /></main>;

  return (
    <main className="page-narrow space-y-6 py-6 md:py-8">
      <PageHeader
        title={customer.name}
        back={back}
        actions={
          <>
            {customer.contact?.phone && (
              <a href={`tel:${customer.contact.phone.replace(/\s+/g, '')}`} className="btn-secondary">
                <Phone className="h-4 w-4" aria-hidden="true" />{customer.contact.phone}
              </a>
            )}
            {customer.conversationId && (
              <Link href={`/messages/${customer.conversationId}`} className="btn-primary">
                <MessageSquare className="h-4 w-4" aria-hidden="true" />{tr('Send a message')}
              </Link>
            )}
          </>
        }
      />
      {alert}
      <Panel title="Private notes" description="Only your team can read these. The client never sees them.">
        <form onSubmit={addNote} className="space-y-3">
          <textarea rows={2} required maxLength={1000} aria-label={tr('New note')} value={note} onChange={(e) => setNote(e.target.value)} placeholder={tr('e.g. Prefers mornings. The gate is blue.')} />
          <button className="btn-secondary" disabled={busy === 'note' || !note.trim()}>{tr('Add note')}</button>
        </form>
        {customer.notes.length > 0 && (
          <ul className="mt-4 divide-y divide-ink-200 border-t border-ink-200">
            {customer.notes.map((item) => (
              <li key={item.id} className="flex items-start justify-between gap-4 py-3">
                <div className="min-w-0">
                  <p className="wrap-anywhere whitespace-pre-line text-ink-900">{item.body}</p>
                  <p className="mt-0.5 text-sm text-ink-600">{item.author}, {formats.date(item.createdAt)}</p>
                </div>
                <button
                  type="button"
                  className="btn-ghost btn-sm shrink-0 !text-danger-700"
                  disabled={busy === item.id}
                  onClick={async () => {
                    if (await run(item.id, () => businessApi.deleteNote(workspaceId, item.id))) await load();
                  }}
                >
                  {tr('Delete')}
                </button>
              </li>
            ))}
          </ul>
        )}
      </Panel>
      <Panel title="Jobs with you" bodyClassName="p-0">
        <ul className="divide-y divide-ink-200">
          {customer.bookings.map((booking) => (
            <li key={booking.id}>
              <Link href={`/bookings/${booking.id}`} className="flex items-start justify-between gap-4 px-4 py-3.5 hover:bg-ink-50 sm:px-5">
                <span className="min-w-0">
                  <span className="block truncate font-semibold text-ink-950">{booking.title}</span>
                  <span className="block text-sm text-ink-600">{t(bookingStatusLabel(booking.status))}, {formats.date(booking.scheduledAt ?? booking.createdAt)}</span>
                  {booking.review && (
                    <span className="mt-0.5 flex items-center gap-1 text-sm text-ink-700">
                      <Star className="h-4 w-4 fill-rating-400 text-rating-400" aria-hidden="true" />{booking.review.rating} / 5
                    </span>
                  )}
                </span>
                <span className="tabular shrink-0 font-semibold text-ink-900">{formatCurrency(booking.agreedPrice, booking.currency)}</span>
              </Link>
            </li>
          ))}
        </ul>
      </Panel>
    </main>
  );
}
