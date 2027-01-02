'use client';

import { loadSavedAddresses, savedAddressText, type SavedAddress } from '@/lib/saved-addresses';
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from '@/components/link';
import { Send, X } from 'lucide-react';
import { GuideAmount } from '@/components/price-guide';
import { ApiError, offeringsApi, priceGuideApi, type GuidePrice, providersApi, requestsApi, servicesApi } from '@/lib/api';
import { SearchablePicker, type SearchableOption } from '@/components/ui/searchable-picker';
import { FieldLabel } from '@/components/ui/field-label';
import { SpeakKinyarwanda } from '@/components/speak-kinyarwanda';
import { useI18n } from '@/components/locale-provider';
import { PageHeader, ErrorState } from '@/components/ui/page';
import { useAuth } from '@/components/auth-provider';

const DESCRIPTION_MAX = 2000;
const DRAFT_KEY = 'bii.requestDraft';

interface RequestForm {
  serviceId: string;
  title: string;
  description: string;
  locationNote: string;
  preferredDate: string;
  preferredTime: string;
  /** '1' when the client needs someone now. */
  now: string;
  additionalNotes: string;
  budgetMin: string;
  budgetMax: string;
  /** A photo from the Ideas page, so the provider sees what is wanted. */
  photoUrl: string;
}

type RequiredField = 'serviceId' | 'description' | 'locationNote' | 'preferredDate' | 'budgetMax';

const FIELD_IDS: Record<RequiredField, string> = {
  serviceId: 'service',
  description: 'description',
  locationNote: 'location-note',
  preferredDate: 'date',
  budgetMax: 'budget-max',
};

/** A price from a link, or nothing: links can carry anything. */
function amountParam(value: string | null): string {
  return value && /^\d{1,10}(\.\d+)?$/.test(value) ? value : '';
}

