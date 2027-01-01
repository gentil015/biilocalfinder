'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check, X } from 'lucide-react';
import { AuthShell } from '@/components/auth-shell';
import { FormError, SubmitButton } from '@/components/auth-fields';
import { useAuth } from '@/components/auth-provider';
import { useI18n } from '@/components/locale-provider';
import { LoadingBlock } from '@/components/ui/page';
import { assistantName } from '@/lib/assistant-name';
import { ApiError, assistantsApi } from '@/lib/api';

type Asked = Awaited<ReturnType<typeof assistantsApi.request>>;

/** What the customer allows, in their words. The rights are in the API: mcp/oauth/oauth-metadata.ts. */
const READ = ['See your bookings: the job, day, price and status', 'See the phone number and email of a provider you booked'];
const WRITE = ['Ask a provider for a price, after you agree', 'Cancel a request or a booking, after you agree'];
const PRIVATE = 'See your password or messages, or change your account';

/** Where an assistant sends a customer to say yes or no. The server checks the request again on "yes". */
export default function ConnectAiPage() {
  const { translateMessage: tr } = useI18n();
  const router = useRouter();
  const { user, loading, logout } = useAuth();
  const [asked, setAsked] = useState<Asked | null>(null);
  const [refused, setRefused] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const toLogin = () => router.replace(`/login?next=${encodeURIComponent(`/connect-ai${window.location.search}`)}`);

  useEffect(() => {
    if (loading) return;
    if (!user) return toLogin();
    assistantsApi
      .request(window.location.search)
      .then(setAsked)
      .catch((err) => setRefused(err instanceof ApiError ? err.message : 'Could not connect. Try again.'));
    // Once per account, not on every change of the router.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, user?.id]);

  async function connect(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const { redirectTo } = await assistantsApi.approve(Object.fromEntries(new URLSearchParams(window.location.search)));
      window.location.replace(redirectTo);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not connect. Try again.');
      setBusy(false);
    }
  }

  if (refused) {
    return <AuthShell title={tr('This connection cannot be made')} subtitle={tr(refused)}>{null}</AuthShell>;
  }
  if (!user || !asked) {
    return <main className="page-narrow py-10"><LoadingBlock label="Checking the connection…" /></main>;
  }

  const name = assistantName(asked.assistant, tr);
  const ownComputer = name !== asked.assistant;
  const writes = asked.scopes.includes('bookings:write');

  return (
    <AuthShell
      title={tr('Connect {name} to your account?').replace('{name}', name)}
      subtitle={tr('You are logged in as {name}.').replace('{name}', `${user.firstName} ${user.lastName}`.trim())}
    >
      <form onSubmit={connect} className="space-y-6">
        <Rights title={tr('It can')} items={(writes ? [...READ, ...WRITE] : READ).map(tr)} yes />
        <Rights title={tr('It cannot')} items={[writes ? 'Accept a price or pay. Only you can do that' : 'Book, cancel or pay', PRIVATE].map(tr)} />
        {ownComputer && <p className="alert alert-warning">{tr('Only continue if you started this yourself, on your own computer.')}</p>}
        <p className="text-sm text-ink-600">
          {tr('What it sees goes to the company behind the assistant. You can end this in Account, then Connected AI assistants.')}
        </p>
        <FormError>{error && tr(error)}</FormError>
        <div className="space-y-3">
          <SubmitButton busy={busy} busyLabel={tr('Connecting…')}>{tr('Connect')}</SubmitButton>
          <button type="button" disabled={busy} className="btn-secondary min-h-12 w-full" onClick={() => window.location.replace(asked.declineUrl)}>
            {tr('Not now')}
          </button>
          <button type="button" disabled={busy} className="btn-link w-full" onClick={() => void logout().then(toLogin)}>
            {tr('Use another account')}
          </button>
        </div>
      </form>
    </AuthShell>
  );
}

function Rights({ title, items, yes = false }: { title: string; items: string[]; yes?: boolean }) {
  const Icon = yes ? Check : X;
  return (
    <section>
      <h2 className="card-title">{title}</h2>
      <ul className="mt-2 space-y-2">
        {items.map((item) => (
          <li key={item} className="flex items-start gap-2.5 text-md text-ink-800">
            <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${yes ? 'text-success-700' : 'text-ink-500'}`} aria-hidden="true" />
            {item}
          </li>
        ))}
      </ul>
    </section>
  );
}
