'use client';

import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowRight,
  Check,
  FilePlus2,
  LocateFixed,
  MapPin,
  MessageCircle,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { useAuth } from '@/components/auth-provider';
import { useI18n } from '@/components/locale-provider';
import { ProviderCard } from '@/components/provider-card';
import {
  ApiError,
  findForMeApi,
  messagingApi,
  type FindForMeProvider,
  type FindForMeResult,
} from '@/lib/api';

const EXAMPLE_KEYS = [
  'I need someone to paint my house in Kigali. It has four bedrooms, and I want someone available this weekend. My budget is 250,000 RWF.',
  'Find an experienced electrician in Kigali to install wiring in a new house.',
  'I need a wedding photographer in Kigali next month. Show me verified providers.',
  'Find a plumber near me available today.',
];

type Turn = { role: 'user' | 'assistant'; text: string };

function CriteriaPills({ result }: { result: FindForMeResult }) {
  if (result.criteria.length === 0) return null;
  return (
    <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="What the assistant understood">
      {result.criteria.map((chip, i) => (
        <li
          key={`${chip.key}-${i}`}
          className="inline-flex items-center gap-1.5 rounded-full border border-brand-200 bg-surface px-2.5 py-1 text-xs font-semibold text-brand-800"
        >
          {chip.key === 'location' && <MapPin className="h-3 w-3" aria-hidden="true" />}
          {chip.name ? `${chip.name}: ${chip.value}` : chip.key === 'verified' ? 'Verified only' : chip.value}
        </li>
      ))}
    </ul>
  );
}

function buildIntro(provider: FindForMeProvider, result: FindForMeResult, latest: string) {
  const service = result.serviceLabel || 'a service';
  const place = result.criteria.find((chip) => chip.key === 'location')?.value;
  const request = latest.trim().replace(/[.!?]+$/, '');
  return [
    `Hello ${provider.businessName},`,
    `I found your services on BII Localfinder. I am looking for ${service.toLowerCase()}${place ? ` in ${place}` : ''}.`,
    request ? `My request: ${request}.` : '',
    'Could you share your availability and a quotation?',
  ]
    .filter(Boolean)
    .join(' ');
}

