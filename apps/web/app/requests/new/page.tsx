'use client';

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';

type SavedAddress = { id: string; label: string; address: string; city?: string; notes?: string };
const SAVED_ADDRESSES_KEY = 'bii_saved_addresses_v1';
function loadSavedAddresses(): SavedAddress[] {
  if (typeof window === 'undefined') return [];
  try { return JSON.parse(localStorage.getItem(SAVED_ADDRESSES_KEY) || '[]'); } catch { return []; }
}
import { useRouter, useSearchParams } from 'next/navigation';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Check,
  CheckCircle2,
  ClipboardList,
  Info,
  MapPin,
  Send,
  type LucideIcon,
} from 'lucide-react';
import { ApiError, offeringsApi, providersApi, requestsApi, servicesApi } from '@/lib/api';
import { SearchablePicker, type SearchableOption } from '@/components/ui/searchable-picker';
import { FieldLabel } from '@/components/ui/field-label';
import { BookingPath } from '@/components/booking-path';
import { useI18n } from '@/components/locale-provider';
import { PageHeader, Panel } from '@/components/ui/page';
import { useAuth } from '@/components/auth-provider';
import { AuthLoading, SignInRequired } from '@/components/sign-in-required';

const DESCRIPTION_MAX = 2000;

function localIsoDate(date = new Date()): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

/** Parse a `YYYY-MM-DD` value as a local calendar date, not UTC midnight. */
function localDateFromIso(value: string): Date {
  const [year, month, day] = value.split('-').map(Number);
  if (!year || !month || !day) return new Date(value);
  return new Date(year, month - 1, day);
}

type RequestStepId = 'what' | 'where' | 'when' | 'review';

interface RequestStep {
  id: RequestStepId;
  short: string;
  title: string;
  body: string;
  icon: LucideIcon;
}

