'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowUp,
  Bookmark,
  CalendarDays,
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
  UserCog,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  aiApi,
  isLoggedIn,
  availabilityApi,
  customerAssistApi,
  quotesApi,
  type CustomerAssistAction,
  type CustomerAssistActionKind,
  type CustomerAssistResult,
} from '@/lib/api';
import { useI18n } from '@/components/locale-provider';

interface Turn {
  role: 'user' | 'assistant';
  text: string;
  result?: CustomerAssistResult;
}

const QUICK_STARTS = [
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
  'Hello! Ask me to find a provider, explain how something works, or help with your requests and bookings. I always ask before changing anything.';

/**
 * `conversationId` null starts a new chat. Guests chat too, but nothing is
 * stored for them.
 */
export function AssistantChat({
  conversationId = null,
  onConversationCreated,
}: {
  conversationId?: string | null;
  onConversationCreated?: (id: string) => void;
}) {
  const router = useRouter();
  const { locale, translateMessage: tr } = useI18n();
  const [turns, setTurns] = useState<Turn[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const [readAloud, setReadAloud] = useState(false);
  const recognitionRef = useRef<any>(null);
  // The chat already on screen: creating it must not reload it mid-answer.
  const shownRef = useRef<string | null>(null);
  // Live text of the assistant turn currently streaming in, or null when
  // nothing is streaming. Kept separate from `turns` so an aborted or failed
  // stream never leaves a half turn in the conversation history.
  const [streamingText, setStreamingText] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const streamedRef = useRef('');
  const scrollRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = useCallback(() => {
    const el = scrollRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [turns, busy, streamingText, scrollToBottom]);

  // Leaving the widget cancels an in-flight provider call instead of paying
  // for a response nobody will read.
  useEffect(() => () => abortRef.current?.abort(), []);

  useEffect(() => {
    if (conversationId === shownRef.current) return;
    abortRef.current?.abort();
    shownRef.current = conversationId;
    setTurns([]);
    setError(null);
    if (!conversationId) return;
    let cancelled = false;
    aiApi
      .conversation(conversationId)
      .then((detail) => {
        if (cancelled) return;
        setTurns(
          detail.messages.flatMap((m) => (m.role === 'user' || m.role === 'assistant' ? [{ role: m.role, text: m.content }] : [])),
        );
      })
      .catch((err) => !cancelled && setError(err instanceof Error ? err.message : 'failed'));
    return () => {
      cancelled = true;
    };
  }, [conversationId]);

  useEffect(
    () => () => {
      recognitionRef.current?.abort?.();
      window.speechSynthesis?.cancel();
    },
    [],
  );

  function toggleListening() {
    if (listening) return recognitionRef.current?.stop();
    const Recognition = (window as any).SpeechRecognition ?? (window as any).webkitSpeechRecognition;
    if (!Recognition) return setVoiceError('Voice input is not supported in this browser.');
    const recognition = new Recognition();
    recognitionRef.current = recognition;
    recognition.lang = locale;
    recognition.interimResults = true;
    recognition.onresult = (event: any) =>
      setInput(Array.from(event.results, (result: any) => result[0]?.transcript ?? '').join(' '));
    recognition.onerror = (event: any) => {
      if (event.error !== 'aborted') setVoiceError('We could not hear you. Allow the microphone or type instead.');
    };
    recognition.onend = () => setListening(false);
    setVoiceError(null);
    setListening(true);
    recognition.start();
  }

  function speak(text: string) {
    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const speech = new SpeechSynthesisUtterance(text);
    speech.lang = locale;
    window.speechSynthesis.speak(speech);
  }

  function stop() {
    abortRef.current?.abort();
  }

  async function send(text: string) {
    const message = text.trim();
    if (!message || busy) return;

    const history = turns.map((t) => ({
      role: t.role as 'user' | 'assistant',
      text: t.text,
    }));

    const controller = new AbortController();
    abortRef.current = controller;
    streamedRef.current = '';

    setTurns((prev) => [...prev, { role: 'user', text: message }]);
    setInput('');
    setError(null);
    setBusy(true);
    setStreamingText('');
    scrollToBottom();

    // Signed-in people keep their chats. If saving is not possible the answer still comes.
    let savedId = shownRef.current;
    if (!savedId && isLoggedIn()) {
      try {
        savedId = (await aiApi.createConversation(message.slice(0, 80))).conversation.id as string;
        if (controller.signal.aborted) savedId = null;
        else {
          shownRef.current = savedId;
          onConversationCreated?.(savedId);
        }
      } catch {
        savedId = null;
      }
    }

    try {
      const result = await customerAssistApi.chatStream(
        message,
        { history: history.slice(-8), conversationId: savedId ?? undefined, language: locale },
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
        if (readAloud) speak(result.reply);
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
    setBusy(true);
    try {
      const res = await aiApi.translate({ text: turn.text, targetLanguage: locale });
      const translated = res?.translatedText || res?.raw;
      if (translated) setTurns(prev => prev.map((t,i)=> i===index ? { ...t, text: translated } : t));
    } catch (e:any) {
      setError(e?.message || 'Translation unavailable');
    } finally { setBusy(false); }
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
    <section
      aria-label={tr('Help')}
      className="surface-card flex h-[calc(100dvh-15rem)] min-h-[24rem] flex-col overflow-hidden"
    >
          {/* Messages */}
          <div
            ref={scrollRef}
            className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain bg-canvas px-4 py-4"
          >
            {turns.length === 0 && (
              <>
                <AssistantBubble text={tr(WELCOME)} avatar={<Sparkles className="h-4 w-4" aria-hidden="true" />} />
                <p className="px-1 text-2xs leading-relaxed text-ink-400">
                  {tr('Your messages are processed by an outside AI service, with a summary of your account when you are signed in. Do not share passwords, ID numbers or payment details.')}
                </p>
                <div className="flex flex-wrap gap-2">
                  {QUICK_STARTS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => send(tr(q))}
                      className="rounded-full border border-brand-200 bg-brand-50/70 px-3.5 py-2 text-left text-xs font-semibold text-brand-800 transition hover:border-brand-300 hover:bg-brand-50"
                    >
                      {tr(q)}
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
                  onTranslate={() => void translateTurn(i)}
                  translateLabel={tr('Translate')}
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

            {voiceError && <p className="text-xs text-danger-600" role="alert">{tr(voiceError)}</p>}

            {turns.length > 0 && (
              <button
                type="button"
                aria-pressed={readAloud}
                onClick={() => {
                  if (readAloud) window.speechSynthesis?.cancel();
                  setReadAloud(!readAloud);
                }}
                className={`btn-secondary btn-sm ${readAloud ? 'border-brand-400 text-brand-800' : ''}`}
              >
                {readAloud ? <Volume2 className="h-4 w-4" aria-hidden="true" /> : <VolumeX className="h-4 w-4" aria-hidden="true" />}
                {tr('Read answers aloud')}
              </button>
            )}

            {error && (
              <p className="text-xs text-danger-600" role="alert">
                {tr('We could not get an answer. Check your connection and try again.')}
              </p>
            )}
          </div>

          {/* Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              send(input);
            }}
            className="flex items-center gap-2 border-t border-ink-200 bg-surface px-3 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:pb-3"
          >
            <button
              type="button"
              onClick={toggleListening}
              aria-pressed={listening}
              aria-label={tr(listening ? 'Stop listening' : 'Speak')}
              className={`icon-btn h-11 w-11 shrink-0 ${listening ? 'bg-danger-50 text-danger-700' : ''}`}
            >
              {listening ? <MicOff className="h-5 w-5" aria-hidden="true" /> : <Mic className="h-5 w-5" aria-hidden="true" />}
            </button>
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={tr('Type your question…')}
              aria-label={tr('Type your question…')}
              className="min-w-0 flex-1 rounded-xl border border-ink-200 bg-ink-50/50 px-3.5 py-2.5 text-sm outline-none transition focus:border-brand-400 focus:bg-surface"
            />
            {busy ? (
              <button
                type="button"
                onClick={stop}
                aria-label="Stop generating"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-ink-200 bg-surface text-ink-600 shadow-sm transition hover:bg-ink-50 hover:text-ink-900"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            ) : (
              <button
                type="submit"
                disabled={!input.trim()}
                aria-label="Send"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-700 text-white dark:text-home-night shadow-sm transition hover:bg-brand-800 disabled:opacity-40"
              >
                <ArrowUp className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </form>
    </section>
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
  onTranslate,
  translateLabel,
  busy,
}: {
  text: string;
  result?: CustomerAssistResult;
  onGo: (href: string) => void;
  onRun: (action: CustomerAssistAction) => void;
  onTranslate: () => void;
  translateLabel: string;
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
          disabled={busy}
          onClick={onTranslate}
          className="inline-flex items-center gap-1 rounded-full border border-ink-200 bg-surface px-3 py-1.5 text-xs font-semibold text-ink-600 hover:bg-ink-50"
        >
          <Languages className="h-3 w-3" aria-hidden="true" />
          {translateLabel}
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