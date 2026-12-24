'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useParams } from 'next/navigation';
import { useI18n } from '@/components/locale-provider';
import { Languages, Paperclip, Send, Sparkles, X } from 'lucide-react';
import { BackButton } from '@/components/back-button';
import { ReportButton } from '@/components/report-button';
import {
  ApiError,
  bookingsApi,
  messagingApi,
  quotesApi,
  requestsApi,
  type UploadedMessageAttachment,
} from '@/lib/api';
import { useMoneyLabel } from '@/components/pricing';
import { getSocket } from '@/lib/socket';
import { useSession } from '@/components/auth-provider';
import { FieldLabel } from '@/components/ui/field-label';
import { formatBusinessName, formatDisplayName } from '@/lib/format';
import { AuthLoading, SignInRequired, useAuthGate } from '@/components/sign-in-required';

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

function senderName(m: any, mine: boolean, tr: (message: string) => string) {
  if (mine) return tr('You');
  const s = m?.sender;
  if (!s) return tr('Them');
  const name = formatDisplayName(`${s.firstName ?? ''} ${s.lastName ?? ''}`.trim());
  return name || tr('Them');
}

function AttachmentMedia({ attachment }: { attachment: any }) {
  if (attachment.mimeType?.startsWith('video/')) {
    return (
      <video
        src={attachment.url}
        controls
        preload="metadata"
        className="max-h-72 w-full rounded-xl bg-home-night object-contain"
      />
    );
  }
  return (
    <a href={attachment.url} target="_blank" rel="noreferrer" className="block">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={attachment.url}
        alt=""
        loading="lazy"
        decoding="async"
        className="max-h-72 w-full rounded-xl object-cover"
      />
    </a>
  );
}