function StepRail({ steps, currentIndex }: { steps: RequestStep[]; currentIndex: number }) {
  const { t } = useI18n();

  return (
    <nav
      aria-label={t('requestSteps.progress')}
      className="mb-5 rounded-xl border border-ink-200 bg-surface p-4 shadow-xs"
    >
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs font-bold uppercase tracking-wide text-ink-400">
          {t('requestSteps.step', { current: String(currentIndex + 1), total: String(steps.length) })}
        </p>
        <p className="text-sm font-bold text-ink-950 sm:hidden">{steps[currentIndex].title}</p>
      </div>
      <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-ink-100 sm:hidden">
        <div
          className="h-full rounded-full bg-brand-600 transition-all duration-300"
          style={{ width: `${((currentIndex + 1) / steps.length) * 100}%` }}
        />
      </div>
      <ol className="mt-0.5 hidden items-start sm:flex">
        {steps.map((step, i) => {
          const done = i < currentIndex;
          const current = i === currentIndex;
          return (
            <li key={step.id} className="flex min-w-0 flex-1 items-start gap-2.5">
              <span
                className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-extrabold tabular transition-colors ${
                  done ? 'bg-success-600 text-white' : current ? 'bg-brand-600 text-white dark:text-home-night' : 'bg-ink-100 text-ink-400'
                }`}
              >
                {done ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : i + 1}
              </span>
              <span className={`min-w-0 pt-1 text-xs font-bold ${current ? 'text-ink-950' : done ? 'text-ink-600' : 'text-ink-400'}`}>
                {step.short}
              </span>
              {i < steps.length - 1 && <span className="mt-3.5 h-px flex-1 bg-ink-200" aria-hidden="true" />}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

function NewServiceRequestForm() {
  const { t, translateMessage, formats } = useI18n();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, loading: authLoading } = useAuth();
  const providerId = searchParams.get('providerId') ?? undefined;
  const serviceOfferingId = searchParams.get('serviceOfferingId') ?? undefined;

  const [services, setServices] = useState<any[]>([]);
  const [form, setForm] = useState(() => ({
    serviceId: searchParams.get('serviceId') ?? '',
    title: searchParams.get('title') ?? '',
    description: searchParams.get('description') ?? '',
    locationNote: searchParams.get('locationNote') ?? '',
    preferredDate: searchParams.get('preferredDate') ?? '',
    preferredTime: searchParams.get('preferredTime') ?? '',
    additionalNotes: searchParams.get('additionalNotes') ?? '',
  }));
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [offering, setOffering] = useState<any | null>(null);
  const [offeringLoading, setOfferingLoading] = useState(false);
  const [offeringError, setOfferingError] = useState(false);
  const [provider, setProvider] = useState<any | null>(null);
  const [servicesLoading, setServicesLoading] = useState(true);
  const [servicesError, setServicesError] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const shouldFocusHeading = useRef(false);
  const [savedAddresses, setSavedAddresses] = useState<SavedAddress[]>([]);
  useEffect(() => { setSavedAddresses(loadSavedAddresses()); }, []);

  const loadServices = useCallback(() => {
    setServicesLoading(true);
    setServicesError(false);
    servicesApi
      .list()
      .then(setServices)
      .catch(() => setServicesError(true))
      .finally(() => setServicesLoading(false));
  }, []);

  useEffect(() => {
    loadServices();
  }, [loadServices]);

  const loadOffering = useCallback(() => {
    if (!serviceOfferingId) {
      setOffering(null);
      setOfferingLoading(false);
      setOfferingError(false);
      return;
    }
    setOfferingLoading(true);
    setOfferingError(false);
    offeringsApi
      .getPublic(serviceOfferingId)
      .then((o) => {
        setOffering(o);
        setForm((prev) => ({
          ...prev,
          title: prev.title || o.title || '',
          description: prev.description || o.description || '',
          serviceId: prev.serviceId || o.serviceId || '',
        }));
      })
      .catch(() => {
        setOffering(null);
        setOfferingError(true);
      })
      .finally(() => setOfferingLoading(false));
  }, [serviceOfferingId]);

  useEffect(() => {
    loadOffering();
  }, [loadOffering]);

  useEffect(() => {
    if (!providerId) {
      setProvider(null);
      return;
    }
    providersApi
      .getPublic(providerId)
      .then(setProvider)
      .catch(() => setProvider(null));
  }, [providerId]);

  const providerServiceIds = useMemo(
    () =>
      provider
        ? new Set<string>((provider.services ?? []).map((o: any) => o?.service?.id).filter((id: string | undefined) => !!id))
        : null,
    [provider],
  );

  const offeringTitleByService = useMemo(() => {
    const m = new Map<string, string>();
    for (const o of provider?.services ?? []) {
      if (o?.service?.id && o.title) m.set(o.service.id, o.title);
    }
    return m;
  }, [provider]);

  const availableServices = useMemo(
    () => (providerServiceIds ? services.filter((s) => providerServiceIds.has(s.id)) : services),
    [services, providerServiceIds],
  );

  const servicePickerOptions = useMemo<SearchableOption[]>(
    () =>
      availableServices.map((service) => ({
        value: service.id,
        label: offeringTitleByService.get(service.id) ?? service.name,
        group: service.category?.name ?? undefined,
        keywords: service.name,
      })),
    [availableServices, offeringTitleByService],
  );

  useEffect(() => {
    if (!serviceOfferingId && providerServiceIds && providerServiceIds.size === 1 && !form.serviceId) {
      setForm((prev) => ({ ...prev, serviceId: Array.from(providerServiceIds)[0] }));
    }
  }, [providerServiceIds, serviceOfferingId, form.serviceId]);

  const providerSetValues = useMemo(() => {
    const out: Record<string, unknown> = {};
    for (const av of offering?.attributeValues ?? []) {
      const attr = av.categoryAttribute;
      if (!attr?.id) continue;
      let raw: unknown;
      if (attr.type === 'BOOLEAN') raw = av.booleanValue;
      else if (attr.type === 'MULTI_SELECT') raw = av.jsonValue;
      else if (attr.type === 'NUMBER' || attr.type === 'PRICE') raw = av.numberValue;
      else if (av.textValue != null && av.textValue !== '') raw = av.textValue;
      if (raw !== undefined && raw !== null) out[attr.id] = raw;
    }
    return out;
  }, [offering]);

  const minPreferredDate = useMemo(() => localIsoDate(), []);
  const selectedServiceName =
    offering?.service?.name ??
    offering?.title ??
    offeringTitleByService.get(form.serviceId) ??
    availableServices.find((service) => service.id === form.serviceId)?.name ??
    t('requests.new.serviceFallback');
  const providerName = offering?.provider?.businessName ?? provider?.businessName ?? null;

  const steps = useMemo<RequestStep[]>(
    () => [
      { id: 'what', short: '1. Service', title: 'What do you need help with?', body: 'Pick the service and explain the job in simple words.', icon: ClipboardList },
      { id: 'where', short: '2. Location', title: 'Where should the provider come?', body: 'Add an area or a clear place so the provider knows where to go.', icon: MapPin },
      { id: 'when', short: '3. Time', title: 'When do you need it?', body: 'Choose a preferred date. Time is optional if you are flexible.', icon: CalendarDays },
      { id: 'review', short: '4. Confirm', title: 'Check and send your request', body: 'Review your details, then send. It is free and not a booking yet.', icon: CheckCircle2 },
    ],
    [],
  );

  const [stepId, setStepId] = useState<RequestStepId>('what');
  const [stepError, setStepError] = useState<string | null>(null);
  const currentIndex = Math.max(0, steps.findIndex((step) => step.id === stepId));
  const currentStep = steps[currentIndex] ?? steps[0];

  useEffect(() => {
    if (!steps.some((step) => step.id === stepId)) {
      setStepId('what');
      setStepError(null);
    }
  }, [stepId, steps]);

  useEffect(() => {
    if (!shouldFocusHeading.current) return;
    shouldFocusHeading.current = false;
    // Keep the page scroll position from `moveToStep`; only move focus so
    // screen-reader and keyboard users are told which step they are on.
    headingRef.current?.focus({ preventScroll: true });
  }, [stepId]);

  function getStepError(id: RequestStepId): string | null {
    if (id === 'what') {
      if (!form.serviceId && !serviceOfferingId) return t('requests.new.errorService');
      if (!form.description.trim()) return t('requests.simple.errorWhat');
    }
    if (id === 'where' && !form.locationNote.trim()) return t('requests.simple.errorWhere');
    if (id === 'when') {
      if (!form.preferredDate) return t('requests.new.dateRequired');
      if (form.preferredDate < minPreferredDate) return t('requests.new.datePast');
    }
    return null;
  }

  const ready =
    !getStepError('what') &&
    !getStepError('where') &&
    !getStepError('when') &&
    (!serviceOfferingId || !!offering);

  function moveToStep(id: RequestStepId) {
    shouldFocusHeading.current = true;
    setStepId(id);
    setStepError(null);
    setError(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function goNext() {
    const message = getStepError(currentStep.id);
    if (message) {
      setStepError(message);
      return;
    }
    const next = steps[currentIndex + 1];
    if (next) moveToStep(next.id);
  }

  function goBack() {
    const previous = steps[currentIndex - 1];
    if (previous) moveToStep(previous.id);
  }

  async function submitRequest() {
    setError(null);
    const invalid = (['what', 'where', 'when'] as RequestStepId[]).find((id) => getStepError(id));
    if (invalid) {
      shouldFocusHeading.current = true;
      setStepId(invalid);
      setStepError(getStepError(invalid));
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    setLoading(true);
    try {
      const request = await requestsApi.create({
        serviceId: form.serviceId || undefined,
        providerId,
        serviceOfferingId,
        attributeValues: Object.keys(providerSetValues).length ? providerSetValues : undefined,
        title: (form.title.trim() || selectedServiceName).slice(0, 160),
        description: form.description.trim() || undefined,
        locationNote: form.locationNote.trim(),
        preferredDate: form.preferredDate,
        preferredTime: form.preferredTime || undefined,
        additionalNotes: form.additionalNotes || undefined,
      });
      router.push(`/requests/${request.id}?sent=1`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('requests.new.errorCreate'));
    } finally {
      setLoading(false);
    }
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (currentStep.id !== 'review') {
      goNext();
      return;
    }
    void submitRequest();
  }

  const whenLabel = form.preferredDate
    ? formats.date(localDateFromIso(form.preferredDate)) +
      (form.preferredTime ? `, ${form.preferredTime}` : '')
    : t('requests.new.flexible');

  const StepIcon = currentStep.icon;

  // Guests can read about the flow but never see a form that will vanish
  // mid-entry. The sign-in prompt keeps the intended destination explicit.
  if (authLoading) return <div className="page-narrow py-8"><AuthLoading /></div>;
  if (!user) {
    return (
      <SignInRequired
        eyebrow={t('requests.new.eyebrow')}
        title={t('requests.new.title')}
        description={providerId ? t('requests.new.directed') : t('requests.new.open')}
        next={`/requests/new?${searchParams.toString()}`}
      />
    );
  }

  return (
    <div className="page-narrow py-8">
      <PageHeader
        eyebrow={t('requests.new.eyebrow')}
        title={t('requests.new.title')}
        description={providerId ? t('requests.new.directed') : t('requests.new.open')}
      />
      <div className="mb-5 flex items-start gap-2 rounded-xl border border-brand-200 bg-brand-50/50 p-3 text-xs leading-relaxed text-ink-600">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" aria-hidden="true" />
        <p>{t('requestSteps.freeNote')}</p>
      </div>
      <StepRail steps={steps} currentIndex={currentIndex} />

      <form onSubmit={onSubmit}>
        <Panel bodyClassName="p-0" className="overflow-hidden">
          <div className="border-b border-ink-100 p-5 sm:p-6">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                <StepIcon className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="eyebrow-muted">
                  {t('requestSteps.step', { current: String(currentIndex + 1), total: String(steps.length) })}
                </p>
                <h2
                  ref={headingRef}
                  tabIndex={-1}
                  className="mt-1 font-display text-lg font-bold text-ink-950 focus:outline-none"
                >
                  {currentStep.title}
                </h2>
                <p className="mt-1 text-sm leading-relaxed text-ink-500">{currentStep.body}</p>
              </div>
            </div>
          </div>

          <div className="p-5 sm:p-6">
            {stepError && (
              <div className="alert alert-error mb-5" role="alert">
                <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                {stepError}
              </div>
            )}
            {error && currentStep.id === 'review' && (
              <div className="alert alert-error mb-5" role="alert">
                <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                {error}
              </div>
            )}
            {offeringError && (
              <div className="alert alert-error mb-5" role="alert">
                <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <div>
                  <p>
                    {translateMessage(
                      'We couldn’t load this provider’s details, so the request can’t be sent yet.',
                    )}
                  </p>
                  <button type="button" onClick={loadOffering} className="btn-link mt-1 text-xs font-bold">
                    {translateMessage('Try again')}
                  </button>
                </div>
              </div>
            )}

            {currentStep.id === 'what' && (
              <div className="space-y-5">
                <div>
                  <FieldLabel htmlFor="service" label={t('requests.simple.service')} required />
                  <SearchablePicker
                    id="service"
                    options={servicePickerOptions}
                    value={form.serviceId}
                    disabled={!!serviceOfferingId || providerServiceIds?.size === 0}
                    onChange={(next) => {
                      setStepError(null);
                      setForm({ ...form, serviceId: next });
                    }}
                    placeholder={t('requests.new.selectService')}
                    searchPlaceholder={translateMessage('Search services…')}
                    emptyLabel={translateMessage('No matching service')}
                  />
                  {!serviceOfferingId && providerId && providerServiceIds && (
                    <p className="mt-1.5 text-xs text-ink-500">
                      {availableServices.length === 0
                        ? t('requests.new.noServices')
                        : t('requests.new.onlyServices', { name: providerName ?? t('requests.new.selectedProvider') })}
                    </p>
                  )}
                  {servicesLoading && (
                    <p className="mt-1.5 text-xs text-ink-500" aria-live="polite">
                      {translateMessage('Loading services…')}
                    </p>
                  )}
                  {offeringLoading && (
                    <p className="mt-1.5 text-xs text-ink-500" aria-live="polite">
                      {translateMessage('Loading provider details…')}
                    </p>
                  )}
                  {servicesError && (
                    <div className="alert alert-error mt-2" role="alert">
                      <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <div>
                        <p>
                          {translateMessage(
                            'We couldn’t load the service list. Check your connection and try again.',
                          )}
                        </p>
                        <button
                          type="button"
                          onClick={loadServices}
                          className="btn-link mt-1 text-xs font-bold"
                        >
                          {translateMessage('Try again')}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
                <div>
                  <div className="flex items-baseline justify-between gap-2">
                    <FieldLabel htmlFor="description" label={t('requests.simple.description')} required />
                    <span className="text-2xs tabular text-ink-400">{form.description.length}/{DESCRIPTION_MAX}</span>
                  </div>
                  <textarea
                    id="description"
                    required
                    maxLength={DESCRIPTION_MAX}
                    rows={5}
                    placeholder={t('requests.simple.descriptionPlaceholder')}
                    value={form.description}
                    onChange={(e) => {
                      setStepError(null);
                      setForm({ ...form, description: e.target.value });
                    }}
                  />
                  <p className="mt-1.5 text-xs text-ink-500">{t('requests.new.describeJobHint')}</p>
                </div>
              </div>
            )}

            {currentStep.id === 'where' && (
              <div>
                <FieldLabel htmlFor="location-note" label={t('requests.simple.where')} required />
                {savedAddresses.length > 0 && (
                  <div className="mb-3">
                    <label className="label" htmlFor="saved-address-pick">Use a saved address</label>
                    <select
                      id="saved-address-pick"
                      className="input"
                      defaultValue=""
                      onChange={(e) => {
                        const selected = savedAddresses.find((a) => a.id === e.target.value);
                        if (!selected) return;
                        const value = [selected.address, selected.city].filter(Boolean).join(', ') + (selected.notes ? ` (${selected.notes})` : '');
                        setStepError(null);
                        setForm((prev) => ({ ...prev, locationNote: value }));
                      }}
                    >
                      <option value="">Choose saved address…</option>
                      {savedAddresses.map((a) => (
                        <option key={a.id} value={a.id}>{a.label} — {a.address}</option>
                      ))}
                    </select>
                    <p className="mt-1.5 text-xs text-ink-500">Manage in <a className="text-link" href="/account/addresses">Saved addresses</a>.</p>
                  </div>
                )}
                <input
                  id="location-note"
                  required
                  maxLength={200}
                  placeholder={t('requests.simple.wherePlaceholder')}
                  value={form.locationNote}
                  onChange={(e) => {
                    setStepError(null);
                    setForm({ ...form, locationNote: e.target.value });
                  }}
                />
                <p className="mt-1.5 text-xs text-ink-500">{t('requests.simple.whereHint')}</p>
              </div>
            )}

            {currentStep.id === 'when' && (
              <div className="space-y-5">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <FieldLabel htmlFor="date" label={t('requests.new.preferredDate')} required />
                    <input
                      id="date"
                      type="date"
                      required
                      min={minPreferredDate}
                      value={form.preferredDate}
                      onChange={(e) => {
                        setStepError(null);
                        setForm({ ...form, preferredDate: e.target.value });
                      }}
                    />
                  </div>
                  <div>
                    <FieldLabel htmlFor="time" label={t('requests.new.preferredTime')} optional />
                    <input
                      id="time"
                      type="time"
                      value={form.preferredTime}
                      onChange={(e) => setForm({ ...form, preferredTime: e.target.value })}
                    />
                  </div>
                </div>
                <div>
                  <FieldLabel htmlFor="notes" label={t('requests.simple.details')} optional />
                  <textarea
                    id="notes"
                    rows={3}
                    placeholder={t('requests.simple.detailsPlaceholder')}
                    value={form.additionalNotes}
                    onChange={(e) => setForm({ ...form, additionalNotes: e.target.value })}
                  />
                </div>
              </div>
            )}

            {currentStep.id === 'review' && (
              <div className="space-y-6">
                <div className="rounded-xl border border-ink-200 bg-ink-50/30 p-4">
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="font-display text-sm font-bold text-ink-950">{t('requests.new.summary')}</h3>
                    <button type="button" onClick={() => moveToStep('what')} className="btn-link text-xs">
                      {t('requestSteps.edit')}
                    </button>
                  </div>
                  <dl className="mt-4 space-y-3 text-sm">
                    <div className="flex items-start justify-between gap-3">
                      <dt className="shrink-0 text-ink-500">{t('requests.new.summaryService')}</dt>
                      <dd className="text-right font-semibold text-ink-900">{selectedServiceName}</dd>
                    </div>
                    {providerName && (
                      <div className="flex items-start justify-between gap-3">
                        <dt className="shrink-0 text-ink-500">{t('requests.new.sentTo')}</dt>
                        <dd className="text-right font-semibold text-ink-900">{providerName}</dd>
                      </div>
                    )}
                    <div>
                      <dt className="text-xs font-bold text-ink-500">{t('requests.simple.description')}</dt>
                      <dd className="mt-1 whitespace-pre-wrap leading-relaxed text-ink-600">{form.description}</dd>
                    </div>
                    <div className="flex items-start justify-between gap-3 border-t border-ink-100 pt-3">
                      <dt className="shrink-0 text-ink-500">{t('requests.simple.summaryWhere')}</dt>
                      <dd className="text-right font-semibold text-ink-900">{form.locationNote}</dd>
                    </div>
                    <div className="flex items-start justify-between gap-3">
                      <dt className="shrink-0 text-ink-500">{t('requests.new.when')}</dt>
                      <dd className="text-right font-semibold text-ink-900">{whenLabel}</dd>
                    </div>
                    {form.additionalNotes && (
                      <div>
                        <dt className="text-xs font-bold text-ink-500">{t('requests.simple.summaryDetails')}</dt>
                        <dd className="mt-1 whitespace-pre-wrap leading-relaxed text-ink-600">{form.additionalNotes}</dd>
                      </div>
                    )}
                  </dl>
                </div>
                <ul className="space-y-2">
                  {[
                    { label: t('requests.new.checkService'), done: !!form.serviceId || !!serviceOfferingId },
                    { label: t('requests.simple.doneWhere'), done: !!form.locationNote.trim() },
                    { label: t('requests.simple.doneWhen'), done: !!form.preferredDate },
                  ].map((item) => (
                    <li key={item.label} className="flex items-center gap-2 text-sm">
                      {item.done ? (
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-success-600" aria-hidden="true" />
                      ) : (
                        <span className="h-4 w-4 shrink-0 rounded-full border-2 border-ink-200" aria-hidden="true" />
                      )}
                      <span className={item.done ? 'text-ink-600' : 'text-ink-500'}>{item.label}</span>
                    </li>
                  ))}
                </ul>
                <BookingPath />
              </div>
            )}
          </div>

          <div className="flex flex-col gap-3 border-t border-ink-100 bg-ink-50/40 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            {currentIndex > 0 ? (
              <button type="button" onClick={goBack} className="btn-secondary w-full sm:w-auto">
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                {t('requestSteps.back')}
              </button>
            ) : (
              <span className="hidden sm:block" />
            )}
            {currentStep.id === 'review' ? (
              <button disabled={loading || !ready} className="btn-primary w-full sm:w-auto" type="submit">
                <Send className="h-4 w-4" aria-hidden="true" />
                {loading ? t('requests.new.sending') : t('requests.new.send')}
              </button>
            ) : (
              <button type="button" onClick={goNext} className="btn-primary w-full sm:w-auto">
                {t('requestSteps.continue')}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </Panel>
      </form>
    </div>
  );
}

export default function NewServiceRequestPage() {
  return (
    <Suspense fallback={<div className="page-narrow py-8"><AuthLoading /></div>}>
      <NewServiceRequestForm />
    </Suspense>
  );
}
