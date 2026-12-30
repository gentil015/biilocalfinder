'use client';

import { use, useEffect, useState } from 'react';
import Link from '@/components/link';
import { useI18n } from '@/components/locale-provider';
import { EmptyState, LoadingBlock, PageHeader } from '@/components/ui/page';
import { ApiError, pastClientsApi } from '@/lib/api';
import { formatBusinessName } from '@/lib/format';

const EMPTY = { name: '', phone: '', work: '', comment: '' };

export default function PastClientPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = use(params);
  const { translateMessage: tr } = useI18n();
  const [provider, setProvider] = useState<string | null>(null);
  const [state, setState] = useState<'loading' | 'open' | 'sent' | 'used' | 'broken'>('loading');
  const [form, setForm] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    pastClientsApi.open(token).then(
      (invite) => {
        setProvider(formatBusinessName(invite.providerName));
        setForm({ ...EMPTY, name: invite.name ?? '' });
        setState(invite.done ? 'used' : 'open');
      },
      () => setState('broken'),
    );
  }, [token]);

  const field = (key: keyof typeof EMPTY) => ({
    id: key,
    required: true,
    value: form[key],
    onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm((now) => ({ ...now, [key]: event.target.value })),
  });

  async function send(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await pastClientsApi.write(token, form);
      setState('sent');
      window.scrollTo(0, 0);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  const home = <Link href="/search" className="btn-primary">{tr('Find a provider')}</Link>;

  return (
    <main className="page-narrow py-6 md:py-10">
      {state === 'loading' && <LoadingBlock label={tr('Loading…')} />}
      {state === 'broken' && <EmptyState title={tr('This link does not work')} body={tr('Ask the provider to send you a new one.')} action={home} />}
      {state === 'used' && <EmptyState title={tr('This link was already used')} body={tr('Each link works one time.')} action={home} />}
      {state === 'sent' && <EmptyState title={tr('Thank you!')} body={tr('We read your words first. Then they show on the page of the provider.')} action={home} />}
      {state === 'open' && (
        <>
          <PageHeader title={provider ?? ''} description={tr('This provider asks you to write about the work they did for you. You do not need an account.')} />
          <form onSubmit={send} className="space-y-5">
            <div className="field">
              <label className="label" htmlFor="work">{tr('What did they do for you?')}</label>
              <input {...field('work')} minLength={3} maxLength={100} placeholder={tr('For example: painted my house')} />
            </div>
            <div className="field">
              <label className="label" htmlFor="comment">{tr('How was it?')}</label>
              <textarea {...field('comment')} rows={5} minLength={10} maxLength={800} placeholder={tr('Write what was good and what was not.')} />
            </div>
            <div className="field">
              <label className="label" htmlFor="name">{tr('Your name')}</label>
              <input {...field('name')} maxLength={60} autoComplete="name" />
            </div>
            <div className="field">
              <label className="label" htmlFor="phone">{tr('Phone number')}</label>
              <input {...field('phone')} type="tel" maxLength={30} autoComplete="tel" placeholder="0788 123 456" />
            </div>
            <p className="text-sm text-ink-600">
              {tr('Everyone can read your first name, the first letter of your last name and your words. Your phone number is only for us, to check that you are a real person. The provider does not see it.')}{' '}
              <Link href="/privacy" className="underline underline-offset-4">{tr('Privacy Policy')}</Link>
            </p>
            {error && <p role="alert" className="alert alert-error">{tr(error)}</p>}
            <button type="submit" disabled={busy} className="btn-primary w-full sm:w-auto">{tr(busy ? 'Sending…' : 'Send')}</button>
          </form>
        </>
      )}
    </main>
  );
}
