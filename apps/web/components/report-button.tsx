'use client';

import { useId, useState } from 'react';
import { Flag } from 'lucide-react';
import { reportsApi, trustReportsApi, ApiError } from '@/lib/api';
import { useAuth } from '@/components/auth-provider';
import { useI18n } from '@/components/locale-provider';
import { Sheet } from '@/components/ui/sheet';

const CATEGORY_LABELS: Record<string, string> = {
  FRAUD_OR_SCAM: 'Fraud or scam',
  FAKE_LISTING: 'Fake listing',
  IMPERSONATION: 'Impersonation',
  MISLEADING_PRICE: 'Misleading price',
  INAPPROPRIATE_CONTENT: 'Inappropriate content',
  HARASSMENT: 'Harassment',
  FAKE_REVIEW: 'Fake review',
  OTHER: 'Something else',
};

const PROVIDER_REPORT_CATEGORIES: Record<string, string> = {
  FAKE_PROVIDER_IDENTITY: 'Fake provider identity',
  SUSPICIOUS_PROVIDER_BEHAVIOR: 'Suspicious provider behavior',
  MISLEADING_SERVICE_INFO: 'Misleading service information',
  SUSPECTED_SCAM: 'Suspected scam',
  IMPERSONATION: 'Impersonation',
  OTHER: 'Other',
};

const PROVIDER_REPORT_CATEGORY_MAP: Record<string, string> = {
  FAKE_PROVIDER_IDENTITY: 'FAKE_PROVIDER_IDENTITY',
  SUSPICIOUS_PROVIDER_BEHAVIOR: 'SUSPICIOUS_PROVIDER_BEHAVIOR',
  MISLEADING_SERVICE_INFO: 'MISLEADING_SERVICE_INFO',
  SUSPECTED_SCAM: 'SUSPECTED_SCAM',
  IMPERSONATION: 'IMPERSONATION',
  OTHER: 'OTHER',
};

export function ReportButton({
  targetType,
  targetId,
  label = 'Report',
  className = 'btn-ghost !px-2 !font-medium !text-ink-600',
}: {
  targetType: 'USER' | 'PROVIDER' | 'MESSAGE' | 'BOOKING' | 'REVIEW' | 'SERVICE_OFFERING';
  targetId: string;
  label?: string;
  className?: string;
}) {
  // Session state from context rather than isLoggedIn(): the latter reads
  // localStorage, which differs between the server render and the client's
  // first render and so caused a hydration mismatch on this button.
  const { user, loading } = useAuth();
  const { translateMessage: tr } = useI18n();
  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState('OTHER');
  const [reason, setReason] = useState('');
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const categoryFieldId = useId();
  const reasonId = useId();
  const detailsId = useId();

  if (loading || !user) return null;

  async function submit() {
    if (reason.trim().length < 3) {
      setError('Tell us a little more about the issue');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      if (targetType === 'PROVIDER') {
        const description = [reason.trim(), details.trim()].filter(Boolean).join('\n\n');
        if (description.length < 20) {
          setError('Please add at least 20 characters describing the issue');
          setSubmitting(false);
          return;
        }
        await trustReportsApi.reportProvider(targetId, {
          category: PROVIDER_REPORT_CATEGORY_MAP[category] ?? 'OTHER',
          description,
        });
      } else {
        await reportsApi.create({ targetType, targetId, category, reason: reason.trim(), details: details.trim() || undefined });
      }
      setDone(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not submit your report');
    } finally {
      setSubmitting(false);
    }
  }

  function close() {
    setOpen(false);
    if (!done) return;
    setDone(false);
    setReason('');
    setDetails('');
  }

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={className}>
        <Flag className="h-4 w-4" aria-hidden="true" /> {tr(label)}
      </button>

      {open && (
        <Sheet
          title={tr(label === 'Report' ? 'Report a problem' : label)}
          onClose={close}
          footer={
            done ? (
              <button type="button" onClick={close} className="btn-primary w-full">
                {tr('Close')}
              </button>
            ) : (
              <button type="button" onClick={submit} disabled={submitting} aria-busy={submitting} className="btn-danger w-full">
                {submitting ? tr('Sending…') : tr('Send report')}
              </button>
            )
          }
        >
          {done ? (
            <p className="alert alert-success" role="status">
              {tr('Thank you. Our team will look at it.')}
            </p>
          ) : (
            <div className="space-y-4">
              <div className="field">
                <label htmlFor={categoryFieldId} className="label">{tr('What is wrong?')}</label>
                <select id={categoryFieldId} value={category} onChange={(e) => setCategory(e.target.value)}>
                  {Object.entries(targetType === 'PROVIDER' ? PROVIDER_REPORT_CATEGORIES : CATEGORY_LABELS).map(([value, text]) => (
                    <option key={value} value={value}>
                      {tr(text)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor={reasonId} className="label">{tr('What happened?')}</label>
                <input id={reasonId} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={200} />
              </div>
              <div className="field">
                <label htmlFor={detailsId} className="label">
                  {tr('More details')} <span className="font-normal text-ink-600">{tr('(optional)')}</span>
                </label>
                <textarea id={detailsId} value={details} onChange={(e) => setDetails(e.target.value)} maxLength={2000} rows={4} />
              </div>
              {error && (
                <div className="alert alert-error" role="alert">
                  {tr(error)}
                </div>
              )}
            </div>
          )}
        </Sheet>
      )}
    </>
  );
}