function localIsoDate(daysFromToday = 0): string {
  const date = new Date();
  date.setDate(date.getDate() + daysFromToday);
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

/** A guest's request, kept while they log in or sign up. */
function readDraft(): Partial<RequestForm> {
  try {
    const saved = window.sessionStorage.getItem(DRAFT_KEY);
    return saved ? JSON.parse(saved) : {};
  } catch {
    return {};
  }
}

function NewServiceRequestForm() {
  const { t, translateMessage: tr } = useI18n();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, loading: authLoading } = useAuth();
  const [savedAddresses, setSavedAddresses] = useState<SavedAddress[]>([]);
  useEffect(() => setSavedAddresses(loadSavedAddresses()), []);
  const providerId = searchParams.get('providerId') ?? undefined;
  const serviceOfferingId = searchParams.get('serviceOfferingId') ?? undefined;
  const fromLogin = searchParams.get('draft') === '1';
  // Filled in by "Connect me": say so, and show every value that will be sent.
  const prepared = searchParams.get('prepared') === '1';

  const [form, setForm] = useState<RequestForm>(() => ({
    serviceId: searchParams.get('serviceId') ?? '',
    title: searchParams.get('title') ?? '',
    description: searchParams.get('description') ?? '',
    locationNote: searchParams.get('locationNote') ?? '',
    preferredDate: searchParams.get('now') === '1' ? localIsoDate() : searchParams.get('preferredDate') ?? '',
    now: searchParams.get('now') === '1' ? '1' : '',
    preferredTime: searchParams.get('preferredTime') ?? '',
    additionalNotes: searchParams.get('additionalNotes') ?? '',
    budgetMin: amountParam(searchParams.get('budgetMin')),
    budgetMax: amountParam(searchParams.get('budgetMax')),
    photoUrl: /^https?:\/\//.test(searchParams.get('photoUrl') ?? '') ? searchParams.get('photoUrl')! : '',
  }));
  const [errors, setErrors] = useState<Partial<Record<RequiredField, string>>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [pickingDate, setPickingDate] = useState(false);

  const [services, setServices] = useState<any[]>([]);
  const [servicesState, setServicesState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [offering, setOffering] = useState<any | null>(null);
  const [offeringError, setOfferingError] = useState(false);
  const [provider, setProvider] = useState<any | null>(null);
  const restored = useRef(false);

  useEffect(() => {
    if (!fromLogin || restored.current) return;
    restored.current = true;
    setForm((prev) => ({ ...prev, ...readDraft() }));
  }, [fromLogin]);

  const loadServices = useCallback(() => {
    setServicesState('loading');
    servicesApi
      .list()
      .then((list) => {
        setServices(list);
        setServicesState('ready');
      })
      .catch(() => setServicesState('error'));
  }, []);
  useEffect(() => loadServices(), [loadServices]);

  // A help while choosing; the form works without it.
  const [prices, setPrices] = useState<GuidePrice[]>([]);
  useEffect(() => {
    priceGuideApi.published().then(setPrices, () => undefined);
  }, []);
  const usual = prices.find((price) => price.serviceId === form.serviceId);

  const loadOffering = useCallback(() => {
    setOfferingError(false);
    if (!serviceOfferingId) return;
    offeringsApi
      .getPublic(serviceOfferingId)
      .then((found) => {
        setOffering(found);
        // The description stays empty: it is the client's own words, not the
        // provider's advert repeated back to them.
        setForm((prev) => ({ ...prev, title: prev.title || found.title || '', serviceId: prev.serviceId || found.serviceId || '' }));
      })
      .catch(() => setOfferingError(true));
  }, [serviceOfferingId]);
  useEffect(() => loadOffering(), [loadOffering]);

  useEffect(() => {
    if (!providerId) return;
    providersApi
      .getPublic(providerId)
      .then(setProvider)
      .catch(() => setProvider(null));
  }, [providerId]);

  // When asking one provider, offer only what they actually do.
  const options = useMemo<SearchableOption[]>(() => {
    const titles = new Map<string, string | null>(
      (provider?.services ?? []).filter((o: any) => o?.service?.id).map((o: any) => [o.service.id, o.title ?? null]),
    );
    return services
      .filter((service) => !provider || titles.has(service.id))
      .map((service) => ({
        value: service.id,
        label: titles.get(service.id) || tr(service.name),
        group: service.category?.name ?? undefined,
        keywords: service.name,
      }));
  }, [services, provider, tr]);

  useEffect(() => {
    if (provider && options.length === 1) {
      setForm((prev) => (prev.serviceId ? prev : { ...prev, serviceId: options[0].value }));
    }
  }, [provider, options]);

  // "Closest matches" offer something related, not the exact service that was
  // searched for. Never send a provider a request for a service they don't do.
  useEffect(() => {
    if (!provider || serviceOfferingId || options.length === 0) return;
    setForm((prev) =>
      prev.serviceId && !options.some((option) => option.value === prev.serviceId)
        ? { ...prev, serviceId: options.length === 1 ? options[0].value : '' }
        : prev,
    );
  }, [provider, options, serviceOfferingId]);

  const providerName = offering?.provider?.businessName ?? provider?.businessName ?? null;
  // Only asked when it came with the request, so the plain form stays short.
  const [showTime, setShowTime] = useState(!!form.preferredTime);
  const [showBudget, setShowBudget] = useState(!!(form.budgetMin || form.budgetMax));
  useEffect(() => {
    if (form.preferredTime) setShowTime(true);
    if (form.budgetMin || form.budgetMax) setShowBudget(true);
  }, [form.preferredTime, form.budgetMin, form.budgetMax]);
  const today = localIsoDate();
  const tomorrow = localIsoDate(1);
  const now = form.now === '1' && form.preferredDate === today;
  const customDate = pickingDate || (!!form.preferredDate && form.preferredDate !== today && form.preferredDate !== tomorrow);

  function update(patch: Partial<RequestForm>) {
    setForm((prev) => ({ ...prev, ...patch }));
    setErrors((prev) => {
      const next = { ...prev };
      for (const key of Object.keys(patch)) delete next[key as RequiredField];
      return next;
    });
  }

  function validate() {
    const found: Partial<Record<RequiredField, string>> = {};
    if (!form.serviceId && !serviceOfferingId) found.serviceId = t('requests.new.errorService');
    if (!form.description.trim()) found.description = t('requests.simple.errorWhat');
    if (!form.locationNote.trim()) found.locationNote = t('requests.simple.errorWhere');
    if (!form.preferredDate) found.preferredDate = t('requests.new.dateRequired');
    else if (form.preferredDate < today) found.preferredDate = t('requests.new.datePast');
    if (form.budgetMin && form.budgetMax && Number(form.budgetMin) > Number(form.budgetMax)) {
      found.budgetMax = tr('The highest price must be more than the lowest.');
    }
    return found;
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setSubmitError(null);
    const found = validate();
    setErrors(found);
    const firstError = (Object.keys(FIELD_IDS) as RequiredField[]).find((key) => found[key]);
    if (firstError) {
      document.getElementById(FIELD_IDS[firstError])?.focus();
      return;
    }

    if (!user) {
      try {
        window.sessionStorage.setItem(DRAFT_KEY, JSON.stringify(form));
      } catch {
        // Private browsing can block storage; they would retype it after login.
      }
      const back = new URLSearchParams({ draft: '1' });
      if (prepared) back.set('prepared', '1');
      if (providerId) back.set('providerId', providerId);
      if (serviceOfferingId) back.set('serviceOfferingId', serviceOfferingId);
      router.push(`/register?next=${encodeURIComponent(`/requests/new?${back}`)}`);
      return;
    }

    setSending(true);
    try {
      // What the provider calls it, or our English name: both are translated where they are shown.
      const named = (provider?.services ?? []).find((o: any) => o?.service?.id === form.serviceId)?.title;
      const serviceName = named || services.find((service) => service.id === form.serviceId)?.name || offering?.service?.name;
      const request = await requestsApi.create({
        serviceId: form.serviceId || undefined,
        providerId,
        serviceOfferingId,
        title: (form.title.trim() || serviceName || '').slice(0, 160) || undefined,
        description: form.description.trim(),
        locationNote: form.locationNote.trim(),
        preferredDate: form.preferredDate,
        preferredTime: now ? undefined : form.preferredTime || undefined,
        urgent: now || undefined,
        budgetMin: form.budgetMin ? Number(form.budgetMin) : undefined,
        budgetMax: form.budgetMax ? Number(form.budgetMax) : undefined,
        additionalNotes: form.additionalNotes || undefined,
        images: form.photoUrl ? [form.photoUrl] : undefined,
      });
      try {
        window.sessionStorage.removeItem(DRAFT_KEY);
      } catch {
        // Nothing was stored in the first place.
      }
      router.push(`/requests/${request.id}?sent=1`);
    } catch (err) {
      setSubmitError(err instanceof ApiError ? err.message : t('requests.new.errorCreate'));
      setSending(false);
    }
  }

  const errorFor = (field: RequiredField) =>
    errors[field] && (
      <p id={`${FIELD_IDS[field]}-error`} className="error-text mt-1.5" role="alert">
        {errors[field]}
      </p>
    );

  const dateChoice = (label: string, active: boolean, onClick: () => void, id?: string) => (
    <button
      type="button"
      id={id}
      onClick={onClick}
      aria-pressed={active}
      className={`min-h-11 flex-1 whitespace-nowrap rounded-lg border px-2 text-md font-semibold ${
        active ? 'border-brand-700 bg-brand-50 text-brand-800 ring-1 ring-brand-700' : 'border-ink-300 bg-surface text-ink-800 hover:border-ink-500'
      }`}
    >
      {tr(label)}
    </button>
  );

  return (
    <main className="mx-auto w-full max-w-xl px-4 py-6 sm:px-6 md:py-10">
      <PageHeader
        title={providerName ? `${tr('Ask')} ${providerName}` : tr('What do you need done?')}
        description={tr(
          providerName
            ? 'They will reply with a price. Asking is free and nothing is booked yet.'
            : 'Providers near you will reply with their prices. Asking is free and nothing is booked yet.',
        )}
      />

      {prepared && (
        <p className="alert alert-info mb-5" role="status">
          {tr('We filled this in from what you told us. Check it, add what is missing, then send it.')}
        </p>
      )}

      {offeringError && (
        <ErrorState className="mb-5" title="We couldn’t load this provider’s details, so the request can’t be sent yet." onRetry={loadOffering} />
      )}

      <form onSubmit={onSubmit} noValidate className="surface-card space-y-6 p-5 sm:p-6">
        <div>
          <FieldLabel htmlFor="service" label={tr('Service')} />
          <SearchablePicker
            id="service"
            options={options}
            findMore={servicesApi.idsFor}
            value={form.serviceId}
            disabled={!!serviceOfferingId}
            onChange={(serviceId) => update({ serviceId })}
            placeholder={servicesState === 'loading' ? tr('Loading services…') : t('requests.new.selectService')}
            searchPlaceholder={tr('Search services…')}
            emptyLabel={tr('No matching service')}
          />
          {servicesState === 'error' && (
            <p className="error-text mt-1.5" role="alert">
              {tr('We couldn’t load the service list. Check your connection and try again.')}{' '}
              <button type="button" onClick={loadServices} className="btn-link">{tr('Try again')}</button>
            </p>
          )}
          {errorFor('serviceId')}
          {usual && (
            <p className="mt-2 text-sm text-ink-700" role="status">
              {tr('Usual price in Kigali:')} <GuideAmount price={usual} />
            </p>
          )}
        </div>

        <div>
          <FieldLabel htmlFor="description" label={t('requests.simple.description')} />
          <textarea
            id="description"
            rows={4}
            maxLength={DESCRIPTION_MAX}
            placeholder={tr('e.g. My kitchen tap has been leaking for a week and needs fixing.')}
            value={form.description}
            onChange={(event) => update({ description: event.target.value })}
            aria-invalid={!!errors.description}
            aria-describedby={errors.description ? 'description-error' : undefined}
          />
          {errorFor('description')}
          <SpeakKinyarwanda
            boxId="description"
            className="mt-2"
            value={form.description}
            maxLength={DESCRIPTION_MAX}
            onChange={(description) => update({ description })}
          />
          {form.photoUrl && (
            <div className="relative mt-3 w-fit">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={form.photoUrl} alt="" className="h-28 w-28 rounded-2xl bg-ink-100 object-cover" />
              <button
                type="button"
                aria-label={tr('Remove photo')}
                onClick={() => update({ photoUrl: '' })}
                className="absolute -right-3 -top-3 flex h-11 w-11 items-center justify-center rounded-full border border-ink-200 bg-surface text-ink-950"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>

        <div>
          <FieldLabel htmlFor="location-note" label={tr('Where is the job?')} />
          <input
            id="location-note"
            maxLength={200}
            placeholder={tr('Area and city, e.g. Remera, Kigali')}
            value={form.locationNote}
            onChange={(event) => update({ locationNote: event.target.value })}
            aria-invalid={!!errors.locationNote}
            aria-describedby={errors.locationNote ? 'location-note-error' : undefined}
          />
          {errorFor('locationNote')}
          {savedAddresses.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-2">
              {savedAddresses.map((item) => (
                <button key={item.id} type="button" className="btn-secondary btn-sm" onClick={() => update({ locationNote: savedAddressText(item).slice(0, 200) })}>
                  {item.label}
                </button>
              ))}
            </div>
          )}
        </div>

        <fieldset>
          <legend className="mb-2 text-sm font-semibold text-ink-900">{tr('When do you need it?')}</legend>
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
            {dateChoice('Now', now && !customDate, () => {
              setPickingDate(false);
              update({ preferredDate: today, now: '1' });
            }, 'date')}
            {dateChoice('Today', !customDate && !now && form.preferredDate === today, () => {
              setPickingDate(false);
              update({ preferredDate: today, now: '' });
            })}
            {dateChoice('Tomorrow', !customDate && form.preferredDate === tomorrow, () => {
              setPickingDate(false);
              update({ preferredDate: tomorrow, now: '' });
            })}
            {dateChoice('Pick a day', customDate, () => {
              setPickingDate(true);
              update({ now: '' });
            })}
          </div>
          {now && !customDate && (
            <p className="alert alert-info mt-2.5" role="status">
              {tr('We tell providers that you need someone now. At night fewer people answer. If someone is in danger, call 112 first.')}
            </p>
          )}
          {customDate && (
            <input
              type="date"
              aria-label={t('requests.new.preferredDate')}
              min={today}
              value={form.preferredDate}
              onChange={(event) => {
                setPickingDate(true);
                update({ preferredDate: event.target.value });
              }}
              className="mt-2.5"
            />
          )}
          {errorFor('preferredDate')}
        </fieldset>

        {showTime && !now && (
          <div>
            <FieldLabel htmlFor="time" label={tr('Time')} />
            <input id="time" type="time" value={form.preferredTime} onChange={(event) => update({ preferredTime: event.target.value })} />
          </div>
        )}

        {showBudget && (
          <fieldset>
            <legend className="mb-2 text-sm font-semibold text-ink-900">{tr('Your budget (RWF)')}</legend>
            <div className="flex gap-2">
              {(['budgetMin', 'budgetMax'] as const).map((key) => (
                <input
                  key={key}
                  id={key === 'budgetMin' ? 'budget-min' : 'budget-max'}
                  type="number"
                  min={0}
                  inputMode="numeric"
                  aria-label={tr(key === 'budgetMin' ? 'Lowest price' : 'Highest price')}
                  placeholder={tr(key === 'budgetMin' ? 'Lowest price' : 'Highest price')}
                  value={form[key]}
                  onChange={(event) => update({ [key]: event.target.value })}
                  aria-invalid={key === 'budgetMax' && !!errors.budgetMax}
                  aria-describedby={key === 'budgetMax' && errors.budgetMax ? 'budget-max-error' : undefined}
                  className="min-w-0 flex-1"
                />
              ))}
            </div>
            {errorFor('budgetMax')}
          </fieldset>
        )}

        {submitError && (
          <div className="alert alert-error" role="alert">
          {tr(submitError)}
          </div>
        )}

        <div>
          <button
            type="submit"
            disabled={sending || authLoading || (!!serviceOfferingId && !offering)}
            className="btn-primary min-h-12 w-full"
          >
            <Send className="h-4 w-4" aria-hidden="true" />
            {sending ? t('requests.new.sending') : tr('Send request')}
          </button>
          {!authLoading && !user && (
            <p className="mt-3 text-center text-sm text-ink-600">
              {tr('You will create a free account next. Your request is saved.')}
            </p>
          )}
        </div>
      </form>

      {!providerId && !serviceOfferingId && (
        <p className="mt-5 text-center text-sm text-ink-600">
          {tr('Rather choose someone yourself?')}{' '}
          <Link href="/search" className="text-link">{tr('Find a provider')}</Link>
        </p>
      )}
    </main>
  );
}

export default function NewServiceRequestPage() {
  return (
    <Suspense fallback={null}>
      <NewServiceRequestForm />
    </Suspense>
  );
}
