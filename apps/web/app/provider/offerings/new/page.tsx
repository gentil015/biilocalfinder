'use client';

import { useI18n } from '@/components/locale-provider';
import type { SimplePricingMode } from '@/components/pricing';
import { Check } from 'lucide-react';
import { Suspense, useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ApiError,
  categoriesApi,
  offeringsApi,
  providerOnboardingApi,
  providersApi,
  servicesApi,
  type ProviderOnboardingState,
} from '@/lib/api';
import { categoryGroups, type CategoryNode } from '@/lib/categories';
import { DynamicAttributeForm } from '@/components/attributes/dynamic-attribute-form';
import { SearchablePicker, type SearchableOption } from '@/components/ui/searchable-picker';
import { LocationPickerMap } from '@/components/location-picker-map';
import { OnboardingProgress } from '@/components/onboarding-progress';
import { PageHeader, Panel } from '@/components/ui/page';
import { HelpHint } from '@/components/help-hint';

const DEFAULT_LOCATION = { lat: -1.9441, lng: 30.0619 }; // Kigali

function NewServiceOfferingForm() {
  const { translateMessage: tr, t } = useI18n();
  const router = useRouter();
  const searchParams = useSearchParams();
  const isOnboarding = searchParams.get('onboarding') === '1';
  const [categories, setCategories] = useState<CategoryNode[]>([]);
  const [categoryId, setCategoryId] = useState('');
  const [serviceId, setServiceId] = useState('');
  const [services, setServices] = useState<any[]>([]);
  const [attributes, setAttributes] = useState<any[]>([]);
  const [attributeValues, setAttributeValues] = useState<Record<string, unknown>>({});
  const [form, setForm] = useState({
    title: '',
    description: '',
    basePrice: '',
    pricingMode: 'FIXED' as SimplePricingMode,
    duration: '',
    availabilityNote: '',
  });
  const [images, setImages] = useState<Array<{ storageKey: string; url: string; uploading?: boolean }>>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [onboardingState, setOnboardingState] = useState<ProviderOnboardingState | null>(null);
  const [location, setLocation] = useState(DEFAULT_LOCATION);
  const [locationChanged, setLocationChanged] = useState(false);

  // A provider who already created their first service but never finished
  // onboarding (the old flow stopped here) only needs a location before we
  // can mark setup complete — asking them to create the same offering again
  // would fail with "You already have an offering for this service".
  const skipOffering = isOnboarding && onboardingState?.hasActiveOffering;

  useEffect(() => {
    if (!isOnboarding) return;
    providerOnboardingApi
      .getState()
      .then((state) => {
        setOnboardingState(state);
        if (state.location) {
          setLocation({ lat: state.location.latitude, lng: state.location.longitude });
        }
      })
      .catch(() => {});
  }, [isOnboarding]);

  useEffect(() => {
    categoriesApi.tree().then(setCategories).catch(() => setCategories([]));
  }, []);

  useEffect(() => {
    setServiceId('');
    setServices([]);
    if (!categoryId) return;
    servicesApi
      .list(categoryId)
      .then((list) => {
        const rows = list ?? [];
        setServices(rows);
        // A sub-category with exactly one service needs no extra choice.
        if (rows.length === 1) setServiceId(rows[0].id);
      })
      .catch(() => setServices([]));
  }, [categoryId]);

  useEffect(() => {
    setAttributeValues({});
    if (!categoryId) {
      setAttributes([]);
      return;
    }
    categoriesApi.attributes(categoryId).then(setAttributes).catch(() => setAttributes([]));
  }, [categoryId]);

  const categoryOptions = useMemo<SearchableOption[]>(
    () =>
      categoryGroups(categories).flatMap((group) =>
        group.options.map((option) => ({ value: option.id, label: option.name, group: group.group })),
      ),
    [categories],
  );

  const serviceOptions = useMemo<SearchableOption[]>(
    () => services.map((service) => ({ value: service.id, label: service.name })),
    [services],
  );

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!skipOffering && !categoryId) {
      setError('Please choose a sub-category.');
      return;
    }
    if (!skipOffering && !serviceId) {
      setError(
        services.length === 0
          ? 'No service available for this sub-category. Please contact admin to add one.'
          : 'Please choose a service.',
      );
      return;
    }
    if (!skipOffering && form.pricingMode !== 'DISCUSS' && !form.basePrice) {
      setError(t('provider.offering.priceRequired'));
      return;
    }
    setLoading(true);
    try {
      if (skipOffering) {
        await providersApi.setLocation({ latitude: location.lat, longitude: location.lng });
        await providerOnboardingApi.complete();
        router.push('/provider/dashboard');
        return;
      }
      const offering = await offeringsApi.create({
        serviceId,
        title: form.title || undefined,
        description: form.description || undefined,
        basePrice: form.pricingMode === 'DISCUSS' ? null : Number(form.basePrice),
        pricingMode: form.pricingMode,
        priceType:
          form.pricingMode === 'DISCUSS'
            ? 'CUSTOM_QUOTE'
            : form.pricingMode === 'STARTING_FROM'
              ? 'STARTING_FROM'
              : 'FIXED',
        duration: form.duration || undefined,
        availabilityNote: form.availabilityNote || undefined,
        images: images.filter((i) => !i.uploading).map((i) => ({ storageKey: i.storageKey, url: i.url })),
        attributeValues,
      });
      if (isOnboarding) {
        // Finishing setup still needs a base location even though the
        // simplified flow no longer has a dedicated step for it.
        if (!onboardingState?.location || locationChanged) {
          await providersApi.setLocation({ latitude: location.lat, longitude: location.lng });
        }
        await providerOnboardingApi.complete();
        router.push('/provider/dashboard');
        return;
      }
      router.push(`/provider/offerings?created=${offering.id}`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not create service offering');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="page-narrow py-6 pb-28 md:py-8">
      {isOnboarding && <OnboardingProgress step={3} label={tr("First service")} />}

      <PageHeader
        eyebrow={tr("Services")}
        title={skipOffering ? 'Finish setting up' : 'Add a service'}
        description={
          skipOffering
            ? 'Your first service is already listed. Set your base location to finish setting up your workspace.'
            : 'Tell clients about this service — the details below adjust automatically based on what you pick.'
        }
        actions={!skipOffering ? <HelpHint text="Pick a category, describe your service, add price and answer any questions. These details appear when clients request this exact offering." /> : undefined}
      />

      <form onSubmit={onSubmit}>
        {skipOffering && (
          <Panel title={tr("First service created")} className="mb-4">
            <p className="text-sm text-ink-600">
              {tr("You already added your first service. Confirm where you are based and we'll take you to your dashboard.")}
            </p>
          </Panel>
        )}

        {!skipOffering && (
          <>
        <Panel title={tr("Choose your service")} className="mb-4">
          <div className="field">
            <label htmlFor="offering-category" className="label">
              {tr("Sub-category")}
            </label>
            <SearchablePicker
              id="offering-category"
              options={categoryOptions}
              value={categoryId}
              onChange={(next) => {
                setCategoryId(next);
                setServiceId('');
              }}
              placeholder={tr("Select sub-category…")}
              searchPlaceholder={tr("Search categories…")}
              emptyLabel={tr("No matching sub-category")}
            />
          </div>
          {categoryId && (
            <div className="field mb-0 mt-4">
              <label htmlFor="offering-service" className="label">
                {tr("Service")}
              </label>
              {services.length === 0 ? (
                <p className="text-sm text-ink-500">
                  {tr("No services available for this sub-category yet.")}
                </p>
              ) : (
                <SearchablePicker
                  id="offering-service"
                  options={serviceOptions}
                  value={serviceId}
                  onChange={setServiceId}
                  placeholder={tr("Select service…")}
                  searchPlaceholder={tr("Search services…")}
                  emptyLabel={tr("No matching service")}
                />
              )}
            </div>
          )}
        </Panel>

        <Panel title={tr("Describe it")} className="mb-4">
          <div className="field">
            <label htmlFor="offering-title" className="label">
              {tr("Title")} <span className="font-normal text-ink-400">{tr("(optional)")}</span>
            </label>
            <input
              id="offering-title"
              placeholder={tr("e.g. Wedding Photography")}
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
          </div>
          <div className="field mb-0 mt-4">
            <label htmlFor="offering-description" className="label">
              {tr("Description")}
            </label>
            <textarea
              id="offering-description"
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>
        </Panel>

        <Panel title={tr("Pricing & time")} className="mb-4">
          <div className="field">
            <p className="label">{t('provider.offering.pricingTitle')}</p>
            <div className="grid gap-2 sm:grid-cols-3">
              {(
                [
                  { mode: 'FIXED' as const, label: t('pricing.fixedPrice'), hint: t('provider.offering.fixedHint') },
                  { mode: 'STARTING_FROM' as const, label: t('pricing.startingPrice'), hint: t('provider.offering.startingHint') },
                  { mode: 'DISCUSS' as const, label: t('pricing.discuss'), hint: t('provider.offering.discussHint') },
                ]
              ).map((option) => {
                const selected = form.pricingMode === option.mode;
                return (
                  <button
                    key={option.mode}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setForm({ ...form, pricingMode: option.mode, basePrice: option.mode === 'DISCUSS' ? '' : form.basePrice })}
                    className={`flex h-full items-start gap-2 rounded-xl border p-3 text-left transition ${
                      selected ? 'border-brand-500 bg-brand-50 ring-2 ring-brand-100' : 'border-ink-200 hover:border-brand-300'
                    }`}
                  >
                    <span
                      className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                        selected ? 'border-brand-600 bg-brand-600 text-white' : 'border-ink-300'
                      }`}
                      aria-hidden="true"
                    >
                      {selected && <Check className="h-3 w-3" />}
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-bold text-ink-900">{option.label}</span>
                      <span className="mt-0.5 block text-xs leading-relaxed text-ink-500">{option.hint}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
          {form.pricingMode !== 'DISCUSS' && (
            <div className="field mb-0 mt-4">
              <label htmlFor="offering-price" className="label">
                {t('provider.offering.priceLabel')}
              </label>
              <input
                id="offering-price"
                type="number"
                min={0}
                className="tabular"
                value={form.basePrice}
                onChange={(e) => setForm({ ...form, basePrice: e.target.value })}
              />
            </div>
          )}
          <div className="field mb-0 mt-4">
            <label htmlFor="offering-duration" className="label">
              {tr("Duration")} <span className="font-normal text-ink-400">{tr("(optional)")}</span>
            </label>
            <input
              id="offering-duration"
              placeholder={tr("e.g. 2 hours, half day")}
              value={form.duration}
              onChange={(e) => setForm({ ...form, duration: e.target.value })}
            />
          </div>
          <div className="field mb-0 mt-4">
            <label htmlFor="offering-availability" className="label">
              {tr("Availability note")} <span className="font-normal text-ink-400">{tr("(optional)")}</span>
            </label>
            <input
              id="offering-availability"
              placeholder={tr("e.g. Mon–Sat, 8:00 AM – 6:00 PM")}
              value={form.availabilityNote}
              onChange={(e) => setForm({ ...form, availabilityNote: e.target.value })}
            />
          </div>
          <div className="field mb-0 mt-4">
            <label className="label">{tr("Service photos")} <span className="font-normal text-ink-400">{tr("(optional)")}</span></label>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              onChange={async (e) => {
                const files = Array.from(e.target.files ?? []).slice(0, 8 - images.length);
                for (const file of files) {
                  const tempKey = `tmp-${Date.now()}-${file.name}`;
                  setImages((prev) => [...prev, { storageKey: tempKey, url: URL.createObjectURL(file), uploading: true }]);
                  try {
                    const uploaded = await (await import('@/lib/api')).filesApi.uploadImage(file);
                    setImages((prev) => prev.map((img) => img.storageKey === tempKey ? { storageKey: uploaded.key, url: uploaded.url } : img));
                  } catch {
                    setImages((prev) => prev.filter((img) => img.storageKey !== tempKey));
                  }
                }
                e.currentTarget.value = '';
              }}
            />
            {images.length > 0 && (
              <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4">
                {images.map((img) => (
                  <div key={img.storageKey} className="relative overflow-hidden rounded-lg border border-ink-200">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={img.url} alt="" className="h-24 w-full object-cover" />
                    <button type="button" className="absolute right-1 top-1 rounded bg-black/60 px-1.5 py-0.5 text-[10px] text-white" onClick={() => setImages((prev) => prev.filter((i) => i.storageKey !== img.storageKey))}>
                      {img.uploading ? '...' : 'Remove'}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Panel>

        {attributes.length > 0 && (
          <Panel title={tr("Tell clients about your service")} description={tr("Details specific to the category you chose.")} className="mb-4">
            <DynamicAttributeForm
              attributes={attributes}
              values={attributeValues}
              onChange={(id, value) => setAttributeValues((prev) => ({ ...prev, [id]: value }))}
            />
          </Panel>
        )}
          </>
        )}

        {isOnboarding && (
          <Panel
            title={tr("Your base location")}
            description={tr("Clients see how far away you are. Drag the pin or click the map to adjust it.")}
            className="mb-4"
          >
            <div className="overflow-hidden rounded-xl border border-ink-200">
              <LocationPickerMap
                center={location}
                onCenterChange={(pos) => {
                  setLocation(pos);
                  setLocationChanged(true);
                }}
              />
            </div>
            <button
              type="button"
              className="btn-secondary mt-4 w-full"
              onClick={() => {
                if (!navigator.geolocation) return;
                navigator.geolocation.getCurrentPosition((pos) => {
                  setLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude });
                  setLocationChanged(true);
                });
              }}
            >
              {tr("Use my current location")}
            </button>
          </Panel>
        )}

        {/* Sticky submit — stays within reach while the category attributes
            grow the form well past a screenful. */}
        <div className="sticky bottom-[calc(3.25rem+env(safe-area-inset-bottom))] z-10 rounded-xl border border-ink-200 bg-surface/90 p-3 shadow-xs backdrop-blur-xl md:bottom-0">
          {error && (
            <p className="error-text mb-3" role="alert">
              {tr(error)}
            </p>
          )}
          <button type="submit" disabled={loading} className="btn-primary btn-lg w-full">
            {loading ? 'Saving…' : skipOffering ? 'Finish setup' : isOnboarding ? 'Add service & finish' : 'Add service'}
          </button>
        </div>
      </form>
    </main>
  );
}

// useSearchParams needs a Suspense boundary during static prerendering.
export default function NewServiceOfferingPage() {
  const { translateMessage: tr } = useI18n();
  return (
    <Suspense fallback={null}>
      <NewServiceOfferingForm />
    </Suspense>
  );
}