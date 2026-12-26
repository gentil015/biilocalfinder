'use client';

import { useState } from 'react';
import { CheckCircle2, UploadCloud } from 'lucide-react';
import { ApiError, licencesApi, verificationApi, type ProviderLicence } from '@/lib/api';
import { useI18n } from '@/components/locale-provider';
import { FieldLabel } from '@/components/ui/field-label';

const MAX_FILES = 3;

/** Where this permit stands, in one or two sentences. */
export function PermitStatus({ licence }: { licence: ProviderLicence }) {
  const { translateMessage: tr, formats } = useI18n();
  const { status, allowed, note, expiresAt, dueAt } = licence;
  const text =
    status === 'VALID'
      ? tr('Approved. Clients can see your electrical services.')
      : status === 'WAITING'
        ? tr('We are checking your permit. We will tell you when there is a decision.')
        : status === 'SUSPENDED'
          ? tr('We stopped accepting this permit. Clients cannot see your electrical services. Contact us for help.')
          : status === 'EXPIRED'
            ? tr('Your permit has ended. Clients cannot see your electrical services until you send a new one.')
            : allowed
              ? tr('Send your permit to keep your electrical services visible.')
              : tr('Clients can see electrical work only after we approve your permit.');
  return (
    <div className={`alert ${note || status === 'SUSPENDED' || status === 'EXPIRED' ? 'alert-error' : 'alert-info'}`} role="status">
      <div>
        <p className="font-semibold">{text}</p>
        {note && <p className="mt-1">{note}</p>}
        {expiresAt && status !== 'EXPIRED' && <p className="mt-1">{tr('Valid until')} {formats.date(expiresAt)}</p>}
        {dueAt && allowed && status !== 'WAITING' && <p className="mt-1">{tr('Last day to send it:')} {formats.date(dueAt)}</p>}
      </div>
    </div>
  );
}

export function PermitForm({ licence, onSent }: { licence: ProviderLicence; onSent: () => Promise<void> | void }) {
  const { translateMessage: tr } = useI18n();
  const [name, setName] = useState('');
  const [number, setNumber] = useState('');
  const [endsOn, setEndsOn] = useState('');
  const [files, setFiles] = useState<{ key: string; name: string }[]>([]);
  const [busy, setBusy] = useState<'upload' | 'send' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fail = (err: unknown) => setError(err instanceof ApiError ? tr(err.message) : tr('Could not save. Try again.'));

  async function addFile(file?: File) {
    if (!file) return;
    setBusy('upload');
    setError(null);
    try {
      const saved = await verificationApi.uploadDocument(file);
      setFiles((prev) => [...prev, { key: saved.storageKey, name: file.name }]);
    } catch (err) {
      fail(err);
    } finally {
      setBusy(null);
    }
  }

  async function send(event: React.FormEvent) {
    event.preventDefault();
    if (!files.length) return setError(tr('Add a photo or PDF of your permit.'));
    if (name.trim().length < 2) return setError(tr('Enter the name on the permit.'));
    if (number.trim().length < 2) return setError(tr('Enter the permit number.'));
    if (!endsOn) return setError(tr('Enter the date the permit ends'));
    setBusy('send');
    setError(null);
    try {
      await licencesApi.submit({
        category: licence.category,
        legalName: name.trim(),
        referenceNumber: number.trim(),
        expiresOn: endsOn,
        documents: files.map((file) => file.key),
      });
      await onSent();
    } catch (err) {
      fail(err);
      setBusy(null);
    }
  }

  return (
    <form onSubmit={send} noValidate className="surface-card space-y-5 p-5 sm:p-6">
      <div>
        <p className="text-sm font-semibold text-ink-900">{tr('Photo or PDF of your permit')}</p>
        <p className="mt-1 text-sm text-ink-600">{tr('In Rwanda, RURA gives this permit. Only we see it.')}</p>
        {files.map((file) => (
          <p key={file.key} className="mt-2 flex items-center gap-2 text-sm text-ink-800">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-success-700" aria-hidden="true" />
            <span className="truncate">{file.name}</span>
          </p>
        ))}
        {files.length < MAX_FILES && (
          <label className="mt-3 flex min-h-14 cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-ink-300 text-md font-semibold text-brand-700 focus-within:ring-2 focus-within:ring-brand-600/25">
            <UploadCloud className="h-5 w-5" aria-hidden="true" />
            {tr(busy === 'upload' ? 'Uploading…' : files.length ? 'Add another page' : 'Choose a file')}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,application/pdf"
              className="sr-only"
              disabled={busy !== null}
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = '';
                void addFile(file);
              }}
            />
          </label>
        )}
      </div>
      <div>
        <FieldLabel htmlFor="permit-name" label={tr('Name on the permit')} />
        <input id="permit-name" maxLength={200} value={name} onChange={(event) => setName(event.target.value)} />
      </div>
      <div>
        <FieldLabel htmlFor="permit-number" label={tr('Permit number')} />
        <input id="permit-number" maxLength={100} value={number} onChange={(event) => setNumber(event.target.value)} />
      </div>
      <div>
        <FieldLabel htmlFor="permit-end" label={tr('Last day it is valid')} />
        <input id="permit-end" type="date" value={endsOn} onChange={(event) => setEndsOn(event.target.value)} />
      </div>
      {error && <div className="alert alert-error" role="alert">{error}</div>}
      <button type="submit" disabled={busy !== null} className="btn-primary min-h-12 w-full">
        {tr(busy === 'send' ? 'Sending…' : 'Send permit')}
      </button>
    </form>
  );
}
