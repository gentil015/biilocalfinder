'use client';

import { Avatar } from '@/components/ui/avatar';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useParams } from 'next/navigation';
import { ArrowDown, Copy, Languages, MoreVertical, Pencil, Phone, Reply, ShieldCheck, Trash2, WifiOff, X } from 'lucide-react';
import { useI18n } from '@/components/locale-provider';
import { BackButton } from '@/components/back-button';
import { ReportButton } from '@/components/report-button';
import { useSession } from '@/components/auth-provider';
import { AuthLoading, SignInRequired, useAuthGate } from '@/components/sign-in-required';
import { ChatSheet, SheetRow } from '@/components/chat/chat-sheet';
import { Composer, quickPhrases } from '@/components/chat/composer';
import { MessageBubble, Reactions } from '@/components/chat/message-bubble';
import { PriceAgreementCard, PriceOfferCard, agreementFromMessage } from '@/components/chat/price-cards';
import { HireCheck } from '@/components/chat/hire-check';
import { useChatThread } from '@/components/chat/use-chat-thread';
import { SendQuoteForm } from '@/components/send-quote-form';
import Link from '@/components/link';
import { ApiError, bookingsApi, messagingApi, quotesApi, requestsApi } from '@/lib/api';
import { EDIT_WINDOW_MS, REACTIONS, messagePreview } from '@/lib/chat';
import { offerStatus } from '@/lib/offer-status';
import { formatBusinessName, formatDisplayName } from '@/lib/format';

/** Same calendar day as `d`, ignoring time of day. */
function sameDay(a: Date, b: Date) {
  return (
    a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()
  );
}

function dayLabel(
  date: Date,
  tr: (message: string) => string,
  formatDate: (value: Date | string | number, options?: Intl.DateTimeFormatOptions) => string,
) {
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  if (sameDay(date, today)) return tr('Today');
  if (sameDay(date, yesterday)) return tr('Yesterday');
  return formatDate(date, { weekday: 'short', month: 'short', day: 'numeric' });
}

export default function ConversationThreadPage() {
  const { translateMessage: tr } = useI18n();
  const { id } = useParams<{ id: string }>();
  const { allowed, loading } = useAuthGate();

  if (loading) {
    return (
      <main className="page-narrow py-6 md:py-10">
        <AuthLoading />
      </main>
    );
  }
  if (!allowed) return <SignInRequired title={tr('Conversation')} />;
  // A new key per chat, so nothing typed or queued in one can end up in another.
  return <Thread key={id} id={id} />;
}

