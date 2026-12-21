'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowUp,
  Bookmark,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  FileText,
  Flag,
  Languages,
  MapPin,
  MessageSquare,
  Search,
  Send,
  Sparkles,
  Star,
  Store,
  ToggleLeft,
  Trash2,
  UserCog,
  X,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  aiApi,
  availabilityApi,
  customerAssistApi,
  quotesApi,
  type CustomerAssistAction,
  type CustomerAssistActionKind,
  type CustomerAssistResult,
} from '@/lib/api';
import { useDialogA11y } from '@/components/ui/use-dialog-a11y';
import { useI18n } from '@/components/locale-provider';

interface Turn {
  role: 'user' | 'assistant';
  text: string;
  result?: CustomerAssistResult;
}

const QUICK_STARTS = [
  'Ni nde nakoresha mu gutunganya laptop yanjye?',
  'I need someone to clean my house tomorrow.',
  'Find a plumber in Kigali available today.',
  'How does BII Localfinder work?',
];

const ACTION_ICONS: Record<CustomerAssistActionKind, typeof Search> = {
  search: Search,
  'become-provider': Store,
  bookings: CalendarDays,
  messages: MessageSquare,
  'saved-searches': Bookmark,
  disputes: Flag,
  account: UserCog,
  'prefill-request': FileText,
  'open-request': FileText,
  'open-booking': CalendarDays,
  'open-offering': Store,
  'send-quote': Send,
  'toggle-availability': ToggleLeft,
};

/** Fanned out on chat prompts to test routing. */
const WELCOME =
  "Bite? I'm BII Assistant. Ask me to find a service or provider, explain how BII Localfinder works, or — when you're signed in — help with your requests, quotes, bookings, offerings and availability. I can prepare things for you, and anything that changes your account asks you to confirm first. English, Kinyarwanda or Français.";

