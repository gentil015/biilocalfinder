'use client';

import { useCallback, useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { useSession } from '@/components/auth-provider';
import { useConfirm } from '@/components/ui/confirm-dialog';
import { aiApi } from '@/lib/api';
import { AssistantChat } from '@/components/customer-assist/customer-assist-widget';
import { useI18n } from '@/components/locale-provider';
import { SUPPORT_EMAIL, SUPPORT_PHONE } from '@/lib/seo';

export default function HelpPage() {
  const { translateMessage: tr } = useI18n();
  const { user } = useSession();
  const { confirm, dialog } = useConfirm();
  const [chats, setChats] = useState<{ id: string; title: string }[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  // Earlier chats are an extra: without them the assistant still answers.
  const loadChats = useCallback(() => {
    aiApi.conversations().then((res) => setChats(res.conversations)).catch(() => setChats([]));
  }, []);
  useEffect(() => {
    if (user) loadChats();
  }, [user, loadChats]);

  async function remove(id?: string) {
    if (!id && !(await confirm({ title: tr('Delete all chats'), confirmLabel: tr('Delete all chats'), destructive: true }))) return;
    try {
      await (id ? aiApi.deleteConversation(id) : aiApi.deleteAllConversations());
      setFailed(false);
      if (!id || id === activeId) setActiveId(null);
      setChats((all) => (id ? all.filter((chat) => chat.id !== id) : []));
    } catch {
      setFailed(true);
    }
  }
  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-5 sm:px-6">
      <h1 className="page-title">{tr('Help')}</h1>
      <p className="mb-4 mt-1 text-sm text-ink-600">
        {tr('Ask a question below, or contact us:')}{' '}
        <a href={`mailto:${SUPPORT_EMAIL}`} className="text-link">{SUPPORT_EMAIL}</a>
        {SUPPORT_PHONE && (
          <>
            {' · '}
            <a href={`tel:${SUPPORT_PHONE.replace(/\s+/g, '')}`} className="text-link">{SUPPORT_PHONE}</a>
          </>
        )}
      </p>
      {chats.length > 0 && (
        <div className="mb-3 flex flex-wrap items-start gap-2">
          <button type="button" className="btn-secondary btn-sm" onClick={() => setActiveId(null)}>
            <Plus className="h-4 w-4" aria-hidden="true" /> {tr('New chat')}
          </button>
          <details className="surface-card min-w-0 flex-1 px-4 py-2">
            <summary className="cursor-pointer text-sm font-semibold text-ink-900">{tr('Earlier chats')} ({chats.length})</summary>
            <ul className="mt-2 max-h-60 overflow-y-auto">
              {chats.map((chat) => (
                <li key={chat.id} className="flex items-center gap-2">
                  <button type="button" onClick={() => setActiveId(chat.id)} className={`min-h-11 min-w-0 flex-1 truncate text-left text-sm ${chat.id === activeId ? 'font-bold text-brand-800' : 'text-ink-700'}`}>
                    {chat.title}
                  </button>
                  <button type="button" className="icon-btn h-11 w-11" aria-label={`${tr('Delete chat')}: ${chat.title}`} onClick={() => void remove(chat.id)}>
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
            <button type="button" className="mt-1 min-h-11 text-sm font-semibold text-danger-700" onClick={() => void remove()}>{tr('Delete all chats')}</button>
          </details>
        </div>
      )}
      {failed && <p className="alert alert-error mb-3" role="alert">{tr('We could not delete it. Try again.')}</p>}
      <AssistantChat conversationId={activeId} onConversationCreated={(id) => { setActiveId(id); loadChats(); }} />
      {user && <p className="mt-2 text-xs text-ink-500">{tr('Your chats are saved in your account when you are signed in.')}</p>}
      {dialog}
    </main>
  );
}