function Thread({ id }: { id: string }) {
  const { t, locale, translateMessage: tr, formats } = useI18n();
  const { user } = useSession();
  const [conversation, setConversation] = useState<any>(null);
  const [conversationError, setConversationError] = useState(false);
  // The request with its prices and booking as they are now; a card in the
  // chat only keeps what was true when it was sent.
  const [deal, setDeal] = useState<any>(null);
  const [quoting, setQuoting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [body, setBody] = useState('');
  const [replyTo, setReplyTo] = useState<any | null>(null);
  const [editing, setEditing] = useState<any | null>(null);
  const [selected, setSelected] = useState<any | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [translations, setTranslations] = useState<Record<string, { source: string; text: string }>>({});
  const [translating, setTranslating] = useState<string | null>(null);
  const [assistOpen, setAssistOpen] = useState(false);
  const [assistMode, setAssistMode] = useState<'suggest-reply' | 'summary' | 'clarify' | null>(null);
  const [assistBusy, setAssistBusy] = useState(false);
  const [assistResult, setAssistResult] = useState<any>(null);
  const [assistError, setAssistError] = useState<string | null>(null);
  const [atBottom, setAtBottom] = useState(true);
  const scroller = useRef<HTMLDivElement>(null);
  const stick = useRef(true);
  const keepFrom = useRef<number | null>(null);

  const loadConversation = useCallback(
    () =>
      messagingApi
        .conversation(id)
        .then(async (data) => {
          setConversation(data);
          setConversationError(false);
          const requestId = data?.serviceRequest?.id;
          if (!requestId) return;
          const now = await requestsApi.negotiation(requestId).catch(() => null);
          if (now) setDeal(now);
        })
        .catch(() => setConversationError(true)),
    [id],
  );
  const onPricing = useCallback(() => void loadConversation(), [loadConversation]);
  useEffect(() => void loadConversation(), [loadConversation]);

  const thread = useChatThread({ id, userId: user?.id, enabled: true, onPricing });
  const { messages, outbox, partnerReadAt } = thread;

  // Follow new messages only when the reader is already at the end; someone
  // reading older messages must not be pulled away.
  useEffect(() => {
    const element = scroller.current;
    if (!element) return;
    if (keepFrom.current !== null) {
      element.scrollTop = element.scrollHeight - keepFrom.current;
      keepFrom.current = null;
    } else if (stick.current) {
      element.scrollTop = element.scrollHeight;
    }
  }, [messages, outbox, thread.typing]);

  // A photo that finishes loading makes the list taller.
  useEffect(() => {
    const element = scroller.current;
    if (!element) return;
    const settle = () => {
      if (stick.current) element.scrollTop = element.scrollHeight;
    };
    element.addEventListener('load', settle, true);
    return () => element.removeEventListener('load', settle, true);
  }, []);

  function toBottom() {
    stick.current = true;
    setAtBottom(true);
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: 'smooth' });
  }

  function openReply(messageId: string) {
    document.getElementById(`message-${messageId}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  const participants: any[] = conversation?.participants ?? [];
  const isProvider = participants.some((p) => p?.provider?.user?.id === user?.id) || user?.role === 'PROVIDER';

  const counterpart = useMemo(() => {
    const list = conversation?.participants ?? [];
    const other =
      list.find((p: any) => p?.provider?.user?.id && p.provider.user.id !== user?.id)?.provider ??
      list.find((p: any) => p?.client?.user?.id && p.client.user.id !== user?.id)?.client;
    const profile = other?.user ?? messages.find((m) => m?.sender?.id && m.sender.id !== user?.id)?.sender;
    if (!profile) return null;
    const name = other?.businessName
      ? formatBusinessName(other.businessName)
      : formatDisplayName(`${profile.firstName ?? ''} ${profile.lastName ?? ''}`.trim());
    return { id: profile.id, name: name || tr('Conversation'), avatarUrl: profile.avatarUrl };
  }, [conversation, messages, user?.id, tr]);
  // Chats from before every chat belonged to a request: to read only.
  const readOnly = !!conversation && !conversation.serviceRequest;
  const booking = deal?.booking ?? null;
  const role = deal?.viewerRole ?? (isProvider ? 'PROVIDER' : 'CLIENT');
  const canQuote =
    role === 'PROVIDER' &&
    ['OPEN', 'QUOTED', 'NEGOTIATING'].includes(deal?.request?.status) &&
    !deal.quotes.some((quote: any) => quote.status === 'PENDING' && offerStatus(quote, null, role).status !== 'EXPIRED');
  // Once there is a booking, the reasons to book are old news.
  const notBooked = ['OPEN', 'QUOTED', 'NEGOTIATING'].includes(deal?.request?.status ?? conversation?.serviceRequest?.status);
  const lastBookingCard = messages.filter((m) => m.kind === 'PRICE_AGREEMENT' || m.kind === 'BOOKING_CONFIRMED').pop()?.id;
  const online = !!counterpart?.id && thread.onlineIds.has(counterpart.id);

  // Sent messages and the ones still on their way are one list to the reader.
  const days = useMemo(() => {
    const waiting = outbox.map((item) => ({
      id: item.clientMessageId,
      senderId: user?.id,
      createdAt: item.createdAt,
      body: item.body,
      latitude: item.location?.latitude,
      longitude: item.location?.longitude,
      locationLabel: item.location?.label,
      replyTo: item.replyTo,
      attachments: (item.files ?? []).map(({ file, url, durationMs }) => ({
        id: url,
        url,
        mimeType: file.type,
        fileName: file.name,
        durationMs,
      })),
      outbox: item,
    }));
    const out: { label: string; items: any[] }[] = [];
    for (const m of [...messages, ...waiting]) {
      const date = new Date(m.createdAt);
      const last = out[out.length - 1];
      if (last && sameDay(new Date(last.items[0].createdAt), date)) last.items.push(m);
      else out.push({ label: dayLabel(date, tr, formats.date), items: [m] });
    }
    return out;
  }, [messages, outbox, user?.id, tr, formats.date]);

  function changeBody(value: string) {
    setBody(value);
    if (!editing) thread.setTypingState(value.trim().length > 0);
  }

  function closeContext() {
    if (editing) setBody('');
    setEditing(null);
    setReplyTo(null);
  }

  /** Runs an action and tells the person in words when it did not work. */
  async function attempt(action: () => Promise<unknown>, fallback: string): Promise<boolean> {
    setNotice(null);
    try {
      await action();
      return true;
    } catch (error) {
      setNotice(error instanceof ApiError && error.status ? tr(error.message) : fallback);
      return false;
    }
  }

  async function offer(action: () => Promise<unknown>, fallback: string) {
    if (busy) return;
    setBusy(true);
    if (await attempt(action, fallback)) {
      await Promise.all([thread.refresh(true), loadConversation()]);
    }
    setBusy(false);
  }

  async function react(message: any, emoji: string) {
    setSelected(null);
    const current = message.reactions?.find((reaction: any) => reaction.userId === user?.id)?.emoji;
    await attempt(
      async () => thread.receive([await messagingApi.react(id, message.id, current === emoji ? null : emoji)]),
      tr('That did not work. Check your internet and try again.'),
    );
  }

  // The translation sits beside the untouched original.
  async function toggleTranslation(message: any) {
    if (translations[message.id]?.source === message.body) {
      setTranslations(({ [message.id]: _hidden, ...rest }) => rest);
      return;
    }
    setTranslating(message.id);
    await attempt(async () => {
      const result = await messagingApi.translateMessage(id, message.id, locale);
      setTranslations((all) => ({ ...all, [message.id]: { source: message.body, text: result.translatedText } }));
    }, tr('Translation is unavailable right now. Try again.'));
    setTranslating(null);
  }

  // Drafting help only ever fills the text box; it never sends.
  async function runAssist(mode: 'suggest-reply' | 'summary' | 'clarify') {
    if (assistBusy) return;
    setAssistOpen(true);
    setAssistMode(mode);
    setAssistBusy(true);
    setAssistResult(null);
    setAssistError(null);
    try {
      setAssistResult(await messagingApi.assist(id, { mode, language: locale }));
    } catch (error) {
      setAssistError(
        error instanceof ApiError ? tr(error.message) : tr('The assistant is unavailable right now. Try again.'),
      );
    } finally {
      setAssistBusy(false);
    }
  }

  const selectedMine = selected?.senderId === user?.id;
  const canEdit =
    !readOnly &&
    selectedMine &&
    selected?.kind === 'TEXT' &&
    !!selected.body?.trim() &&
    selected.latitude == null &&
    Date.now() - new Date(selected.createdAt).getTime() < EDIT_WINDOW_MS;

  return (
    <div className="mx-auto flex h-[calc(100dvh-8.5rem)] w-full max-w-3xl flex-col px-4 py-4 md:h-[calc(100dvh-4.25rem)]">
      <header className="mb-3 flex shrink-0 items-center gap-3">
        <BackButton variant="icon" label={tr('Back to conversations')} fallbackHref="/messages" />
        {counterpart && (
          <>
            <span className="relative h-10 w-10 shrink-0">
              <Avatar src={counterpart.avatarUrl} name={counterpart.name} className="h-full w-full text-sm" />
              {online && (
                <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-surface bg-success-500" aria-hidden="true" />
              )}
            </span>
            <div className="min-w-0 flex-1">
              <h1 className="truncate font-display text-base font-bold text-ink-950" title={counterpart.name}>
                {counterpart.name}
              </h1>
              <p className="truncate text-sm text-ink-600" aria-live="polite">
                {thread.typing ? tr('Typing…') : online ? tr('Online') : conversation?.serviceRequest?.title ?? ''}
              </p>
            </div>
            {conversation?.contactPhone && (
              <a
                href={`tel:${conversation.contactPhone}`}
                className="btn-secondary h-11 shrink-0"
                aria-label={`${tr('Call')} ${counterpart.name}`}
              >
                <Phone className="h-4 w-4" aria-hidden="true" />
                {tr('Call')}
              </a>
            )}
          </>
        )}
      </header>

      {conversationError && !thread.failed && (
        <div className="alert alert-warning mb-2 shrink-0 text-sm" role="status">
          <span className="flex-1">
            {tr('Conversation details could not be loaded. The messages below are still current.')}
          </span>
          <button
            type="button"
            className="btn-secondary btn-sm"
            onClick={() => {
              void loadConversation();
            }}
          >
            {tr('Try again')}
          </button>
        </div>
      )}

      {notBooked && (
        <p role="note" className="mt-2 flex shrink-0 items-center gap-2 rounded-lg bg-brand-50 px-3 py-2 text-sm text-ink-900">
          <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
          {tr('Book here to get a written price, dispute support and the right to leave a review.')}
        </p>
      )}

      {thread.offline && (
        <p className="alert alert-warning mb-2 shrink-0 text-sm" role="status">
          <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
          {tr('No internet. Your messages will be sent when you are back online.')}
        </p>
      )}

      <div className="relative min-h-0 flex-1">
        <div
          ref={scroller}
          onScroll={(event) => {
            const element = event.currentTarget;
            const near = element.scrollHeight - element.scrollTop - element.clientHeight < 80;
            stick.current = near;
            setAtBottom(near);
          }}
          className="relative h-full overflow-y-auto overscroll-contain pb-2"
          role="log"
          aria-live="polite"
          aria-label={tr('Messages')}
        >
          {thread.hasOlder && (
            <button
              type="button"
              className="btn-secondary btn-sm mx-auto mb-2 flex"
              disabled={thread.loadingOlder}
              onClick={() => {
                keepFrom.current = scroller.current ? scroller.current.scrollHeight - scroller.current.scrollTop : null;
                stick.current = false;
                void thread.loadOlder();
              }}
            >
              {tr(thread.loadingOlder ? 'Loading messages…' : 'Show older messages')}
            </button>
          )}
          {thread.loading ? (
            <p className="py-10 text-center text-sm text-ink-600">{tr('Loading messages…')}</p>
          ) : thread.failed && messages.length === 0 ? (
            <div className="py-10 text-center" role="alert">
              <p className="text-sm font-semibold text-ink-800">{tr('We couldn’t load this conversation.')}</p>
              <p className="mt-1 text-sm text-ink-600">{tr('Check your connection and try again.')}</p>
              <button type="button" className="btn-secondary btn-sm mt-3" onClick={() => void thread.refresh()}>
                {tr('Try again')}
              </button>
            </div>
          ) : days.length === 0 ? (
            <div className="py-8 text-center">
              <p className="text-sm text-ink-600">{tr('No messages yet. Say hello to get started.')}</p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                {quickPhrases(isProvider)
                  .slice(0, 3)
                  .map((phrase) => (
                    <button key={phrase} type="button" className="btn-secondary btn-sm" onClick={() => changeBody(tr(phrase))}>
                      {tr(phrase)}
                    </button>
                  ))}
              </div>
            </div>
          ) : (
            days.map((day) => (
              <section key={day.items[0].id}>
                <p className="my-3 text-center text-xs font-semibold text-ink-600">{day.label}</p>
                <ul className="space-y-2.5">
                  {day.items.map((m) => {
                    const mine = m.senderId === user?.id;
                    const queued = m.outbox;
                    const card = m.kind && m.kind !== 'TEXT';
                    const read = !!partnerReadAt && m.createdAt <= partnerReadAt;
                    const translation = translations[m.id];
                    const quote = deal?.quotes.find((q: any) => q.id === m.quote?.id) ?? m.quote;
                    const revision = quote?.revisions?.find((r: any) => r.id === m.quoteRevision?.id) ?? m.quoteRevision;
                    const state = quote ? offerStatus(quote, revision, role) : null;
                    const canAnswer = !mine && !readOnly && !!state?.canAnswer;
                    return (
                      <li key={m.id} id={`message-${m.id}`} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                        <div
                          className={`flex min-w-0 flex-col ${card ? 'w-full max-w-[85%]' : 'max-w-[85%] sm:max-w-[75%]'} ${
                            mine ? 'items-end' : 'items-start'
                          }`}
                        >
                          {m.kind === 'PRICE_OFFER' && state ? (
                            <PriceOfferCard
                              message={{ id: m.id, quote, quoteRevision: revision }}
                              status={state.status}
                              canAccept={canAnswer}
                              canSuggest={canAnswer}
                              busy={busy}
                              onAccept={() =>
                                void offer(() => quotesApi.accept(quote.id, revision?.id), t('pricing.errorOffer'))
                              }
                              onSuggest={(price, note) =>
                                void offer(async () => {
                                  if (revision?.status === 'PENDING') {
                                    await quotesApi.rejectRevision(revision.id);
                                  }
                                  await quotesApi.proposeRevision(quote.id, {
                                    price: Number(price),
                                    message: note.trim() || undefined,
                                  });
                                }, t('pricing.errorSuggestion'))
                              }
                            />
                          ) : (m.kind === 'PRICE_AGREEMENT' && (m.agreement || deal?.agreement)) || m.kind === 'BOOKING_CONFIRMED' ? (
                            <PriceAgreementCard
                              agreement={agreementFromMessage(m) ?? deal?.agreement}
                              place={quote?.place}
                              booking={m.id === lastBookingCard ? booking : null}
                              busy={busy}
                              onConfirm={() =>
                                booking &&
                                void offer(
                                  () => bookingsApi.updateStatus(booking.id, 'CONFIRMED'),
                                  t('pricing.errorConfirmation'),
                                )
                              }
                            />
                          ) : (
                            <div className={`flex max-w-full items-center gap-0.5 ${mine ? 'flex-row-reverse' : ''}`}>
                              <MessageBubble
                                message={m}
                                mine={mine}
                                status={queued ? queued.status : mine ? (read ? 'read' : 'sent') : undefined}
                                translation={translation?.source === m.body ? translation?.text : undefined}
                                onOpenReply={openReply}
                              />
                              {!queued && !m.deletedAt && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setConfirmDelete(false);
                                    setSelected(m);
                                  }}
                                  aria-label={tr('Message options')}
                                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ink-400 hover:bg-ink-100 hover:text-ink-700"
                                >
                                  <MoreVertical className="h-4 w-4" aria-hidden="true" />
                                </button>
                              )}
                            </div>
                          )}
                          <Reactions reactions={m.reactions} userId={user?.id} />
                          {queued?.status === 'failed' && (
                            <div className="mt-1 flex flex-wrap items-center justify-end gap-2" role="alert">
                              <span className="text-sm text-danger-700">
                                {queued.error ? tr(queued.error) : tr('This message was not sent.')}
                              </span>
                              <button type="button" className="btn-secondary btn-sm" onClick={() => thread.retry(m.id)}>
                                {tr('Try again')}
                              </button>
                              <button type="button" className="btn-ghost btn-sm" onClick={() => thread.discard(m.id)}>
                                {tr('Delete')}
                              </button>
                            </div>
                          )}
                          {!mine && !card && m.body?.trim() && m.latitude == null && (
                            <button
                              type="button"
                              onClick={() => void toggleTranslation(m)}
                              disabled={translating === m.id}
                              className="inline-flex min-h-11 items-center gap-1 px-1 text-sm font-semibold text-ink-600 hover:text-brand-700 disabled:opacity-60"
                            >
                              <Languages className="h-3.5 w-3.5" aria-hidden="true" />
                              {tr(
                                translating === m.id
                                  ? 'Translating…'
                                  : translation?.source === m.body
                                    ? 'Hide translation'
                                    : 'Translate',
                              )}
                            </button>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))
          )}

          {thread.typing && (
            <p className="mt-2 inline-flex gap-1 rounded-lg rounded-bl-md bg-ink-100 px-4 py-3" aria-hidden="true">
              {[0, 150, 300].map((delay) => (
                <span
                  key={delay}
                  className="h-1.5 w-1.5 animate-pulse rounded-full bg-ink-500"
                  style={{ animationDelay: `${delay}ms` }}
                />
              ))}
            </p>
          )}
        </div>
        {!atBottom && days.length > 0 && (
          <button
            type="button"
            onClick={toBottom}
            aria-label={tr('Go to the newest message')}
            className="btn-secondary absolute bottom-3 right-3 h-11 w-11 rounded-full !px-0"
          >
            <ArrowDown className="h-5 w-5" aria-hidden="true" />
          </button>
        )}
      </div>

      {notice && (
        <p className="error-text mt-2 shrink-0" role="alert">
          {notice}
        </p>
      )}

      {assistOpen && (
        <div className="relative max-h-[40%] shrink-0 overflow-y-auto">
          <button
            type="button"
            onClick={() => setAssistOpen(false)}
            aria-label={tr('Hide assistant')}
            className="btn-ghost absolute right-1 top-3 h-9 w-9 !px-0"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        {assistOpen && (
          <div className="mt-2 rounded-lg border border-brand-200 bg-brand-50/50 p-3 pr-11" role="status" aria-live="polite">
            {assistBusy && (
              <p className="flex items-center gap-2 text-sm font-semibold text-ink-700">
                <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-brand-300 border-t-brand-700" aria-hidden="true" />
                {assistMode === 'summary'
                  ? tr('Summarizing the conversation…')
                  : assistMode === 'clarify'
                    ? tr('Checking what is still unclear…')
                    : tr('Drafting a reply…')}
              </p>
            )}
            {assistError && !assistBusy && (
              <p className="text-sm text-danger-700" role="alert">
                {assistError}
              </p>
            )}
            {assistResult && !assistBusy && assistResult.mode === 'suggest-reply' && (
              <div>
                <p className="text-sm text-ink-900">{assistResult.draft}</p>
                {assistResult.notes && (
                  <p className="mt-1 text-sm text-ink-600">
                    <span className="font-semibold">{tr('Tip')}:</span> {assistResult.notes}
                  </p>
                )}
                <div className="mt-2 flex flex-wrap gap-2">
                  <button
                    type="button"
                    className="btn-primary btn-sm"
                    onClick={() => {
                      setBody(assistResult.draft ?? '');
                      setAssistOpen(false);
                    }}
                  >
                    {tr('Use this draft')}
                  </button>
                  <span className="self-center text-xs text-ink-600">
                    {tr('Edit it in the box below before sending.')}
                  </span>
                </div>
              </div>
            )}
            {assistResult && !assistBusy && assistResult.mode === 'summary' && (
              <div className="space-y-2 text-sm text-ink-800">
                {assistResult.summary && <p className="leading-relaxed">{assistResult.summary}</p>}
                {!!assistResult.points?.length && (
                  <ul className="list-disc space-y-0.5 pl-4">
                    {assistResult.points.map((point: string) => (
                      <li key={point}>{point}</li>
                    ))}
                  </ul>
                )}
                {!!assistResult.openQuestions?.length && (
                  <div>
                    <p className="text-sm font-semibold text-ink-600">
                      {tr('Still open')}
                    </p>
                    <ul className="mt-0.5 list-disc space-y-0.5 pl-4">
                      {assistResult.openQuestions.map((q: string) => (
                        <li key={q}>{q}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {!!assistResult.nextSteps?.length && (
                  <div>
                    <p className="text-sm font-semibold text-ink-600">
                      {tr('Next steps')}
                    </p>
                    <ul className="mt-0.5 list-disc space-y-0.5 pl-4">
                      {assistResult.nextSteps.map((step: string) => (
                        <li key={step}>{step}</li>
                      ))}
                    </ul>
                  </div>
                )}
                <p className="text-xs text-ink-600">
                  {tr('This summary is for your reference only and does not confirm any agreement.')}
                </p>
              </div>
            )}
            {assistResult && !assistBusy && assistResult.mode === 'clarify' && (
              <div className="text-sm text-ink-800">
                {assistResult.questions?.length ? (
                  <>
                    <p className="text-sm font-semibold text-ink-600">
                      {tr('You could ask')}
                    </p>
                    <ul className="mt-1 space-y-1.5">
                      {assistResult.questions.map((question: string) => (
                        <li key={question}>
                          <button
                            type="button"
                            className="text-left font-semibold text-brand-800 underline-offset-2 hover:underline"
                            onClick={() => {
                              setBody(question);
                              setAssistOpen(false);
                            }}
                          >
                            {question}
                          </button>
                        </li>
                      ))}
                    </ul>
                  </>
                ) : (
                  <p>{tr('Everything important seems clear. No extra questions needed.')}</p>
                )}
              </div>
            )}
          </div>
        )}
        </div>
      )}

      {conversation?.hire && counterpart && (
        <HireCheck
          conversationId={id}
          hire={conversation.hire}
          name={counterpart.name}
          request={deal?.request}
          offered={deal?.quotes?.find((quote: any) => quote.providerId === conversation.provider?.id && quote.status === 'PENDING')?.price}
          onChanged={() => void Promise.all([thread.refresh(true), loadConversation()])}
        />
      )}
      {canQuote && !conversation?.hire && (
        <div className="mt-2 flex shrink-0 items-center justify-between gap-3 rounded-lg bg-brand-50 px-4 py-2">
          <p className="text-md text-ink-900">{tr('Ready to give a price? The client can accept it here.')}</p>
          <button type="button" className="btn-primary shrink-0" onClick={() => setQuoting(true)}>{tr('Send quote')}</button>
        </div>
      )}
      {quoting && canQuote && (
        <ChatSheet title={tr('Send quote')} onClose={() => setQuoting(false)}>
          <SendQuoteForm
            inChat
            request={deal.request}
            onSent={() => {
              setQuoting(false);
              stick.current = true;
              void Promise.all([thread.refresh(true), loadConversation()]);
            }}
          />
        </ChatSheet>
      )}

      {readOnly ? (
        <div className="surface-card mt-2 shrink-0 p-4" role="note">
          <p className="text-md text-ink-700">{tr('This is an old chat. You can read it, but not write in it.')}</p>
          {!isProvider && conversation.provider?.id && (
            <Link href={`/requests/new?providerId=${conversation.provider.id}`} className="btn-primary mt-3 w-full">{tr('Ask for a price')}</Link>
          )}
        </div>
      ) : <Composer
        body={body}
        onBody={changeBody}
        isProvider={isProvider}
        replyTo={replyTo}
        editing={editing}
        onCancelContext={closeContext}
        onAssist={(mode) => void runAssist(mode)}
        onSend={(message) => {
          stick.current = true;
          thread.send({ ...message, ...(replyTo ? { replyTo } : {}) });
          thread.setTypingState(false);
          if (message.body || message.files?.length) setBody(message.body ? '' : body);
          setReplyTo(null);
          setNotice(null);
        }}
        onSaveEdit={(text) => {
          const target = editing;
          void attempt(
            async () => thread.receive([await messagingApi.editMessage(id, target.id, text)]),
            tr('That did not work. Check your internet and try again.'),
          ).then((saved) => {
            if (saved) closeContext();
          });
        }}
      />}

      {selected && (
        <ChatSheet title={tr(confirmDelete ? 'Delete this message?' : 'Message options')} onClose={() => setSelected(null)}>
          {confirmDelete ? (
            <>
              <p className="text-sm text-ink-600">
                {tr('Both of you will stop seeing it. The chat will show that a message was deleted.')}
              </p>
              <div className="mt-4 flex gap-2">
                <button
                  type="button"
                  className="btn-danger flex-1"
                  onClick={() => {
                    const target = selected;
                    setSelected(null);
                    void attempt(
                      async () => thread.receive([await messagingApi.deleteMessage(id, target.id)]),
                      tr('That did not work. Check your internet and try again.'),
                    );
                  }}
                >
                  {tr('Delete')}
                </button>
                <button type="button" className="btn-secondary flex-1" onClick={() => setConfirmDelete(false)}>
                  {tr('Cancel')}
                </button>
              </div>
            </>
          ) : (
            <>
              <p className="line-clamp-2 text-sm text-ink-600">{messagePreview(selected, tr)}</p>
              <div className="my-3 flex justify-between" role="group" aria-label={tr('React')}>
                {REACTIONS.map((emoji) => {
                  const active = selected.reactions?.some((r: any) => r.userId === user?.id && r.emoji === emoji);
                  return (
                    <button
                      key={emoji}
                      type="button"
                      aria-pressed={active}
                      aria-label={emoji}
                      onClick={() => void react(selected, emoji)}
                      className={`flex h-12 w-12 items-center justify-center rounded-full text-2xl hover:bg-ink-100 ${active ? 'bg-brand-100' : ''}`}
                    >
                      {emoji}
                    </button>
                  );
                })}
              </div>
              {!readOnly && (
                <SheetRow
                  icon={<Reply className="h-5 w-5" />}
                  label={tr('Reply')}
                  onClick={() => {
                    if (editing) setBody('');
                    setEditing(null);
                    setReplyTo(selected);
                    setSelected(null);
                  }}
                />
              )}
              {selected.body?.trim() && (
                <SheetRow
                  icon={<Copy className="h-5 w-5" />}
                  label={tr('Copy')}
                  onClick={() => {
                    const text = selected.body;
                    setSelected(null);
                    void attempt(() => navigator.clipboard.writeText(text), tr('Your browser did not allow copying.'));
                  }}
                />
              )}
              {canEdit && (
                <SheetRow
                  icon={<Pencil className="h-5 w-5" />}
                  label={tr('Edit')}
                  onClick={() => {
                    setReplyTo(null);
                    setEditing(selected);
                    setBody(selected.body);
                    setSelected(null);
                  }}
                />
              )}
              {selectedMine && selected.kind === 'TEXT' && (
                <SheetRow
                  icon={<Trash2 className="h-5 w-5" />}
                  label={tr('Delete')}
                  danger
                  onClick={() => setConfirmDelete(true)}
                />
              )}
              {!selectedMine && (
                <ReportButton
                  targetType="MESSAGE"
                  targetId={selected.id}
                  label={tr('Report')}
                  className="flex min-h-[3.25rem] w-full items-center gap-5 px-5 text-sm font-semibold text-danger-700"
                />
              )}
            </>
          )}
        </ChatSheet>
      )}
    </div>
  );
}
