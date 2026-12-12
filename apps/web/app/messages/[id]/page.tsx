'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useParams } from 'next/navigation';
import { useI18n } from '@/components/locale-provider';
import { Paperclip, Send, X } from 'lucide-react';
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
  const { t, translateMessage: tr, formats } = useI18n();
  const { id } = useParams<{ id: string }>();
  const { user } = useSession();
  const [messages, setMessages] = useState<any[]>([]);
  const [messagesLoading, setMessagesLoading] = useState(true);
  const [messagesError, setMessagesError] = useState(false);
  const [conversation, setConversation] = useState<any>(null);
  const [body, setBody] = useState('');
  const [othersTyping, setOthersTyping] = useState(false);
  const [pendingAttachments, setPendingAttachments] = useState<UploadedMessageAttachment[]>([]);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [booking, setBooking] = useState<{ id: string; status: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [cardError, setCardError] = useState<string | null>(null);
  const [agreement, setAgreement] = useState<any>(null);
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
    setMessagesLoading(true);
    void loadMessages().finally(() => setMessagesLoading(false));
    // Participants are the source of truth for the header: a brand-new thread
    // contains only the client's own opening message, so deriving the
    // counterpart from incoming messages alone would render a blank title.
    messagingApi
      .conversation(id)
      .then((data) => {
        setConversation(data);
        if (data?.serviceRequest?.id) loadNegotiation(data.serviceRequest.id);
      })
      .catch(() => {});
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
  }, [id, user?.id, loadMessages]);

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
                            <img src={m.sender.avatarUrl} alt="" className="h-full w-full object-cover" />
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
                          </div>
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
                      <img src={a.url} alt="" className="h-full w-full object-cover" />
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
