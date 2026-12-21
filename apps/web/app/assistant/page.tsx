'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Mic, MicOff, Plus, Trash2, Volume2, VolumeX } from 'lucide-react';
import { CustomerAssistWidget } from '@/components/customer-assist/customer-assist-widget';
import { useI18n } from '@/components/locale-provider';
import { aiApi } from '@/lib/api';

type Conversation = { id: string; title: string; updatedAt: string };

export default function AssistantPage() {
  const { locale, translateMessage: tr } = useI18n();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    try {
      const res = await aiApi.conversations();
      setConversations(res.conversations ?? []);
      setActiveId((current) => current ?? res.conversations?.[0]?.id ?? null);
    } catch {
      setConversations([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void load(); }, []);

  async function startNew() {
    try {
      const res = await aiApi.createConversation(tr('New conversation'));
      setConversations((prev) => [res.conversation as Conversation, ...prev]);
      setActiveId(res.conversation.id);
    } catch {
      setActiveId(null);
    }
  }

  async function remove(id: string) {
    try { await aiApi.deleteConversation(id); } catch {}
    setConversations((prev) => prev.filter((c) => c.id !== id));
    setActiveId((current) => (current === id ? null : current));
  }

  return (
    <main className="page-shell py-8 md:py-10">
      <div className="mx-auto grid max-w-6xl gap-6 lg:grid-cols-[280px_minmax(0,1fr)]">
        <aside className="surface-card h-fit p-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-700">BII Assistant</p>
              <h1 className="mt-1 font-display text-2xl font-extrabold tracking-tight text-ink-950">{tr('AI Assistant')}</h1>
            </div>
            <button type="button" className="btn-secondary btn-sm" onClick={() => void startNew()}>
              <Plus className="h-4 w-4" aria-hidden="true" /> {tr('New')}
            </button>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-ink-600">
            {tr('Ask in your own words. The assistant uses real LocalFinder data and asks for confirmation before any important action.')}
          </p>
          <div className="mt-4 border-t border-ink-100 pt-4">
            <p className="text-xs font-bold uppercase tracking-[0.12em] text-ink-400">{tr('Recent conversations')}</p>
            {loading ? <p className="mt-3 text-sm text-ink-500">{tr('Loading…')}</p> : null}
            {!loading && conversations.length === 0 ? (
              <p className="mt-3 text-sm text-ink-500">{tr('No saved conversations yet.')}</p>
            ) : null}
            <ul className="mt-3 space-y-2">
              {conversations.map((c) => (
                <li key={c.id} className={`flex items-center gap-2 rounded-xl border px-3 py-2 ${activeId === c.id ? 'border-brand-200 bg-brand-50' : 'border-ink-200 bg-surface'}`}>
                  <button type="button" className="min-w-0 flex-1 text-left" onClick={() => setActiveId(c.id)}>
                    <p className="truncate text-sm font-semibold text-ink-900">{c.title || tr('Conversation')}</p>
                    <p className="text-[11px] text-ink-500">{new Date(c.updatedAt).toLocaleString()}</p>
                  </button>
                  <button type="button" className="icon-btn h-8 w-8" aria-label={tr('Delete conversation')} onClick={() => void remove(c.id)}>
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </aside>

        <section className="min-w-0">
          <div className="surface-card mb-4 p-4 sm:p-5">
            <p className="text-sm text-ink-700">
              <span className="font-semibold text-ink-950">{tr('Tip:')}</span> {tr('You can type or use voice. Manual search remains available at')} <a className="text-link" href="/search">/search</a>.
            </p>
          </div>
          <CustomerAssistWidget defaultOpen conversationId={activeId} onConversationCreated={(id) => { setActiveId(id); void load(); }} />
        </section>
      </div>
    </main>
  );
}
