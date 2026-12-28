'use client';

import { useCallback, useEffect, useState } from 'react';
import { Copy, MessageCircle, Trash2 } from 'lucide-react';
import { useI18n } from '@/components/locale-provider';
import { Panel } from '@/components/ui/page';
import { ApiError, pastClientsApi, type MyPastClients } from '@/lib/api';

const STATUS = {
  INVITED: 'Not answered yet',
  WAITING: 'We are checking it',
  SHOWN: 'On your page',
  REFUSED: 'Not shown',
} as const;

export function PastClientInvites() {
  const { translateMessage: tr } = useI18n();
  const [data, setData] = useState<MyPastClients | null>(null);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => pastClientsApi.mine().then(setData), []);
  useEffect(() => {
    load().catch(() => undefined);
  }, [load]);

  async function run(action: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    try {
      await action();
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  if (!data) return null;
  const message = (link: string) => `${tr('Hello! Please write a few words about the work I did for you. It takes one minute:')} ${link}`;

  return (
    <Panel title={tr('Ask your past clients')} className="mb-8">
      <p className="body-text">
        {tr('Did people hire you before BII LocalFinder? Send them a link. We read their words, then show them on your page.')}
      </p>
      {data.left > 0 && (
        <form
          className="mt-4 flex flex-wrap items-end gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            void run(async () => {
              await pastClientsApi.invite(name.trim());
              setName('');
            });
          }}
        >
          <div className="field min-w-0 flex-1 basis-56">
            <label className="label" htmlFor="past-client-name">{tr('Name of the client')}</label>
            <input id="past-client-name" required maxLength={60} autoComplete="off" value={name} onChange={(event) => setName(event.target.value)} />
          </div>
          <button type="submit" disabled={busy || !name.trim()} className="btn-primary">{tr('Make a link')}</button>
        </form>
      )}
      {error && <p role="alert" className="alert alert-error mt-4">{tr(error)}</p>}
      {data.items.length > 0 && (
        <ul className="mt-5 divide-y divide-ink-200 border-t border-ink-200">
          {data.items.map(({ id, name: client, status, link, comment }) => (
            <li key={id} className="py-4">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                <p className="wrap-anywhere font-semibold text-ink-950">{client}</p>
                <p className="text-sm text-ink-600">{tr(STATUS[status])}</p>
              </div>
              {comment && <p className="wrap-anywhere mt-1 text-md text-ink-700">{comment}</p>}
              {link && (
                <div className="mt-2 flex flex-wrap gap-2">
                  <a href={`https://wa.me/?text=${encodeURIComponent(message(link))}`} target="_blank" rel="noreferrer" className="btn-secondary btn-sm">
                    <MessageCircle className="h-4 w-4" aria-hidden="true" />{tr('Send on WhatsApp')}
                  </a>
                  <button
                    type="button"
                    className="btn-secondary btn-sm"
                    onClick={() => void navigator.clipboard?.writeText(link).then(() => setCopied(id), () => undefined)}
                  >
                    <Copy className="h-4 w-4" aria-hidden="true" />{tr(copied === id ? 'Copied' : 'Copy')}
                  </button>
                  <button type="button" disabled={busy} className="btn-ghost btn-sm" onClick={() => void run(() => pastClientsApi.cancel(id))}>
                    <Trash2 className="h-4 w-4" aria-hidden="true" />{tr('Delete')}
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
