'use client';

import { useEffect, useState } from 'react';
import { Bot } from 'lucide-react';
import Link from '@/components/link';
import { useI18n } from '@/components/locale-provider';
import { EmptyState, ErrorState, LoadingBlock, PageHeader } from '@/components/ui/page';
import { assistantsApi, type AssistantConnection } from '@/lib/api';
import { assistantName } from '@/lib/assistant-name';

export default function ConnectedAssistantsPage() {
  const { translateMessage: tr, formats } = useI18n();
  const [items, setItems] = useState<AssistantConnection[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [ending, setEnding] = useState<string | null>(null);
  const [error, setError] = useState(false);

  function load() {
    setFailed(false);
    assistantsApi.list().then(setItems).catch(() => setFailed(true));
  }
  useEffect(load, []);

  async function disconnect(id: string) {
    setEnding(id);
    setError(false);
    try {
      await assistantsApi.disconnect(id);
      setItems((current) => current?.filter((item) => item.id !== id) ?? null);
    } catch {
      setError(true);
    } finally {
      setEnding(null);
    }
  }

  return (
    <main className="page-narrow py-6 md:py-10">
      <PageHeader
        title="Connected AI assistants"
        description="You let these assistants into your account. You can end a connection at any time."
        back={{ href: '/account', label: 'Account' }}
      />
      {failed ? (
        <ErrorState title="Could not load your connections." onRetry={load} />
      ) : !items ? (
        <LoadingBlock label="Loading your connections…" />
      ) : items.length === 0 ? (
        <EmptyState
          icon={Bot}
          title="No assistant is connected"
          body="When you connect Claude or another AI assistant to BII LocalFinder, you see it here."
          action={<Link href="/ai-assistants" className="btn-secondary">{tr('How to connect')}</Link>}
        />
      ) : (
        <ul className="surface-card divide-y divide-ink-200">
          {items.map((item) => (
            <li key={item.id} className="flex flex-wrap items-center gap-x-3.5 gap-y-2 px-4 py-3.5">
              <Bot className="h-5 w-5 shrink-0 text-ink-500" aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <p className="text-md font-semibold text-ink-900">{assistantName(item.name, tr)}</p>
                <p className="text-sm text-ink-800">
                  {tr(item.scopes.includes('bookings:write') ? 'Sees your bookings, asks for prices and cancels' : 'Only sees your bookings')}
                </p>
                <p className="text-sm text-ink-600">{tr('Connected on {date}').replace('{date}', formats.date(item.createdAt))}</p>
                {item.lastUsedAt && (
                  <p className="text-sm text-ink-600">{tr('Last used {date}').replace('{date}', formats.date(item.lastUsedAt))}</p>
                )}
              </div>
              <button type="button" className="btn-secondary btn-sm" disabled={ending !== null} onClick={() => void disconnect(item.id)}>
                {tr('Disconnect')}
              </button>
            </li>
          ))}
        </ul>
      )}
      {error && <p className="error-text mt-3" role="alert">{tr('Could not end the connection. Try again.')}</p>}
    </main>
  );
}
