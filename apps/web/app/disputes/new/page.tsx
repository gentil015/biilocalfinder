'use client';

import { useI18n } from '@/components/locale-provider';
import { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { AlertCircle } from 'lucide-react';
import { disputesApi, ApiError } from '@/lib/api';
import { PageHeader, Panel, LoadingBlock } from '@/components/ui/page';

const CATEGORIES = [
  { value: 'SERVICE_NOT_AS_DESCRIBED', label: 'Service not as described' },
  { value: 'NO_SHOW', label: 'No-show' },
  { value: 'DAMAGE_OR_LOSS', label: 'Damage or loss' },
  { value: 'UNPROFESSIONAL_CONDUCT', label: 'Unprofessional conduct' },
  { value: 'PAYMENT_DISAGREEMENT', label: 'Payment disagreement' },
  { value: 'OTHER', label: 'Something else' },
];

function NewDisputeContent() {
  const { translateMessage: tr } = useI18n();
  const router = useRouter();
  const searchParams = useSearchParams();
  const bookingId = searchParams.get('bookingId') ?? '';
  const [category, setCategory] = useState(CATEGORIES[0].value);
  const [reason, setReason] = useState('');
  const [details, setDetails] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    if (!bookingId) {
      setError('Missing booking reference');
      return;
    }
    if (reason.trim().length < 5) {
      setError('Give a short summary of the problem');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const dispute = await disputesApi.create({ bookingId, category, reason: reason.trim(), details: details.trim() || undefined });
      router.push(`/disputes/${dispute.id}`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not open this dispute');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="page-narrow py-6 md:py-10">
      <PageHeader
        title="Report a problem"
        description="The other person can answer, and our team reads both sides. We cannot move or return money."
      />

      {/* A dispute is always opened against a booking, so a link without one
          can't produce anything worth submitting. */}
      {!bookingId && (
        <div className="alert alert-info mb-4">
          
          {tr('Open the booking first and choose Report a problem there, so we know which job it is about.')}
        </div>
      )}

      <Panel>
        <div className="space-y-5">
          <div className="field">
            <label className="label" htmlFor="dispute-category">
              {tr('What is it about?')}
            </label>
            <select
              id="dispute-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              {CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {tr(c.label)}
                </option>
              ))}
            </select>
            
          </div>

          <div className="field">
            <label className="label" htmlFor="dispute-reason">
              {tr('What happened, in one line?')}
            </label>
            <input
              id="dispute-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              maxLength={200}
              placeholder={tr('e.g. The work was not finished')}
            />
            <p className="hint">
              {tr('The other person sees this first.')}
            </p>
          </div>

          <div className="field">
            <label className="label" htmlFor="dispute-details">
              {tr('Details')}{' '}<span className="font-normal text-ink-500">{tr('(optional)')}</span>
            </label>
            <textarea
              id="dispute-details"
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              maxLength={2000}
              rows={5}
              placeholder={tr('Dates, amounts, what was agreed, what happened instead')}
            />
            <p className="hint">{tr('You can add photos or PDF files on the next page.')}</p>
          </div>

          {error && (
            <p className="error-text" role="alert">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              {tr(error)}
            </p>
          )}

          <button
            type="button"
            onClick={submit}
            disabled={busy}
            className="btn-primary w-full"
          >
            {busy ? tr('Submitting…') : tr('Send report')}
          </button>
        </div>
      </Panel>
    </main>
  );
}

export default function NewDisputePage() {
  return (
    <Suspense
      fallback={
        <main className="page-narrow py-6 md:py-10">
          <LoadingBlock label="Opening the form…" />
        </main>
      }
    >
      <NewDisputeContent />
    </Suspense>
  );
}