function PriceOfferCard({
  message,
  canAccept,
  canSuggest,
  busy,
  onAccept,
  onSuggest,
}: {
  message: any;
  canAccept: boolean;
  canSuggest: boolean;
  busy: boolean;
  onAccept: () => void;
  onSuggest: (price: string, note: string) => void;
}) {
  const { t, formats } = useI18n();
  const money = useMoneyLabel();
  const [suggesting, setSuggesting] = useState(false);
  const [price, setPrice] = useState('');
  const [note, setNote] = useState('');
  const revision = message.quoteRevision;
  const quote = message.quote;
  const priceValue = revision?.price ?? quote?.price;
  const currency = quote?.currency ?? null;
  const conditions = revision?.message || quote?.description || t('pricing.noConditions');

  return (
    <div className="w-full max-w-sm rounded-2xl border border-brand-200 bg-surface p-4 shadow-xs">
      <p className="eyebrow-muted">{t('pricing.servicePriceOffer')}</p>
      <p className="mt-1.5 font-display text-2xl font-extrabold tabular tracking-tight text-ink-950">
        {priceValue != null ? money(priceValue, currency) : t('pricing.priceUnavailable')}
      </p>
      <p className="mt-2 whitespace-pre-line text-xs leading-relaxed text-ink-600">{conditions}</p>
      {(canAccept || canSuggest) && (
        <div className="mt-3 space-y-3 border-t border-ink-100 pt-3">
          <div className="flex flex-wrap gap-2">
            {canAccept && (
              <button type="button" disabled={busy} onClick={onAccept} className="btn-primary btn-sm">
                {t('pricing.acceptPrice')}
              </button>
            )}
            {canSuggest && (
              <button type="button" disabled={busy} onClick={() => setSuggesting((open) => !open)} className="btn-secondary btn-sm">
                {t('pricing.suggestAnotherPrice')}
              </button>
            )}
          </div>
          {canSuggest && suggesting && (
            <form
              className="space-y-2"
              onSubmit={(e) => {
                e.preventDefault();
                onSuggest(price, note);
                setPrice('');
                setNote('');
                setSuggesting(false);
              }}
            >
              <FieldLabel
                htmlFor={`offer-price-${message.id}`}
                label={t('pricing.yourPrice')}
                required
              />
              <input
                id={`offer-price-${message.id}`}
                type="number"
                min={0}
                required
                placeholder={t('pricing.yourPrice')}
                value={price}
                onChange={(e) => setPrice(e.target.value)}
              />
              <FieldLabel
                htmlFor={`offer-note-${message.id}`}
                label={t('pricing.conditions')}
                optional
              />
              <textarea
                id={`offer-note-${message.id}`}
                rows={2}
                placeholder={t('pricing.conditions')}
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
              <button type="submit" disabled={busy} className="btn-primary btn-sm w-full">
                {t('pricing.sendSuggestion')}
              </button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}

function PriceAgreementCard({
  agreement,
  confirmed,
  canConfirm,
  busy,
  onConfirm,
}: {
  agreement: any;
  confirmed: boolean;
  canConfirm: boolean;
  busy: boolean;
  onConfirm: () => void;
}) {
  const { t } = useI18n();
  const money = useMoneyLabel();
  return (
    <div className="w-full max-w-sm rounded-2xl border border-success-200 bg-success-50 p-4 shadow-xs">
      <p className="eyebrow-muted text-success-700">{confirmed ? t('pricing.bookingConfirmed') : t('pricing.priceAgreed')}</p>
      <p className="mt-1.5 text-xs font-semibold text-ink-500">{t('pricing.finalAmount')}</p>
      <p className="font-display text-2xl font-extrabold tabular tracking-tight text-ink-950">
        {money(agreement?.finalPrice, agreement?.currency)}
      </p>
      <p className="mt-2 whitespace-pre-line text-xs leading-relaxed text-ink-600">
        {agreement?.conditions || t('pricing.noConditions')}
      </p>
      {canConfirm && !confirmed && (
        <button type="button" disabled={busy} onClick={onConfirm} className="btn-primary btn-sm mt-3 w-full">
          {t('pricing.confirmBooking')}
        </button>
      )}
    </div>
  );
}

function agreementFromMessage(message: any) {
  if (message.agreement) return message.agreement;
  if (message.quote) {
    return {
      finalPrice: message.quote.price,
      currency: message.quote.currency,
      conditions: message.quote.description,
    };
  }
  return null;
}

export default function ConversationThreadPage() {
  const { t, locale, translateMessage: tr, formats } = useI18n();
  const { id } = useParams<{ id: string }>();
  const { user } = useSession();
  const { allowed, loading: authLoading } = useAuthGate();
  const [messages, setMessages] = useState<any[]>([]);
  const [messagesLoading, setMessagesLoading] = useState(true);
  const [messagesError, setMessagesError] = useState(false);
  const [conversation, setConversation] = useState<any>(null);
  const [conversationError, setConversationError] = useState(false);
  const [body, setBody] = useState('');
  const [othersTyping, setOthersTyping] = useState(false);
  const [pendingAttachments, setPendingAttachments] = useState<UploadedMessageAttachment[]>([]);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [booking, setBooking] = useState<{ id: string; status: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [cardError, setCardError] = useState<string | null>(null);
  const [agreement, setAgreement] = useState<any>(null);
  const [translations, setTranslations] = useState<Record<string, any>>({});
  const [translating, setTranslating] = useState<string | null>(null);
  const [translationError, setTranslationError] = useState<string | null>(null);
  const [assistOpen, setAssistOpen] = useState(false);
  const [assistMode, setAssistMode] = useState<'suggest-reply' | 'summary' | 'clarify' | null>(null);
  const [assistBusy, setAssistBusy] = useState(false);
  const [assistResult, setAssistResult] = useState<any>(null);
  const [assistError, setAssistError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  function loadNegotiation(requestId: string) {
    requestsApi
      .negotiation(requestId)
      .then((data) => {
        setBooking(data?.booking ? { id: data.booking.id, status: data.booking.status } : null);
        setAgreement(data?.agreement ?? null);
      })
      .catch(() => {
        setBooking(null);
        setAgreement(null);
      });
  }

  const loadMessages = useCallback(
    () =>
      messagingApi
        .messages(id)
        .then((items) => {
          setMessages(items);
          setMessagesError(false);
        })
        .catch(() => setMessagesError(true)),
    [id],
  );

  useEffect(() => {
    if (!allowed) return;
    setMessagesLoading(true);
    void loadMessages().finally(() => setMessagesLoading(false));
    // Participants are the source of truth for the header: a brand-new thread
    // contains only the client's own opening message, so deriving the
    // counterpart from incoming messages alone would render a blank title.
    messagingApi
      .conversation(id)
      .then((data) => {
        setConversation(data);
        setConversationError(false);
        if (data?.serviceRequest?.id) loadNegotiation(data.serviceRequest.id);
      })
      .catch(() => setConversationError(true));
    messagingApi.markRead(id).catch(() => {});

    const socket = getSocket();
    if (!socket) return;

    socket.emit('conversation:join', id);

    const onNewMessage = (message: any) => {
      if (message.conversationId !== id) return;
      setMessages((prev) => (prev.some((item) => item.id === message.id) ? prev : [...prev, message]));
      if (message.kind === 'PRICE_AGREEMENT' || message.kind === 'BOOKING_CONFIRMED') {
        messagingApi
          .conversation(id)
          .then((data) => {
            if (data?.serviceRequest?.id) loadNegotiation(data.serviceRequest.id);
          })
          .catch(() => {});
      }
    };
    const onTyping = (payload: { userId?: string; isTyping: boolean }) => {
      if (payload.userId && payload.userId === user?.id) return;
      setOthersTyping(payload.isTyping);
    };
    const onConversationUpdated = (payload?: { conversationId?: string }) => {
      if (payload?.conversationId && payload.conversationId !== id) return;
      messagingApi.messages(id).then(setMessages).catch(() => {});
    };

    socket.on('message:new', onNewMessage);
    socket.on('typing', onTyping);
    socket.on('conversation:updated', onConversationUpdated);
    return () => {
      socket.emit('conversation:leave', id);
      socket.off('message:new', onNewMessage);
      socket.off('typing', onTyping);
      socket.off('conversation:updated', onConversationUpdated);
    };
  }, [allowed, id, user?.id, loadMessages]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  function onTypingChange(value: string) {
    setBody(value);
    getSocket()?.emit('typing', { conversationId: id, isTyping: value.length > 0 });
  }

  async function handleFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    const remaining = 5 - pendingAttachments.length;
    if (remaining <= 0) {
      setUploadError('You can attach up to 5 files to a message.');
      return;
    }
    setUploading(true);
    setUploadError(null);
    try {
      const uploaded: UploadedMessageAttachment[] = [];
      for (const file of Array.from(files).slice(0, remaining)) {
        uploaded.push(await messagingApi.uploadAttachment(id, file));
      }
      setPendingAttachments((prev) => [...prev, ...uploaded]);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Could not upload that file.');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }

  function removePending(storageKey: string) {
    setPendingAttachments((prev) => prev.filter((a) => a.storageKey !== storageKey));
  }

  async function send() {
    const text = body.trim();
    if (!text && pendingAttachments.length === 0) return;
    const socket = getSocket();
    const attachments = pendingAttachments.map((a) => ({ storageKey: a.storageKey }));
    const previousBody = body;
    const previousAttachments = pendingAttachments;
    setBody('');
    setPendingAttachments([]);
    setUploadError(null);
    try {
      if (socket?.connected) {
        const message = await new Promise<any>((resolve, reject) => {
          const timer = setTimeout(() => reject(new Error('Message delivery timed out')), 8000);
          socket.emit('message:send', { conversationId: id, body: text, attachments }, (ack: any) => {
            clearTimeout(timer);
            resolve(ack);
          });
        });
        if (message?.status === 'error' || message instanceof Error) {
          throw new Error(message?.message || 'Could not send that message.');
        }
        if (message?.id) {
          setMessages((prev) => (prev.some((item) => item.id === message.id) ? prev : [...prev, message]));
        }
      } else {
        const message = await messagingApi.send(id, text, attachments);
        setMessages((prev) => (prev.some((item) => item.id === message.id) ? prev : [...prev, message]));
      }
    } catch (err) {
      setBody(previousBody);
      setPendingAttachments(previousAttachments);
      setUploadError(err instanceof Error ? err.message : 'Could not send that message.');
    }
  }

  async function refreshMessages() {
    const latest = await messagingApi.messages(id);
    setMessages(latest);
  }

  function offerActions(m: any) {
    const mine = !!m?.sender?.id && m.sender.id === user?.id;
    const quotePending = m.quote?.status === 'PENDING';
    return {
      canAccept: !mine && quotePending,
      canSuggest: !mine && quotePending,
    };
  }

  async function acceptOffer(m: any) {
    if (!m.quote?.id || busy) return;
    setBusy(true);
    setCardError(null);
    try {
      await quotesApi.accept(m.quote.id, m.quoteRevision?.id);
      await refreshMessages();
      const requestId = conversation?.serviceRequest?.id;
      if (requestId) loadNegotiation(requestId);
    } catch (err) {
      setCardError(err instanceof ApiError ? tr(err.message) : t('pricing.errorOffer'));
    } finally {
      setBusy(false);
    }
  }

  async function suggestPrice(m: any, price: string, note: string) {
    if (!m.quote?.id || busy) return;
    setBusy(true);
    setCardError(null);
    try {
      if (m.quoteRevision?.status === 'PENDING') await quotesApi.rejectRevision(m.quoteRevision.id);
      await quotesApi.proposeRevision(m.quote.id, {
        price: Number(price),
        message: note.trim() || undefined,
      });
      await refreshMessages();
    } catch (err) {
      setCardError(err instanceof ApiError ? tr(err.message) : t('pricing.errorSuggestion'));
    } finally {
      setBusy(false);
    }
  }

  async function confirmBooking() {
    if (!booking?.id || busy) return;
    setBusy(true);
    setCardError(null);
    try {
      await bookingsApi.updateStatus(booking.id, 'CONFIRMED');
      setBooking({ ...booking, status: 'CONFIRMED' });
      await refreshMessages();
      const requestId = conversation?.serviceRequest?.id;
      if (requestId) loadNegotiation(requestId);
    } catch (err) {
      setCardError(err instanceof ApiError ? tr(err.message) : t('pricing.errorConfirmation'));
    } finally {
      setBusy(false);
    }
  }

  // Connect For Me: translation is shown beside the untouched original, and
  // all drafting help is editable text in the composer — never auto-sent.
  async function toggleTranslation(m: any) {
    if (translations[m.id]) {
      setTranslations((prev) => {
        const next = { ...prev };
        delete next[m.id];
        return next;
      });
      return;
    }
    setTranslating(m.id);
    setTranslationError(null);
    try {
      const result = await messagingApi.translateMessage(id, m.id, locale);
      setTranslations((prev) => ({ ...prev, [m.id]: result }));
    } catch (err) {
      setTranslationError(
        err instanceof ApiError ? tr(err.message) : tr('Translation is unavailable right now. Try again.'),
      );
    } finally {
      setTranslating(null);
    }
  }

  async function runAssist(mode: 'suggest-reply' | 'summary' | 'clarify') {
    if (assistBusy) return;
    setAssistOpen(true);
    setAssistMode(mode);
    setAssistBusy(true);
    setAssistResult(null);
    setAssistError(null);
    try {
      const result = await messagingApi.assist(id, { mode, language: locale });
      setAssistResult(result);
    } catch (err) {
      setAssistError(
        err instanceof ApiError ? tr(err.message) : tr('The assistant is unavailable right now. Try again.'),
      );
    } finally {
      setAssistBusy(false);
    }
  }

  // Group into day blocks so long threads stay readable, and keep the
  // header label without a second network call — the counterpart is simply
  // whoever on the other side has sent a message.
  const days = useMemo(() => {
    const out: { label: string; items: any[] }[] = [];
    for (const m of messages) {
      const d = new Date(m.createdAt);
      const last = out[out.length - 1];
      if (last && sameDay(new Date(last.items[0].createdAt), d)) last.items.push(m);
      else out.push({ label: dayLabel(d, tr, formats.date), items: [m] });
    }
    return out;
  }, [messages, tr, formats.date]);

  const counterpart = useMemo(() => {
    // Prefer the participant record: it is correct even before the other side
    // has replied. Fall back to message senders for older threads.
    const participants = conversation?.participants ?? [];
    const otherParticipant =
      participants.find((p: any) => p?.provider?.user?.id && p.provider.user.id !== user?.id)?.provider ??
      participants.find((p: any) => p?.client?.user?.id && p.client.user.id !== user?.id)?.client;

    if (otherParticipant) {
      const profile = otherParticipant.user ?? {};
      const name = otherParticipant.businessName
        ? formatBusinessName(otherParticipant.businessName)
        : formatDisplayName(`${profile.firstName ?? ''} ${profile.lastName ?? ''}`.trim());
      return { name: name || tr('Conversation'), avatarUrl: profile.avatarUrl };
    }

    const other = messages.find((m) => m?.sender?.id && m.sender.id !== user?.id)?.sender;
    if (!other) return null;
    const name = formatDisplayName(`${other.firstName ?? ''} ${other.lastName ?? ''}`.trim());
    return { name: name || tr('Conversation'), avatarUrl: other.avatarUrl };
  }, [conversation, messages, user?.id, tr]);

  if (authLoading) {
    return <main className="page-narrow py-8"><AuthLoading /></main>;
  }
  if (!allowed) {
    return <SignInRequired eyebrow={tr('Inbox')} title={tr('Conversation')} />;
  }

  return (
    <div className="mx-auto flex h-[calc(100dvh-8.5rem)] w-full max-w-3xl flex-col px-4 py-4 md:h-[calc(100dvh-4rem)]">
      <header className="mb-3 flex shrink-0 items-center gap-3">
        <BackButton variant="icon" label={tr('Back to conversations')} fallbackHref="/messages" />
        {counterpart && (
          <>
            <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-ink-200">
              {counterpart.avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={counterpart.avatarUrl}
                  alt=""
                  className="h-full w-full object-cover"
                />
              ) : (
                <span className="text-xs font-bold text-ink-500" aria-hidden="true">
                  {counterpart.name.charAt(0).toUpperCase()}
                </span>
              )}
            </span>
            <h1 className="truncate font-display text-base font-bold text-ink-950" title={counterpart.name}>
              {counterpart.name}
            </h1>
          </>
        )}
      </header>

      {conversationError && (
        <div className="alert alert-warning mb-2 shrink-0 text-xs" role="status">
          <span className="flex-1">
            {tr('Conversation details could not be loaded. The messages below are still current.')}
          </span>
          <button
            type="button"
            className="btn-secondary btn-sm"
            onClick={() => {
              messagingApi
                .conversation(id)
                .then((data) => {
                  setConversation(data);
                  setConversationError(false);
                })
                .catch(() => undefined);
            }}
          >
            {tr('Try again')}
          </button>
        </div>
      )}

      <div
        className="min-h-0 flex-1 space-y-5 overflow-y-auto pb-2"
        role="log"
        aria-live="polite"
        aria-label={tr('Messages')}
      >
        {messagesLoading ? (
          <div className="py-10 text-center text-sm text-ink-400" aria-live="polite">
            {tr('Loading messages…')}
          </div>
        ) : messagesError ? (
          <div className="py-10 text-center" role="alert">
            <p className="text-sm font-semibold text-ink-800">{tr('We couldn’t load this conversation.')}</p>
            <p className="mt-1 text-xs text-ink-500">{tr('Check your connection and try again.')}</p>
            <button
              type="button"
              className="btn-secondary btn-sm mt-3"
              onClick={() => {
                setMessagesLoading(true);
                void loadMessages().finally(() => setMessagesLoading(false));
              }}
            >
              {tr('Try again')}
            </button>
          </div>
        ) : messages.length === 0 ? (
          <p className="py-10 text-center text-sm text-ink-400">
            {tr('No messages yet. Say hello to get started.')}
          </p>
        ) : (
          days.map((day) => (
            <div key={day.label}>
              <div className="my-4 flex items-center gap-3" aria-hidden="true">
                <span className="h-px flex-1 bg-ink-200" />
                <span className="text-2xs font-bold uppercase tracking-wider text-ink-400">
                  {day.label}
                </span>
                <span className="h-px flex-1 bg-ink-200" />
              </div>

              <ul className="space-y-2.5">
                {day.items.map((m) => {
                  const mine = !!m?.sender?.id && m.sender.id === user?.id;
                  return (
                    <li
                      key={m.id}
                      className={`flex items-end gap-2 ${mine ? 'justify-end' : 'justify-start'}`}
                    >
                      {!mine && (
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center overflow-hidden rounded-full bg-ink-200 text-2xs font-bold text-ink-500">
                          {m?.sender?.avatarUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img loading="lazy" decoding="async" src={m.sender.avatarUrl} alt="" className="h-full w-full object-cover" />
                          ) : (
                            (m?.sender?.firstName ?? '?').charAt(0).toUpperCase()
                          )}
                        </span>
                      )}

                      <div className={`${m.kind && m.kind !== 'TEXT' ? 'w-full max-w-[85%]' : 'max-w-[78%]'} ${mine ? 'items-end' : 'items-start'} flex flex-col`}>
                        {!mine && (
                          <span className="mb-1 px-1 text-2xs font-semibold text-ink-400">
                            {senderName(m, mine, tr)}
                          </span>
                        )}
                        {m.kind === 'PRICE_OFFER' && (m.quote || m.quoteRevision) ? (
                          <PriceOfferCard
                            message={m}
                            {...offerActions(m)}
                            busy={busy}
                            onAccept={() => void acceptOffer(m)}
                            onSuggest={(price, note) => void suggestPrice(m, price, note)}
                          />
                        ) : m.kind === 'PRICE_AGREEMENT' && (m.agreement || agreement) ? (
                          <PriceAgreementCard
                            agreement={agreementFromMessage(m) ?? agreement}
                            confirmed={booking?.status === 'CONFIRMED'}
                            canConfirm={booking?.status === 'ACCEPTED'}
                            busy={busy}
                            onConfirm={() => void confirmBooking()}
                          />
                        ) : m.kind === 'BOOKING_CONFIRMED' ? (
                          <PriceAgreementCard
                            agreement={agreementFromMessage(m) ?? agreement}
                            confirmed
                            canConfirm={false}
                            busy={false}
                            onConfirm={() => {}}
                          />
                        ) : (
                          <div
                            className={`wrap-anywhere overflow-hidden rounded-2xl text-sm leading-relaxed ${
                              m.attachments?.length > 0 ? 'p-1.5' : 'px-3.5 py-2'
                            } ${
                              mine
                                ? 'rounded-br-md bg-brand-600 text-white dark:text-home-night'
                                : 'rounded-bl-md bg-ink-100 text-ink-900'
                            }`}
                          >
                            {m.attachments?.length > 0 && (
                              <div className={`flex flex-col gap-1.5 ${m.body?.trim() ? 'mb-1.5' : ''}`}>
                                {m.attachments.map((a: any) => (
                                  <AttachmentMedia key={a.id} attachment={a} />
                                ))}
                              </div>
                            )}
                            {m.body?.trim() && (
                              <p className={`wrap-anywhere ${m.attachments?.length > 0 ? 'px-2 pb-1' : ''}`}>{m.body}</p>
                            )}
                            {translations[m.id] && (
                              <div
                                className={`mt-1.5 border-t pt-1.5 text-sm ${
                                  mine ? 'border-white/25 text-white/90' : 'border-ink-200 text-ink-700'
                                }`}
                              >
                                <span className="mb-0.5 block text-2xs font-bold uppercase tracking-wider opacity-70">
                                  {tr('Translation')}
                                </span>
                                {translations[m.id].translatedText}
                              </div>
                            )}
                          </div>
                        )}
                        {m.body?.trim() && (
                          <button
                            type="button"
                            onClick={() => void toggleTranslation(m)}
                            disabled={translating === m.id}
                            className="mt-0.5 inline-flex items-center gap-1 px-1 text-2xs font-semibold text-ink-400 transition hover:text-brand-700 disabled:opacity-60"
                          >
                            <Languages className="h-3 w-3" aria-hidden="true" />
                            {translating === m.id
                              ? tr('Translating…')
                              : translations[m.id]
                                ? tr('Hide translation')
                                : tr('Translate')}
                          </button>
                        )}
                        <time
                          dateTime={m.createdAt}
                          className="mt-1 px-1 text-2xs text-ink-400"
                        >
                          {new Date(m.createdAt).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </time>
                        {!mine && (
                          <ReportButton
                            targetType="MESSAGE"
                            targetId={m.id}
                            label="Report"
                            className="mt-0.5 px-1 text-2xs text-ink-400 transition hover:text-danger-600"
                          />
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))
        )}

        {othersTyping && (
          <div className="flex items-end gap-2" role="status">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-ink-200" aria-hidden="true" />
            <span className="rounded-2xl rounded-bl-md bg-ink-100 px-4 py-3">
              <span className="flex gap-1">
                {[0, 150, 300].map((d) => (
                  <span
                    key={d}
                    className="h-1.5 w-1.5 animate-pulse rounded-full bg-ink-400"
                    style={{ animationDelay: `${d}ms` }}
                  />
                ))}
              </span>
            </span>
            <span className="sr-only">{tr('Contact is typing')}</span>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {translationError && (
        <p className="error-text mt-2 shrink-0" role="alert">
          {translationError}
        </p>
      )}

      {/* Connect For Me: all AI help is optional, editable and never sends on its own. */}
      <div className="mt-3 shrink-0">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => void runAssist('suggest-reply')}
            disabled={assistBusy}
            className="btn-secondary btn-sm"
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            {tr('Suggest a reply')}
          </button>
          <button
            type="button"
            onClick={() => void runAssist('summary')}
            disabled={assistBusy}
            className="btn-secondary btn-sm"
          >
            {tr('Summarize chat')}
          </button>
          <button
            type="button"
            onClick={() => void runAssist('clarify')}
            disabled={assistBusy}
            className="btn-secondary btn-sm"
          >
            {tr('What to ask next')}
          </button>
          {assistOpen && (
            <button
              type="button"
              onClick={() => setAssistOpen(false)}
              className="ml-auto text-2xs font-semibold text-ink-500 hover:text-ink-800"
            >
              {tr('Hide assistant')}
            </button>
          )}
        </div>

        {assistOpen && (
          <div className="mt-2 rounded-2xl border border-brand-200 bg-brand-50/50 p-3" role="status" aria-live="polite">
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
                <p className="text-sm leading-relaxed text-ink-900">{assistResult.draft}</p>
                {assistResult.notes && (
                  <p className="mt-1 text-xs text-ink-500">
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
                  <span className="self-center text-2xs text-ink-500">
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
                    <p className="text-xs font-bold uppercase tracking-wider text-ink-500">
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
                    <p className="text-xs font-bold uppercase tracking-wider text-ink-500">
                      {tr('Next steps')}
                    </p>
                    <ul className="mt-0.5 list-disc space-y-0.5 pl-4">
                      {assistResult.nextSteps.map((step: string) => (
                        <li key={step}>{step}</li>
                      ))}
                    </ul>
                  </div>
                )}
                <p className="text-2xs text-ink-500">
                  {tr('This summary is for your reference only and does not confirm any agreement.')}
                </p>
              </div>
            )}
            {assistResult && !assistBusy && assistResult.mode === 'clarify' && (
              <div className="text-sm text-ink-800">
                {assistResult.questions?.length ? (
                  <>
                    <p className="text-xs font-bold uppercase tracking-wider text-ink-500">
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

      <form
        className="mt-3 shrink-0 border-t border-ink-200 pt-3"
        onSubmit={(e) => {
          e.preventDefault();
          void send();
        }}
      >
        {(pendingAttachments.length > 0 || uploadError || cardError) && (
          <div className="mb-2">
            {pendingAttachments.length > 0 && (
              <ul className="flex flex-wrap gap-2">
                {pendingAttachments.map((a) => (
                  <li
                    key={a.storageKey}
                    className="relative h-16 w-16 overflow-hidden rounded-lg bg-ink-100 ring-1 ring-inset ring-ink-200"
                  >
                    {a.mimeType.startsWith('video/') ? (
                      <video src={a.url} className="h-full w-full object-cover" muted preload="metadata" />
                    ) : (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img loading="lazy" decoding="async" src={a.url} alt="" className="h-full w-full object-cover" />
                    )}
                    <button
                      type="button"
                      onClick={() => removePending(a.storageKey)}
                      aria-label={tr('Remove attachment')}
                      className="absolute right-0.5 top-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-home-night/70 text-white"
                    >
                      <X className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {uploadError && (
              <p className="error-text mt-1.5" role="alert">
                {tr(uploadError)}
              </p>
            )}
            {cardError && (
              <p className="error-text mt-1.5" role="alert">
                {cardError}
              </p>
            )}
          </div>
        )}

        <div className="flex items-end gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,video/quicktime"
            multiple
            hidden
            onChange={(e) => void handleFiles(e.target.files)}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading || pendingAttachments.length >= 5}
            className="btn-secondary h-11 w-11 shrink-0 !px-0"
            aria-label={tr('Attach an image or video')}
            title={tr('Attach an image or video')}
          >
            <Paperclip className="h-4 w-4" aria-hidden="true" />
          </button>
          <label htmlFor="message-body" className="sr-only">
            {tr('Message')}
          </label>
          <textarea
            id="message-body"
            rows={1}
            placeholder={tr(uploading ? 'Uploading…' : 'Type a message…')}
            className="max-h-32 min-h-[2.75rem] flex-1 resize-none py-2.5"
            value={body}
            onChange={(e) => onTypingChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void send();
              }
            }}
          />
          <button
            type="submit"
            disabled={(!body.trim() && pendingAttachments.length === 0) || uploading}
            className="btn-primary h-11 w-11 shrink-0 !px-0"
            aria-label={tr('Send message')}
          >
            <Send className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </form>
    </div>
  );
}
