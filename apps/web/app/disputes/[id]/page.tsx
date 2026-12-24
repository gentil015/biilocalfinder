'use client';

import { useI18n } from '@/components/locale-provider';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams } from 'next/navigation';
import { AlertCircle, Paperclip, Send, Upload } from 'lucide-react';
import { disputesApi, ApiError } from '@/lib/api';
import { PageHeader, Panel, EmptyState, LoadingBlock } from '@/components/ui/page';

// Disputes carry their own lifecycle (see apps/api/src/disputes/dispute-status.ts)
// that doesn't line up 1:1 with the marketplace status map, so the tones live
// here rather than growing the shared badge.
const STATUS_STYLES: Record<string, string> = {
  OPEN: 'bg-warning-50 text-warning-700',
  RESPONDED: 'bg-info-50 text-info-700',
  UNDER_REVIEW: 'bg-brand-50 text-brand-700',
  RESOLVED: 'bg-success-50 text-success-700',
  REJECTED: 'bg-ink-100 text-ink-500',
};

export default function DisputeDetailPage() {
  const { translateMessage: tr, formats } = useI18n();
  const sentence = (value: string) => tr(value.charAt(0) + value.slice(1).toLowerCase().replace(/_/g, ' '));
  const { id } = useParams<{ id: string }>();
  const [dispute, setDispute] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [messageBody, setMessageBody] = useState('');
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    return disputesApi
      .getOne(id)
      .then(setDispute)
      .catch((err) => {
        setError(err instanceof ApiError ? err.message : 'Could not load this dispute');
      })
      .finally(() => setLoading(false));
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  async function sendMessage() {
    if (!messageBody.trim()) return;
    setSending(true);
    setError(null);
    try {
      await disputesApi.addMessage(id, messageBody.trim());
      setMessageBody('');
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not send your message');
    } finally {
      setSending(false);
    }
  }

  async function uploadEvidence(file: File | null) {
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      await disputesApi.addEvidence(id, file);
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not upload that file');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }

  if (loading) {
    return (
      <main className="page-narrow py-6 md:py-10">
        <LoadingBlock label="Loading this dispute…" />
      </main>
    );
  }
  if (!dispute)
    return (
      <main className="page-narrow py-6 md:py-10">
        <EmptyState
          icon={AlertCircle}
          title="Could not load this dispute"
          body="Check your connection and try again."
          action={
            <button type="button" onClick={() => void load()} className="btn-primary btn-sm">
              {tr('Try again')}
            </button>
          }
        />
      </main>
    );

  const closed = dispute.status === 'RESOLVED' || dispute.status === 'REJECTED';

  return (
    <main className="page-narrow py-6 md:py-10">
      <PageHeader
        back={{ href: '/disputes', label: 'Reported problems' }}
        title={dispute.reason}
        description={dispute.details}
        actions={
          <span
            className={`badge ${STATUS_STYLES[dispute.status] ?? 'bg-ink-100 text-ink-600'}`}
          >
            {sentence(dispute.status)}
          </span>
        }
      />

      <p className="mb-5 text-sm text-ink-600">
        {sentence(dispute.category)} · {formats.date(dispute.createdAt)}
      </p>

      {closed && (
        <div className="surface-panel mb-6 p-4">
          <p className="card-title mb-1">
            {sentence(dispute.resolutionType ?? 'CLOSED')}
          </p>
          {dispute.resolution ? (
            <p className="text-sm text-ink-700">{dispute.resolution}</p>
          ) : (
            <p className="text-sm text-ink-600">{tr('No written resolution was recorded.')}</p>
          )}
        </div>
      )}

      <Panel
        title="Photos and files"
        description={closed ? undefined : 'Up to 8 MB each.'}
        className="mb-6"
      >
        {dispute.evidence.length === 0 ? (
          <EmptyState
            icon={Paperclip}
            title="No files yet"
            body="Photos of the work or a copy of what you agreed help our team decide."
          />
        ) : (
          <div className="flex flex-wrap gap-2">
            {dispute.evidence.map((e: any) => (
              <a
                key={e.id}
                href={e.url}
                target="_blank"
                rel="noreferrer"
                className="chip-interactive"
              >
                <Paperclip className="h-3 w-3" aria-hidden="true" /> {e.description || tr('File')} ({(e.sizeBytes / 1024).toFixed(0)} KB)
              </a>
            ))}
          </div>
        )}
        {!closed && (
          <label className="btn-secondary mt-4 cursor-pointer">
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            {uploading ? tr('Uploading…') : tr('Add a photo or PDF')}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,application/pdf"
              hidden
              onChange={(e) => uploadEvidence(e.target.files?.[0] ?? null)}
            />
          </label>
        )}
      </Panel>

      <Panel title="Conversation" >
        {dispute.messages.length === 0 ? (
          <EmptyState
            icon={Send}
            title="No messages yet"
            body="Say what happened, with dates and amounts."
          />
        ) : (
          <ul className="space-y-3">
            {dispute.messages.map((m: any) => (
              <li key={m.id} className="surface-panel p-3.5">
                <p className="mb-1 flex flex-wrap items-baseline justify-between gap-2">
                  <span className="text-sm font-semibold text-ink-700">
                    {m.author.firstName} {m.author.lastName}
                  </span>
                  <span className="text-xs tabular text-ink-500">
                    {formats.date(m.createdAt)}
                  </span>
                </p>
                <p className="whitespace-pre-wrap text-sm text-ink-700">{m.body}</p>
              </li>
            ))}
          </ul>
        )}

        {error && (
          <p className="error-text mt-4" role="alert">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            {error}
          </p>
        )}

        {!closed ? (
          <div className="mt-5 flex gap-2 border-t border-ink-200 pt-5">
            <input
              value={messageBody}
              onChange={(e) => setMessageBody(e.target.value)}
              placeholder={tr('Write a message…')}
              aria-label={tr('Write a message')}
            />
            <button
              type="button"
              onClick={sendMessage}
              disabled={sending}
              className="btn-primary shrink-0"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
              <span className="sr-only sm:not-sr-only">{sending ? tr('Sending…') : tr('Send')}</span>
            </button>
          </div>
        ) : (
          <p className="hint mt-5 border-t border-ink-200 pt-5">
            {tr('This case is closed. You can still read it, but not add to it.')}
          </p>
        )}
      </Panel>
    </main>
  );
}