export function CustomerAssistWidget({ defaultOpen = false, conversationId, onConversationCreated }: { defaultOpen?: boolean; conversationId?: string | null; onConversationCreated?: (id: string) => void }) {
  const router = useRouter();
  const { locale, translateMessage: tr } = useI18n();
  const [open, setOpen] = useState(defaultOpen);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(conversationId ?? null);
  // Live text of the assistant turn currently streaming in, or null when
  // nothing is streaming. Kept separate from `turns` so an aborted or failed
  // stream never leaves a half turn in the conversation history.
  const [streamingText, setStreamingText] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const streamedRef = useRef('');
  const recognitionRef = useRef<any>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const dialogRef = useDialogA11y<HTMLElement>(open, () => setOpen(false));

  const scrollToBottom = useCallback(() => {
    const el = scrollRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    if (open) scrollToBottom();
  }, [open, turns, busy, streamingText, scrollToBottom]);

  useEffect(() => {
    if (conversationId !== undefined) {
      setActiveConversationId(conversationId);
      if (conversationId === null) setTurns([]);
    }
  }, [conversationId]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    const load = async () => {
      try {
        let id = conversationId !== undefined ? conversationId : activeConversationId;
        if (!id) {
          if (conversationId === null) { if (!cancelled) setTurns([]); return; }
          const { conversations } = await aiApi.conversations();
          id = conversations?.[0]?.id ?? null;
        }
        if (!id) { if (!cancelled) setTurns([]); return; }
        const detail = await aiApi.conversation(id);
        if (cancelled) return;
        setActiveConversationId(id);
        setTurns(detail.messages
          .filter((message) => message.role === 'user' || message.role === 'assistant')
          .map((message) => ({ role: message.role as 'user' | 'assistant', text: message.content })));
      } catch {
        // Guests and unauthenticated sessions keep this widget in-memory only.
      }
    };
    void load();
    return () => { cancelled = true; };
  }, [open, conversationId, activeConversationId]);

  // Leaving the widget cancels an in-flight provider call instead of paying
  // for a response nobody will read.
  useEffect(() => () => abortRef.current?.abort(), []);

  function stop() {
    abortRef.current?.abort();
  }

  function speak(text: string) {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = locale || navigator.language || 'en-US';
    u.onend = () => setSpeaking(false);
    u.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(u);
  }

  function toggleVoiceInput() {
    if (typeof window === 'undefined') return;
    const SR: any = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) { setError(tr('Voice input is not supported in this browser.')); return; }
    if (listening) { recognitionRef.current?.stop?.(); setListening(false); return; }
    const rec = new SR();
    recognitionRef.current = rec;
    rec.lang = locale || navigator.language || 'en-US';
    rec.interimResults = true;
    rec.continuous = false;
    rec.onresult = (event: any) => {
      const transcript = Array.from(event.results).map((r: any) => r[0]?.transcript ?? '').join(' ');
      setInput(transcript);
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    setListening(true);
    rec.start();
  }

  async function send(text: string) {
    const message = text.trim();
    if (!message || busy) return;

    const history = turns.map((t) => ({
      role: t.role as 'user' | 'assistant',
      text: t.text,
    }));

    let conversationId = activeConversationId;
    if (!conversationId) {
      try {
        const created = await aiApi.createConversation(message.slice(0, 80));
        conversationId = created.conversation.id;
        setActiveConversationId(conversationId);
        if (conversationId) onConversationCreated?.(conversationId);
      } catch {
        conversationId = null;
      }
    }

    const controller = new AbortController();
    abortRef.current = controller;
    streamedRef.current = '';

    setTurns((prev) => [...prev, { role: 'user', text: message }]);
    setInput('');
    setError(null);
    setBusy(true);
    setStreamingText('');
    scrollToBottom();

    try {
      const result = await customerAssistApi.chatStream(
        message,
        { history: history.slice(-8), conversationId: conversationId ?? undefined, language: (locale as any) },
        {
          signal: controller.signal,
          onDelta: (delta) => {
            streamedRef.current += delta;
            setStreamingText(streamedRef.current);
          },
        },
      );
      if (!controller.signal.aborted) {
        setTurns((prev) => [...prev, { role: 'assistant', text: result.reply, result }]);
        if (voiceEnabled) speak(result.reply);
      }
    } catch (err) {
      if (controller.signal.aborted) {
        // Keep whatever the user already saw, clearly marked as stopped.
        if (streamedRef.current.trim()) {
          setTurns((prev) => [
            ...prev,
            { role: 'assistant', text: `${streamedRef.current.trim()}\n\n(Stopped)` },
          ]);
        }
      } else {
        const msg = err instanceof Error ? err.message : 'Something went wrong';
        setTurns((prev) => [
          ...prev,
          { role: 'assistant', text: `Sorry — ${msg}. Try again in a moment.` },
        ]);
        setError(msg);
      }
    } finally {
      if (abortRef.current === controller) abortRef.current = null;
      setStreamingText(null);
      setBusy(false);
      scrollToBottom();
    }
  }

  async function translateTurn(index: number) {
    const turn = turns[index];
    if (!turn || turn.role !== 'assistant' || busy) return;
    const target = (navigator.language || 'en').slice(0,2);
    setBusy(true);
    try {
      const res = await (await import('@/lib/api')).aiApi.translate({ text: turn.text, targetLanguage: ['en','rw','fr','sw','es'].includes(target) ? target : 'en' });
      const translated = res?.translatedText || res?.raw;
      if (translated) setTurns(prev => prev.map((t,i)=> i===index ? { ...t, text: translated } : t));
    } catch (e:any) {
      setError(e?.message || 'Translation unavailable');
    } finally { setBusy(false); }
  }

  async function clearHistory() {
    if (busy) return;
    try {
      await aiApi.deleteAllConversations();
    } catch {
      // Local clearing still works if the session is unavailable.
    }
    setActiveConversationId(null);
    setTurns([]);
    setError(null);
  }

  function go(href: string) {
    router.push(href);
    // Navigate inside the same tab; keep the conversation open so the client
    // can come back and keep asking.
  }

  // Write actions are only ever proposed by the assistant; the user confirms
  // here and the real, already-validated endpoint does the work. Nothing is
  // executed straight from model output.
  async function runAction(action: CustomerAssistAction) {
    if (action.href) {
      // The server resolves the offering ref to a real id but keeps the
      // canonical route; pass the id through so the page can open on it.
      const offeringId = action.kind === 'open-offering' ? action.payload?.offeringId : undefined;
      go(offeringId ? `${action.href}?offeringId=${encodeURIComponent(String(offeringId))}` : action.href);
      return;
    }
    if (busy) return;

    setBusy(true);
    setError(null);
    try {
      if (action.kind === 'send-quote') {
        const payload = action.payload ?? {};
        await quotesApi.create({
          requestId: String(payload.requestId ?? ''),
          price: Number(payload.price ?? 0),
          ...(typeof payload.estimatedDuration === 'string'
            ? { estimatedDuration: payload.estimatedDuration }
            : {}),
          ...(typeof payload.description === 'string' ? { description: payload.description } : {}),
        });
        setTurns((prev) => [
          ...prev,
          {
            role: 'assistant',
            text: 'Quote sent. The client will be notified and can accept it or negotiate.',
          },
        ]);
      } else if (action.kind === 'toggle-availability') {
        const status = action.payload?.status === 'AVAILABLE' ? 'AVAILABLE' : 'UNAVAILABLE';
        await availabilityApi.setStatus(status);
        setTurns((prev) => [
          ...prev,
          {
            role: 'assistant',
            text: `Availability updated to ${status.toLowerCase()}.`,
          },
        ]);
      } else {
        return;
      }
      scrollToBottom();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Something went wrong';
      setError(msg);
      setTurns((prev) => [
        ...prev,
        { role: 'assistant', text: `Sorry — ${msg}. Nothing was changed.` },
      ]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-expanded={false}
          aria-label="Ask BII Assistant"
          className="group fixed bottom-24 right-4 z-50 inline-flex items-center gap-2 rounded-full bg-brand-gradient p-3 pl-4 font-semibold text-white shadow-lg shadow-brand-900/25 transition hover:shadow-brand-900/40 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-500/25 sm:bottom-6 md:right-6"
        >
          <Sparkles className="h-5 w-5" aria-hidden="true" />
          <span className="hidden text-sm sm:inline">Ask BII Assistant</span>
          <span className="absolute -right-0.5 -top-0.5 h-3 w-3 rounded-full bg-home-mint ring-2 ring-white" aria-hidden="true" />
        </button>
      )}

      {open && (
        <button
          type="button"
          aria-label="Hide BII Assistant"
          onClick={() => setOpen(false)}
          className="fixed inset-0 z-[55] cursor-default bg-home-night/45 backdrop-blur-sm animate-fade-in sm:hidden"
        />
      )}

      {open && (
        <section
          ref={dialogRef}
          tabIndex={-1}
          role="dialog"
          aria-modal="true"
          aria-label="BII Assistant"
          className="fixed inset-x-0 bottom-0 z-[60] flex h-[min(660px,92dvh)] max-h-[92dvh] flex-col overflow-hidden border-t border-ink-200 bg-surface shadow-2xl shadow-ink-950/20 animate-slide-up-sheet outline-none sm:inset-x-auto sm:bottom-6 sm:right-6 sm:h-[600px] sm:w-[400px] sm:rounded-2xl sm:border"
        >
          {/* Header */}
          <header className="relative flex items-center gap-3 bg-brand-gradient px-4 py-3.5 text-white">
            <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/15 ring-1 ring-white/25">
              <Sparkles className="h-5 w-5" aria-hidden="true" />
              <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full bg-success-400 ring-2 ring-white" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="font-bold tracking-tight">BII Assistant</p>
              <p className="truncate text-xs text-white/80">
                Guide &amp; tasks · English, Kinyarwanda &amp; Français
              </p>
            </div>
            {turns.length > 0 && (
              <button
                type="button"
                onClick={clearHistory}
                aria-label="Clear assistant history"
                className="ml-auto flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white/85 transition hover:bg-white/15 hover:text-white"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close assistant"
              className="ml-auto flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white/85 transition hover:bg-white/15 hover:text-white"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </header>

          {/* Messages */}
          <div
            ref={scrollRef}
            className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain bg-canvas px-4 py-4"
          >
            {turns.length === 0 && (
              <>
                <AssistantBubble text={WELCOME} avatar={<Sparkles className="h-4 w-4" aria-hidden="true" />} />
                <p className="px-1 text-2xs leading-relaxed text-ink-400">
                  AI processing: your message is sent to a third-party AI provider. When you are signed in,
                  a summary of your own requests, quotes, bookings, offerings and availability is included
                  so I can help with your account. Do not include ID numbers, passwords, or payment details.
                </p>
                <div className="flex flex-wrap gap-2">
                  {QUICK_STARTS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => send(q)}
                      className="rounded-full border border-brand-200 bg-brand-50/70 px-3.5 py-2 text-left text-xs font-semibold text-brand-800 transition hover:border-brand-300 hover:bg-brand-50"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </>
            )}

            {turns.map((turn, i) =>
              turn.role === 'user' ? (
                <UserBubble key={i} text={turn.text} />
              ) : (
                <AssistantTurn
                  key={i}
                  text={turn.text}
                  result={turn.result}
                  onGo={go}
                  onRun={runAction}
                  busy={busy}
                />
              ),
            )}

            {streamingText ? <AssistantBubble text={streamingText} /> : null}

            {busy && !streamingText && (
              <div className="flex items-end gap-2">
                <AssistantAvatar />
                <div className="flex items-center gap-1.5 rounded-2xl rounded-bl-sm border border-ink-200 bg-surface px-4 py-3 shadow-sm">
                  <span className="h-2 w-2 animate-bounce rounded-full bg-brand-500" />
                  <span className="h-2 w-2 animate-bounce rounded-full bg-brand-500 [animation-delay:120ms]" />
                  <span className="h-2 w-2 animate-bounce rounded-full bg-brand-500 [animation-delay:240ms]" />
                </div>
              </div>
            )}

            {error && (
              <p className="text-xs text-danger-600" role="alert">
                Couldn’t reach the assistant. Check your connection and try again.
              </p>
            )}
          </div>

          {/* Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              send(input);
            }}
            className="border-t border-ink-200 bg-surface px-3 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:pb-3"
          >
            <div className="flex items-center gap-2">
              <button type="button" onClick={toggleVoiceInput} className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${listening ? 'border-red-300 bg-red-50 text-red-700' : 'border-ink-200 bg-surface text-ink-600 hover:bg-ink-50'}`} aria-label={listening ? 'Stop voice input' : 'Voice input'} title="Voice input">
                {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              </button>
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={tr('Ask in your language…')}
                aria-label={tr('Message BII Assistant')}
                className="min-w-0 flex-1 rounded-xl border border-ink-200 bg-ink-50/50 px-3.5 py-2.5 text-sm outline-none transition focus:border-brand-400 focus:bg-surface"
              />
              <button type="button" onClick={() => { const next=!voiceEnabled; setVoiceEnabled(next); if(!next && typeof window!=='undefined') window.speechSynthesis?.cancel(); }} className={`hidden h-10 w-10 shrink-0 items-center justify-center rounded-xl border sm:flex ${voiceEnabled ? 'border-brand-200 bg-brand-50 text-brand-700' : 'border-ink-200 bg-surface text-ink-600 hover:bg-ink-50'}`} aria-label={voiceEnabled ? 'Disable voice replies' : 'Enable voice replies'} title="Voice replies">
                {voiceEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
              </button>
              {busy ? (
                <button type="button" onClick={stop} aria-label="Stop generating" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-ink-200 bg-surface text-ink-600 shadow-sm transition hover:bg-ink-50 hover:text-ink-900">
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              ) : (
                <button type="submit" disabled={!input.trim()} aria-label="Send" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-700 text-white dark:text-home-night shadow-sm transition hover:bg-brand-800 disabled:opacity-40">
                  <ArrowUp className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>
            <p className="mt-2 text-[11px] leading-5 text-ink-400">{tr('Text or voice. Uses real LocalFinder data and asks before important actions.')}</p>
          </form>
        </section>
      )}
    </>
  );
}

function AssistantAvatar() {
  return (
    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-700 ring-1 ring-brand-100">
      <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
    </span>
  );
}

function AssistantBubble({ text, avatar }: { text: string; avatar?: React.ReactNode }) {
  return (
    <div className="flex items-end gap-2">
      {avatar ? (
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-700 ring-1 ring-brand-100">
          {avatar}
        </span>
      ) : (
        <AssistantAvatar />
      )}
      <div className="min-w-0 max-w-[85%]">
        <p className="whitespace-pre-line rounded-2xl rounded-bl-sm border border-ink-200 bg-surface px-3.5 py-2.5 text-sm leading-relaxed text-ink-800 shadow-sm">
          {text}
        </p>
      </div>
    </div>
  );
}

function UserBubble({ text }: { text: string }) {
  return (
    <div className="flex justify-end">
      <p className="max-w-[85%] whitespace-pre-line rounded-2xl rounded-br-sm bg-brand-700 px-3.5 py-2.5 text-sm leading-relaxed text-white dark:text-home-night shadow-sm">
        {text}
      </p>
    </div>
  );
}

function AssistantTurn({
  text,
  result,
  onGo,
  onRun,
  busy,
}: {
  text: string;
  result?: CustomerAssistResult;
  onGo: (href: string) => void;
  onRun: (action: CustomerAssistAction) => void;
  busy: boolean;
}) {
  const services = result?.suggestions.services ?? [];
  const providers = result?.suggestions.providers ?? [];
  const questions = result?.questions ?? [];
  const actions = result?.actions ?? [];

  return (
    <div className="space-y-2">
      <AssistantBubble text={text} />
      <div className="pl-9">
        <button
          type="button"
          onClick={() => {
            const target = (navigator.language || 'en').slice(0, 2);
            const lang = ['en', 'rw', 'fr', 'sw', 'es'].includes(target) ? target : 'en';
            void aiApi.translate({ text, targetLanguage: lang }).then((res: any) => {
              const tr = res?.translatedText || res?.raw;
              if (tr) {
                (window as any).__biiLastTranslation = tr;
                navigator.clipboard?.writeText(tr).catch(() => {});
                alert(tr);
              }
            }).catch(() => {});
          }}
          className="inline-flex items-center gap-1 rounded-full border border-ink-200 bg-white px-2 py-1 text-[10px] font-semibold text-ink-600 hover:bg-ink-50"
        >
          <Languages className="h-3 w-3" aria-hidden="true" />
          Translate/copy reply
        </button>
      </div>

      {actions.length > 0 && (
        <div className="flex flex-wrap gap-1.5 pl-9">
          {actions.map((a, i) => (
            <ActionButton
              key={`${a.kind}-${i}`}
              action={a}
              onGo={onGo}
              onRun={onRun}
              busy={busy}
            />
          ))}
        </div>
      )}

      {services.length > 0 && (
        <div className="pl-9">
          <p className="mb-1.5 text-2xs font-bold uppercase tracking-wider text-ink-400">
            Services
          </p>
          <div className="flex flex-wrap gap-1.5">
            {services.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => onGo(`/requests/new?serviceId=${s.id}`)}
                className="rounded-full border border-brand-200 bg-brand-50/70 px-3 py-1.5 text-left text-xs font-semibold text-brand-800 transition hover:border-brand-300 hover:bg-brand-50"
              >
                {s.name}
                {s.providerCount > 0 ? (
                  <span className="ml-1.5 text-brand-500">
                    {s.providerCount} {s.providerCount === 1 ? 'provider' : 'providers'}
                  </span>
                ) : null}
              </button>
            ))}
          </div>
        </div>
      )}

      {providers.length > 0 && (
        <div className="pl-9">
          <p className="mb-1.5 text-2xs font-bold uppercase tracking-wider text-ink-400">
            Providers
          </p>
          <div className="space-y-1.5">
            {providers.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => onGo(`/providers/${p.id}`)}
                className="flex w-full items-center gap-3 rounded-xl border border-ink-200 bg-surface p-2.5 text-left shadow-sm transition hover:border-brand-300 hover:shadow-md focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-500/20"
              >
                {p.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={p.avatarUrl}
                    alt=""
                    className="h-9 w-9 shrink-0 rounded-full object-cover"
                  />
                ) : (
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-50 text-sm font-bold text-brand-700">
                    {p.businessName.charAt(0)?.toUpperCase() ?? 'P'}
                  </span>
                )}
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5 text-sm font-bold text-ink-900">
                    <span className="truncate">{p.businessName}</span>
                    {p.verified && (
                      <span className="rounded-full bg-success-50 px-1.5 py-px text-[10px] font-bold uppercase tracking-wide text-success-700">
                        Verified
                      </span>
                    )}
                  </span>
                  <span className="mt-0.5 flex items-center gap-1.5 text-xs text-ink-500">
                    <Star className="h-3 w-3 fill-rating-400 text-rating-400" aria-hidden="true" />
                    <span className="font-semibold tabular text-ink-700">{p.rating}</span>
                    <span>({p.reviewCount})</span>
                    {p.city && (
                      <>
                        <span aria-hidden="true">·</span>
                        <MapPin className="h-3 w-3" aria-hidden="true" />
                        <span className="truncate">{p.city}</span>
                      </>
                    )}
                  </span>
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-ink-300" aria-hidden="true" />
              </button>
            ))}
          </div>
        </div>
      )}

      {questions.length > 0 && (
        <div className="pl-9">
          {questions.map((q, i) => (
            <AssistantBubble key={i} text={q} />
          ))}
        </div>
      )}
    </div>
  );
}

/** One action the assistant offered. The "search" action is the primary call
 *  to action (it opens the search page with the sentence pre-filled and AI
 *  filter parsing on); page shortcuts navigate; write actions ask for an
 *  explicit confirmation first. Labels, hrefs and payloads are all built
 *  server-side, so this only renders and executes what it is given. */
function ActionButton({
  action,
  onGo,
  onRun,
  busy,
}: {
  action: CustomerAssistAction;
  onGo: (href: string) => void;
  onRun: (action: CustomerAssistAction) => void;
  busy: boolean;
}) {
  const [confirming, setConfirming] = useState(false);
  const Icon = ACTION_ICONS[action.kind] ?? ChevronRight;
  const primary = action.kind === 'search';
  const write = action.requiresConfirmation === true;

  if (confirming) {
    return (
      <span className="inline-flex flex-wrap items-center gap-1.5 rounded-xl border border-brand-300 bg-brand-50 px-2.5 py-1.5 text-xs text-brand-900 shadow-sm">
        <span className="font-semibold">{action.summary ?? action.label}</span>
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            setConfirming(false);
            onRun(action);
          }}
          className="rounded-full bg-brand-700 px-2.5 py-1 font-bold text-white dark:text-home-night disabled:opacity-40"
        >
          Confirm
        </button>
        <button
          type="button"
          onClick={() => setConfirming(false)}
          className="rounded-full border border-brand-200 bg-surface px-2.5 py-1 font-semibold text-brand-800"
        >
          Cancel
        </button>
      </span>
    );
  }

  return (
    <button
      type="button"
      disabled={busy}
      onClick={() => {
        if (write) {
          setConfirming(true);
        } else if (action.href) {
          onGo(action.href);
        } else {
          onRun(action);
        }
      }}
      className={
        primary
          ? 'inline-flex items-center gap-1.5 rounded-full bg-brand-700 px-3.5 py-2 text-xs font-bold text-white dark:text-home-night shadow-sm transition hover:bg-brand-800 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-500/25 disabled:opacity-40'
          : 'inline-flex items-center gap-1.5 rounded-full border border-ink-200 bg-surface px-3 py-1.5 text-xs font-semibold text-ink-700 shadow-sm transition hover:border-brand-300 hover:text-brand-800 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-500/20 disabled:opacity-40'
      }
    >
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      {action.label}
      {primary && <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />}
    </button>
  );
}