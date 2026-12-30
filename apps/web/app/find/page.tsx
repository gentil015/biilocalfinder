'use client';

import { FindSomeone } from '@/components/find-someone';
import { trackSearch } from '@/lib/visit';
import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from '@/components/link';
import { ArrowRight, Check, FilePlus2, LocateFixed, MapPin, MessageCircle, Search, Send, X } from 'lucide-react';
import { useAuth } from '@/components/auth-provider';
import { useI18n } from '@/components/locale-provider';
import { ProviderCardSkeleton } from '@/components/provider-card-skeleton';
import { ErrorState } from '@/components/ui/page';
import { SpeakKinyarwanda } from '@/components/speak-kinyarwanda';
import { ProviderCard } from '@/components/provider-card';
import {
  ApiError,
  bookingAssistApi,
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
  const { translateMessage: tr } = useI18n();
  if (result.criteria.length === 0) return null;
  return (
    <ul className="mt-3 flex flex-wrap gap-1.5" aria-label={tr('What the assistant understood')}>
      {result.criteria.map((chip, i) => (
        <li
          key={`${chip.key}-${i}`}
          className="chip"
        >
          {chip.key === 'location' && <MapPin className="h-3 w-3" aria-hidden="true" />}
          {chip.name ? `${chip.name}: ${chip.value}` : chip.key === 'verified' ? tr('Verified only') : chip.key === 'urgency' ? tr('Urgent') : chip.value}
        </li>
      ))}
    </ul>
  );
}

// The API's own words. "Rated 4.5 (12)" and "5+ years experience" are left out:
// the card already shows the rating, and neither can be translated as a phrase.
const REASONS = [
  'Matches provider name',
  'Serves your area',
  'Very close to you',
  'Within your selected area',
  'Available now',
  'Verified provider',
];

function ProviderMatch({
  provider,
  connecting,
  disabled,
  onConnect,
  onMessage,
}: {
  provider: FindForMeProvider;
  connecting: boolean;
  disabled: boolean;
  onConnect: () => void;
  onMessage: () => void;
}) {
  const { translateMessage: tr } = useI18n();
  const reasons = REASONS.filter((reason) => provider.matchReasons?.includes(reason)).slice(0, 3);
  return (
    <li>
      <ProviderCard provider={provider} shape="row" />
      {reasons.length > 0 && (
        <p className="mt-2 pl-1 text-sm text-ink-600">
          {tr('Why:')} {reasons.map((reason) => tr(reason)).join(' · ')}
        </p>
      )}
      <div className="mt-2 flex flex-wrap gap-2 pl-1">
        <button type="button" onClick={onConnect} disabled={disabled} className="btn-primary btn-sm">
          <Send className="h-3.5 w-3.5" aria-hidden="true" />
          {connecting ? tr('Preparing your request…') : tr('Connect me')}
        </button>
        <button type="button" onClick={onMessage} disabled={disabled} className="btn-secondary btn-sm">
          <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
          {tr('Message')}
        </button>
        <Link href={`/providers/${provider.id}`} className="btn-secondary btn-sm">
          {tr('View profile')}
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>
    </li>
  );
}