function FindForMe() {
  const router = useRouter();
  const handedOver = useSearchParams().get('q')?.trim() ?? '';
  const startedFor = useRef<string | null>(null);
  const { user } = useAuth();
  const { locale, translateMessage: tr } = useI18n();
  const [message, setMessage] = useState('');
  const [turns, setTurns] = useState<Turn[]>([]);
  const [result, setResult] = useState<FindForMeResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [location, setLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [contact, setContact] = useState<FindForMeProvider | null>(null);
  const [intro, setIntro] = useState('');
  const [sending, setSending] = useState(false);
  const [contactError, setContactError] = useState<string | null>(null);
  const resultsRef = useRef<HTMLDivElement | null>(null);

  const language = useMemo<'en' | 'rw' | 'fr' | 'sw' | 'es'>(() => {
    return locale === 'rw' || locale === 'fr' || locale === 'sw' || locale === 'es' ? locale : 'en';
  }, [locale]);

  async function search(sentence: string) {
    const text = sentence.trim();
    if (!text || loading) return;
    setLoading(true);
    setError(null);
    const history = turns.filter((turn) => turn.role === 'user').slice(-6);
    try {
      const response = await findForMeApi.search({
        message: text,
        history,
        language,
        lat: location?.lat,
        lng: location?.lng,
        radiusKm: location ? 25 : undefined,
        limit: 6,
      });
      setMessage('');
      setTurns((prev) => [
        ...prev,
        { role: 'user', text },
        { role: 'assistant', text: response.reply },
      ]);
      setResult(response);
      window.setTimeout(() => resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : tr('We could not complete that search. Check your connection and try again.'),
      );
    } finally {
      setLoading(false);
    }
  }

  // A sentence typed in the home search box is searched straight away. The ref
  // stops a repeated effect run from paying for a second AI call.
  useEffect(() => {
    if (!handedOver || startedFor.current === handedOver) return;
    startedFor.current = handedOver;
    void search(handedOver);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [handedOver]);

  function useMyLocation() {
    if (!navigator.geolocation) {
      setLocationError(tr('Your browser does not support location.'));
      return;
    }
    setLocating(true);
    setLocationError(null);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocation({ lat: position.coords.latitude, lng: position.coords.longitude });
        setLocating(false);
      },
      () => {
        setLocationError(tr('We could not get your location. You can still name a city.'));
        setLocating(false);
      },
      { timeout: 8000 },
    );
  }

  function openContact(provider: FindForMeProvider) {
    if (!user) {
      router.push(`/login?next=${encodeURIComponent('/find')}`);
      return;
    }
    setContact(provider);
    setContactError(null);
    setIntro(buildIntro(provider, result!, turns.filter((t) => t.role === 'user').at(-1)?.text ?? ''));
  }

  async function startChat() {
    if (!contact || sending) return;
    setSending(true);
    setContactError(null);
    try {
      const conversation = await messagingApi.startConversation(contact.id, intro);
      setContact(null);
      router.push(`/messages/${conversation.id}`);
    } catch (err) {
      setContactError(err instanceof ApiError ? err.message : tr('Could not open the conversation. Try again.'));
      setSending(false);
    }
  }

  const latestRequest = turns.filter((turn) => turn.role === 'user').at(-1)?.text ?? '';
  const requestParams = new URLSearchParams();
  if (result?.serviceId) requestParams.set('serviceId', result.serviceId);
  if (latestRequest) requestParams.set('description', latestRequest);
  const requestHref = `/requests/new${requestParams.size ? `?${requestParams}` : ''}`;

  return (
    <main className="page-shell py-8 md:py-12">
      <div className="mx-auto max-w-4xl">
        <h1 className="page-title">
          {tr('Find someone for me')}
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-600">
          {tr(
            'Tell us what you need in your own words. We understand the request, search the real marketplace and show you providers who can help.',
          )}
        </p>

        <form
          className="surface-card mt-6 p-4 sm:p-5"
          onSubmit={(event) => {
            event.preventDefault();
            void search(message);
          }}
        >
          <label htmlFor="find-for-me-input" className="sr-only">
            {tr('Describe what you need')}
          </label>
          <textarea
            id="find-for-me-input"
            rows={3}
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            placeholder={tr('For example: I need a photographer for a wedding in Kigali next month.')}
            className="min-h-[5.5rem] w-full resize-y"
            maxLength={500}
          />
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={useMyLocation}
                disabled={locating}
                className="btn-secondary btn-sm"
              >
                {location ? (
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <LocateFixed className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {locating ? tr('Locating…') : location ? tr('Using your location') : tr('Use my location')}
              </button>
              {location && (
                <button
                  type="button"
                  onClick={() => setLocation(null)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-ink-500 hover:text-ink-800"
                >
                  <X className="h-3 w-3" aria-hidden="true" />
                  {tr('Clear')}
                </button>
              )}
            </div>
            <button
              type="submit"
              disabled={loading || !message.trim()}
              className="btn-primary btn-sm"
            >
              {loading ? (
                <>
                  <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/40 border-t-white" aria-hidden="true" />
                  {tr('Searching…')}
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                  {turns.length ? tr('Refine results') : tr('Find providers')}
                </>
              )}
            </button>
          </div>
          {locationError && (
            <p className="error-text mt-2" role="alert">
              {locationError}
            </p>
          )}
        </form>

        {turns.length === 0 && !loading && (
          <section className="mt-8" aria-label={tr('Example requests')}>
            <h2 className="text-xs font-bold uppercase tracking-[0.14em] text-ink-400">
              {tr('Try an example')}
            </h2>
            <ul className="mt-3 grid gap-2 sm:grid-cols-2">
              {EXAMPLE_KEYS.map((example) => (
                <li key={example}>
                  <button
                    type="button"
                    onClick={() => {
                      setMessage(example);
                      void search(example);
                    }}
                    className="surface-card-interactive h-full w-full p-3 text-left text-sm leading-relaxed text-ink-700"
                  >
                    {tr(example)}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}

        {error && (
          <div className="mt-5 rounded-xl border border-danger-200 bg-danger-50 px-4 py-3" role="alert">
            <p className="text-sm font-semibold text-danger-800">{tr('We could not complete that search.')}</p>
            <p className="mt-0.5 text-xs text-danger-700">{error}</p>
          </div>
        )}

        {loading && (
          <div className="mt-6 flex items-center gap-3 rounded-2xl border border-brand-200 bg-brand-50/60 px-4 py-3" role="status">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-600 text-white">
              <Sparkles className="h-4 w-4 animate-pulse" aria-hidden="true" />
            </span>
            <div>
              <p className="text-sm font-bold text-ink-900">{tr('Understanding your request…')}</p>
              <p className="text-xs text-ink-500">{tr('Then searching the real marketplace.')}</p>
            </div>
          </div>
        )}

        <div ref={resultsRef} />

        {result && !loading && (
          <section className="mt-6" aria-live="polite">
            <div className="rounded-2xl border border-brand-200 bg-brand-50/50 p-4">
              <div className="flex items-start gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-600 text-white">
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm leading-relaxed text-ink-900">{result.reply}</p>
                  <CriteriaPills result={result} />
                </div>
              </div>
            </div>

            {result.providers.length > 0 && (
              <>
                <div className="mt-5 flex items-center justify-between gap-3">
                  <h2 className="card-title">
                    {tr('Matching providers')}
                    <span className="ml-2 text-xs font-semibold text-ink-400">
                      {result.total} {result.total === 1 ? tr('match') : tr('matches')}
                    </span>
                  </h2>
                  <Link
                    href={`/search?q=${encodeURIComponent(turns.filter((t) => t.role === 'user').at(-1)?.text ?? '')}&ai=1`}
                    className="text-xs font-bold text-brand-700 hover:text-brand-900"
                  >
                    {tr('Open in search')}
                  </Link>
                </div>
                <ul className="mt-3 space-y-3">
                  {result.providers.map((provider) => (
                    <li key={provider.id}>
                      <ProviderCard provider={provider} />
                      <div className="mt-2 flex flex-wrap gap-2 pl-1">
                        <button
                          type="button"
                          onClick={() => openContact(provider)}
                          className="btn-secondary btn-sm"
                        >
                          <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                          {tr('Message')}
                        </button>
                        <Link href={`/providers/${provider.id}`} className="btn-secondary btn-sm">
                          {tr('View profile')}
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </Link>
                      </div>
                    </li>
                  ))}
                </ul>
              </>
            )}

            {!result.exact && result.alternatives.length > 0 && (
              <>
                <h2 className="card-title mt-6">{tr('Closest available matches')}</h2>
                <ul className="mt-3 space-y-3">
                  {result.alternatives.map((provider) => (
                    <li key={provider.id}>
                      <ProviderCard provider={provider} />
                      <div className="mt-2 flex flex-wrap gap-2 pl-1">
                        <button
                          type="button"
                          onClick={() => openContact(provider)}
                          className="btn-secondary btn-sm"
                        >
                          <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                          {tr('Message')}
                        </button>
                        <Link href={`/providers/${provider.id}`} className="btn-secondary btn-sm">
                          {tr('View profile')}
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </Link>
                      </div>
                    </li>
                  ))}
                </ul>
              </>
            )}

            {!result.exact && (
              <div className="mt-5 rounded-2xl border border-ink-200 bg-surface p-4">
                <p className="text-sm font-bold text-ink-900">{tr('No exact match yet')}</p>
                <ul className="mt-2 space-y-1.5">
                  {result.suggestions.map((suggestion) => (
                    <li key={suggestion} className="flex items-start gap-2 text-sm text-ink-600">
                      <Search className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink-400" aria-hidden="true" />
                      {suggestion}
                    </li>
                  ))}
                </ul>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Link href={requestHref} className="btn-primary btn-sm">
                    <FilePlus2 className="h-3.5 w-3.5" aria-hidden="true" />
                    {tr('Post a request instead')}
                  </Link>
                </div>
              </div>
            )}

            {result.exact && (
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <Link href={requestHref} className="btn-secondary btn-sm">
                  <FilePlus2 className="h-3.5 w-3.5" aria-hidden="true" />
                  {tr('Post a request to these providers')}
                </Link>
                <p className="text-xs text-ink-500">
                  {tr('Contacting a provider is free and does not confirm a booking.')}
                </p>
              </div>
            )}

            <form
              className="surface-card mt-6 flex flex-col gap-2 p-3 sm:flex-row sm:items-center"
              onSubmit={(event) => {
                event.preventDefault();
                void search(message);
              }}
            >
              <label htmlFor="find-refine" className="sr-only">
                {tr('Refine your search')}
              </label>
              <input
                id="find-refine"
                value={message}
                onChange={(event) => setMessage(event.target.value)}
                placeholder={tr('Refine: show cheaper, verified or closer providers…')}
                className="flex-1"
                maxLength={500}
              />
              <button type="submit" disabled={loading || !message.trim()} className="btn-primary btn-sm">
                {tr('Refine results')}
              </button>
            </form>
          </section>
        )}
      </div>

      {contact && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-home-night/50 p-3 sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-labelledby="contact-provider-title"
        >
          <div className="w-full max-w-lg rounded-2xl bg-surface p-4 shadow-xl sm:p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 id="contact-provider-title" className="font-display text-lg font-bold text-ink-950">
                  {tr('Message')} {contact.businessName}
                </h2>
                <p className="mt-1 text-xs text-ink-500">
                  {tr('Edit the suggested introduction before sending. Nothing is sent until you open the chat and choose to send.')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => !sending && setContact(null)}
                aria-label={tr('Close')}
                className="btn-secondary h-8 w-8 shrink-0 !px-0"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <label htmlFor="find-intro" className="field-label mt-4">
              {tr('Suggested introduction')}
            </label>
            <textarea
              id="find-intro"
              rows={5}
              value={intro}
              onChange={(event) => setIntro(event.target.value)}
              maxLength={5000}
              className="mt-1 w-full"
            />
            {contactError && (
              <p className="error-text mt-2" role="alert">
                {contactError}
              </p>
            )}
            <div className="mt-3 flex flex-wrap justify-end gap-2">
              <button type="button" className="btn-secondary btn-sm" disabled={sending} onClick={() => setContact(null)}>
                {tr('Cancel')}
              </button>
              <button type="button" className="btn-primary btn-sm" disabled={sending || !intro.trim()} onClick={() => void startChat()}>
                {sending ? tr('Opening chat…') : tr('Open chat')}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

export default function FindForMePage() {
  return (
    <Suspense fallback={null}>
      <FindForMe />
    </Suspense>
  );
}