function buildIntro(provider: FindForMeProvider, result: FindForMeResult, latest: string) {
  const service = result.serviceLabel || 'a service';
  const place = result.criteria.find((chip) => chip.key === 'location')?.value;
  const request = latest.trim().replace(/[.!?]+$/, '');
  return [
    `Hello ${provider.businessName},`,
    `I found your services on BII LocalFinder. I am looking for ${service.toLowerCase()}${place ? ` in ${place}` : ''}.`,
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
  const [connectingId, setConnectingId] = useState<string | null>(null);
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
        limit: 3,
      });
      setMessage('');
      setTurns((prev) => [
        ...prev,
        { role: 'user', text },
        { role: 'assistant', text: response.reply },
      ]);
      setResult(response);
      // Never the sentence itself: people write private things to a chat.
      trackSearch(response.serviceLabel ?? '', response.exact ? response.total : 0);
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

  // Everything the client typed, so a refinement ("cheaper") never replaces the
  // actual job as the description.
  const said = turns.filter((turn) => turn.role === 'user').map((turn) => turn.text);
  const place = result?.criteria.find((chip) => chip.key === 'location')?.value;

  // "Connect me": turn the conversation into a request to this one provider and
  // open it for checking. Nothing is sent from here. Without an account, or if
  // the AI is unavailable, the client's own words are used as they are.
  async function connect(provider: FindForMeProvider) {
    if (!result || connectingId) return;
    setConnectingId(provider.id);
    const params = new URLSearchParams({ providerId: provider.id, prepared: '1' });
    if (result.serviceId) params.set('serviceId', result.serviceId);
    if (place) params.set('locationNote', place);
    for (const [from, to] of [['minPrice', 'budgetMin'], ['maxPrice', 'budgetMax']] as const) {
      if (typeof result.filters[from] === 'number') params.set(to, String(result.filters[from]));
    }
    params.set('description', said.join('. ').slice(0, 2000));
    if (user) {
      try {
        const { fields } = await bookingAssistApi.suggest({
          message: said.at(-1) ?? '',
          history: said.slice(0, -1).slice(-9).map((text) => ({ role: 'user' as const, text })),
          language,
          serviceId: result.serviceId,
        });
        const description = [fields.description, fields.additionalNotes].filter(Boolean).join('\n').slice(0, 2000);
        if (description) params.set('description', description);
        if (!result.serviceId && fields.serviceId) params.set('serviceId', fields.serviceId);
        if (fields.preferredDate) params.set('preferredDate', fields.preferredDate);
        if (fields.preferredTime) params.set('preferredTime', fields.preferredTime);
        if (fields.budgetMin != null || fields.budgetMax != null) {
          params.delete('budgetMin');
          params.delete('budgetMax');
        }
        if (fields.budgetMin != null) params.set('budgetMin', String(fields.budgetMin));
        if (fields.budgetMax != null) params.set('budgetMax', String(fields.budgetMax));
      } catch {
        // Keep the client's own words; the form asks for whatever is missing.
      }
    }
    router.push(`/requests/new?${params}`);
  }

  const requestParams = new URLSearchParams();
  if (result?.serviceId) requestParams.set('serviceId', result.serviceId);
  if (place) requestParams.set('locationNote', place);
  if (said.length) requestParams.set('description', said.join('. ').slice(0, 2000));
  const requestHref = `/requests/new${requestParams.size ? `?${requestParams}` : ''}`;

  return (
    <main className="page-narrow py-6 md:py-10">
      <div>
        <h1 className="page-title">
          {tr('Find someone for me')}
        </h1>
        <p className="body-text mt-1.5 max-w-2xl">
          {tr('Say what you need in your own words. We show providers here who can do it.')}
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
            aria-label={tr('Describe what you need')}
            className="w-full"
            maxLength={500}
          />
          <SpeakKinyarwanda boxId="find-for-me-input" value={message} onChange={setMessage} maxLength={500} className="mt-3" />
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={useMyLocation}
                disabled={locating}
                className="btn-secondary"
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
                  className="btn-ghost"
                >
                  <X className="h-3 w-3" aria-hidden="true" />
                  {tr('Clear')}
                </button>
              )}
            </div>
            <button
              type="submit"
              disabled={loading || !message.trim()}
              className="btn-primary"
            >
              {loading ? (
                <>
                  <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/40 border-t-white" aria-hidden="true" />
                  {tr('Searching…')}
                </>
              ) : (
                <>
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
            <h2 className="card-title">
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
                    className="surface-card-interactive h-full w-full p-4 text-left text-md text-ink-800"
                  >
                    {tr(example)}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}

        {error && <ErrorState className="mt-5" title="We could not complete that search." body={error} onRetry={message.trim() ? () => void search(message) : undefined} />}

        {loading && (
          <div className="mt-6" role="status">
            <p className="font-semibold text-ink-950">{tr('Looking for providers who match…')}</p>
            <div className="mt-3 space-y-3">
              <ProviderCardSkeleton />
              <ProviderCardSkeleton />
            </div>
          </div>
        )}

        <div ref={resultsRef} />

        {result && !loading && (
          <section className="mt-6" aria-live="polite">
            <div className="surface-panel p-5">
              <p className="text-ink-950">{result.reply}</p>
              <CriteriaPills result={result} />
            </div>

            {result.providers.length > 0 && (
              <>
                <div className="mt-5 flex items-center justify-between gap-3">
                  <h2 className="card-title">
                    {tr('Matching providers')}
                    <span className="ml-2 text-sm font-semibold text-ink-500">
                      {result.total} {result.total === 1 ? tr('match') : tr('matches')}
                    </span>
                  </h2>
                  <Link
                    href={`/search?q=${encodeURIComponent(turns.filter((t) => t.role === 'user').at(-1)?.text ?? '')}&ai=1`}
                    className="btn-link"
                  >
                    {tr('Open in search')}
                  </Link>
                </div>
                <ul className="mt-3 space-y-3">
                  {result.providers.map((provider) => (
                    <ProviderMatch
                      key={provider.id}
                      provider={provider}
                      connecting={connectingId === provider.id}
                      disabled={connectingId !== null}
                      onConnect={() => void connect(provider)}
                      onMessage={() => openContact(provider)}
                    />
                  ))}
                </ul>
              </>
            )}

            {!result.exact && result.alternatives.length > 0 && (
              <>
                <h2 className="card-title mt-6">{tr('Closest available matches')}</h2>
                <ul className="mt-3 space-y-3">
                  {result.alternatives.map((provider) => (
                    <ProviderMatch
                      key={provider.id}
                      provider={provider}
                      connecting={connectingId === provider.id}
                      disabled={connectingId !== null}
                      onConnect={() => void connect(provider)}
                      onMessage={() => openContact(provider)}
                    />
                  ))}
                </ul>
              </>
            )}

            {!result.exact && (
              <div className="mt-5 surface-card p-4">
                <p className="text-sm font-semibold text-ink-900">{tr('No exact match yet')}</p>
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
            {!result.exact && (
              <FindSomeone key={turns.length} need={turns.filter((turn) => turn.role === 'user').at(-1)?.text.slice(0, 300)} className="mt-5" />
            )}

            {result.exact && (
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <Link href={requestHref} className="btn-secondary btn-sm">
                  <FilePlus2 className="h-3.5 w-3.5" aria-hidden="true" />
                  {tr('Post a request to these providers')}
                </Link>
                <p className="text-sm text-ink-600">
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
          className="fixed inset-0 z-50 flex items-end justify-center bg-home-forest/60 p-3 sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-labelledby="contact-provider-title"
        >
          <div className="w-full max-w-lg rounded-lg bg-surface p-4 shadow-xl sm:p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 id="contact-provider-title" className="font-display text-lg font-bold text-ink-950">
                  {tr('Message')} {contact.businessName}
                </h2>
                <p className="mt-1 text-sm text-ink-600">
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
