'use client';

import { useI18n } from '@/components/locale-provider';
import type { SimplePricingMode } from '@/components/pricing';
import {
  AlertCircle,
  BadgeDollarSign,
  Camera,
  Check,
  CheckCircle2,
  ClipboardList,
  Clock3,
  FileText,
  Layers3,
  MapPin,
  Sparkles,
  UploadCloud,
  X,
  type LucideIcon,
} from 'lucide-react';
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
import { FieldLabel } from '@/components/ui/field-label';
import { LocationPickerMap } from '@/components/location-picker-map';
import { OnboardingProgress } from '@/components/onboarding-progress';
import { PageHeader } from '@/components/ui/page';
import { HelpHint } from '@/components/help-hint';

const DEFAULT_LOCATION = { lat: -1.9441, lng: 30.0619 };

function FormSection({
  id,
  icon: Icon,
  title,
  description,
  done,
  children,
}: {
  id?: string;
  icon: LucideIcon;
  title: string;
  description?: string;
  done?: boolean;
  children: React.ReactNode;
}) {
  const { translateMessage: tr } = useI18n();
  return (
    <section id={id} className="surface-card scroll-mt-24 overflow-hidden">
      <div className="flex items-start gap-3 border-b border-ink-100 bg-ink-50/40 p-5 sm:px-6">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700 dark:bg-brand-500/10 dark:text-brand-300">
          <Icon className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-base font-extrabold tracking-[-0.02em] text-ink-950">{tr(title)}</h2>
          {description && <p className="mt-1 text-sm leading-relaxed text-ink-500">{tr(description)}</p>}
        </div>
        {done !== undefined && (
          <span
            className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${
              done ? 'bg-success-50 text-success-700' : 'bg-ink-100 text-ink-400'
            }`}
            aria-hidden="true"
          >
            {done ? <CheckCircle2 className="h-4 w-4" /> : <span className="h-1.5 w-1.5 rounded-full bg-current" />}
          </span>
        )}
      </div>
      <div className="p-5 sm:p-6">{children}</div>
    </section>
  );
}

function ChecklistPills({ items }: { items: Array<{ label: string; done: boolean }> }) {
  const { translateMessage: tr } = useI18n();
  return (
    <ul className="flex flex-wrap gap-1.5">
      {items.map((item) => (
        <li
          key={item.label}
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-2xs font-semibold ${
            item.done ? 'bg-success-50 text-success-700' : 'bg-ink-100 text-ink-500'
          }`}
        >
          <span aria-hidden="true">
            {item.done ? <Check className="h-3 w-3" /> : <span className="block h-1.5 w-1.5 rounded-full bg-current" />}
          </span>
          {tr(item.label)}
        </li>
      ))}
    </ul>
  );
}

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

  const selectedServiceName = services.find((service) => service.id === serviceId)?.name ?? tr('Select service…');

  const checklist = useMemo(
    () => [
      { label: tr('Choose your service'), done: !!categoryId && !!serviceId },
      { label: tr('Describe it'), done: !!form.title.trim() || !!form.description.trim() },
      {
        label: tr('Pricing & time'),
        done: form.pricingMode === 'DISCUSS' || !!form.basePrice,
      },
      { label: tr('Service photos'), done: images.some((img) => !img.uploading) },
    ],
    [categoryId, serviceId, form.title, form.description, form.pricingMode, form.basePrice, images, tr],
  );

  const summaryRows = useMemo(
    () => [
      { label: tr('Sub-category'), value: categoryOptions.find((option) => option.value === categoryId)?.label ?? '—' },
      { label: tr('Service'), value: selectedServiceName },
      {
        label: t('provider.offering.pricingTitle'),
        value:
          form.pricingMode === 'DISCUSS'
            ? t('pricing.discuss')
            : form.basePrice
              ? form.basePrice
              : '—',
      },
      { label: tr('Duration'), value: form.duration || '—' },
      { label: tr('Service photos'), value: String(images.filter((img) => !img.uploading).length) },
    ],
    [categoryOptions, categoryId, selectedServiceName, t, tr, form.pricingMode, form.basePrice, form.duration, images],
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
    <main className="page-workspace py-6 pb-28 md:py-8">
      {isOnboarding && <OnboardingProgress step={3} label={tr("First service")} />}

      <PageHeader
        eyebrow={tr("Services")}
        title={skipOffering ? 'Finish setting up' : 'Add a service'}
        description={
          skipOffering
            ? 'Your first service is already listed. Set your base location to finish setting up your workspace.'
            : 'Tell clients about this service — the details below adjust automatically based on what you pick.'
        }
        actions={
          !skipOffering ? (
            <HelpHint text="Pick a category, describe your service, add price and answer any questions. These details appear when clients request this exact offering." />
          ) : undefined
        }
      />

      {!skipOffering && (
        <div className="mb-5 lg:hidden">
          <div className="surface-card p-4">
            <p className="eyebrow-muted mb-3">{tr('Add a service')}</p>
            <ChecklistPills items={checklist} />
          </div>
        </div>
      )}

      <div className={skipOffering ? '' : 'grid gap-5 lg:grid-cols-[minmax(0,1fr)_280px] lg:items-start'}>
        <form onSubmit={onSubmit} className="min-w-0 space-y-4">
          {skipOffering && (
            <FormSection icon={Sparkles} title={tr("First service created")} done>
              <p className="prose-copy">
                {tr("You already added your first service. Confirm where you are based and we'll take you to your dashboard.")}
              </p>
            </FormSection>
          )}

          {!skipOffering && (
            <>
              <FormSection
                id="offering-service"
                icon={Layers3}
                title={tr("Choose your service")}
                description={tr("Start with the category. We’ll show the matching services and questions automatically.")}
                done={!!categoryId && !!serviceId}
              >
                <div className="space-y-5">
                  <div>
                    <FieldLabel htmlFor="offering-category" label={tr("Sub-category")} required />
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
                    <div>
                      <FieldLabel htmlFor="offering-service-picker" label={tr("Service")} required />
                      {services.length === 0 ? (
                        <div className="alert alert-warning" role="status">
                          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                          {tr("No services available for this sub-category yet.")}
                        </div>
                      ) : (
                        <SearchablePicker
                          id="offering-service-picker"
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
                </div>
              </FormSection>

              <FormSection
                id="offering-details"
                icon={FileText}
                title={tr("Describe it")}
                description={tr("A clear title and short description help clients know exactly what they’re requesting.")}
                done={!!form.title.trim() || !!form.description.trim()}
              >
                <div className="space-y-5">
                  <div>
                    <FieldLabel htmlFor="offering-title" label={tr("Title")} optional />
                    <input
                      id="offering-title"
                      placeholder={tr("e.g. Wedding Photography")}
                      value={form.title}
                      onChange={(e) => setForm({ ...form, title: e.target.value })}
                    />
                  </div>
                  <div>
                    <FieldLabel htmlFor="offering-description" label={tr("Description")} optional />
                    <textarea
                      id="offering-description"
                      rows={4}
                      placeholder={tr("Tell clients what’s included, what you need from them, and what makes this service different.")}
                      value={form.description}
                      onChange={(e) => setForm({ ...form, description: e.target.value })}
                    />
                  </div>
                </div>
              </FormSection>

              <FormSection
                id="offering-pricing"
                icon={BadgeDollarSign}
                title={tr("Pricing & time")}
                description={tr("Choose how clients will see your price, then add timing and photo details.")}
                done={form.pricingMode === 'DISCUSS' || !!form.basePrice}
              >
                <div className="space-y-5">
                  <div>
                    <FieldLabel label={t('provider.offering.pricingTitle')} required />
                    <div className="grid gap-2.5 sm:grid-cols-3">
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
                            className={`relative flex h-full min-h-[104px] flex-col rounded-xl border p-3.5 text-left transition duration-150 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-500/20 ${
                              selected
                                ? 'border-brand-500 bg-brand-50 shadow-xs ring-1 ring-brand-500/20 dark:bg-brand-500/10'
                                : 'border-ink-200 bg-surface hover:border-brand-300 hover:bg-brand-50/30'
                            }`}
                          >
                            <span
                              className={`flex h-5 w-5 items-center justify-center rounded-full border ${
                                selected ? 'border-brand-600 bg-brand-600 text-white dark:text-home-night' : 'border-ink-300'
                              }`}
                              aria-hidden="true"
                            >
                              {selected && <Check className="h-3 w-3" />}
                            </span>
                            <span className="mt-2 block text-sm font-bold text-ink-950">{option.label}</span>
                            <span className="mt-1 block text-xs leading-relaxed text-ink-500">{option.hint}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid gap-5 sm:grid-cols-2">
                    {form.pricingMode !== 'DISCUSS' && (
                      <div>
                        <FieldLabel htmlFor="offering-price" label={t('provider.offering.priceLabel')} required />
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
                    <div>
                      <FieldLabel htmlFor="offering-duration" label={tr("Duration")} optional />
                      <div className="relative">
                        <Clock3 className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-ink-400" aria-hidden="true" />
                        <input
                          id="offering-duration"
                          className="pl-9"
                          placeholder={tr("e.g. 2 hours, half day")}
                          value={form.duration}
                          onChange={(e) => setForm({ ...form, duration: e.target.value })}
                        />
                      </div>
                    </div>
                  </div>

                  <div>
                    <FieldLabel htmlFor="offering-availability" label={tr("Availability note")} optional />
                    <input
                      id="offering-availability"
                      placeholder={tr("e.g. Mon–Sat, 8:00 AM – 6:00 PM")}
                      value={form.availabilityNote}
                      onChange={(e) => setForm({ ...form, availabilityNote: e.target.value })}
                    />
                  </div>

                  <div>
                    <FieldLabel label={tr("Service photos")} optional />
                    <label className="group flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-ink-300 bg-ink-50/40 px-5 py-7 text-center transition hover:border-brand-400 hover:bg-brand-50/40 focus-within:border-brand-400 focus-within:ring-4 focus-within:ring-brand-500/10">
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        multiple
                        disabled={images.length >= 8}
                        className="sr-only"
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
                      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-surface text-brand-700 shadow-xs">
                        <UploadCloud className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <span className="mt-3 text-sm font-bold text-ink-900">
                        {images.length >= 8 ? tr('Maximum photos added') : tr('Click to add photos')}
                      </span>
                      <span className="mt-1 text-xs text-ink-500">
                        {tr('JPG, PNG or WebP')} · {images.length}/8
                      </span>
                    </label>
                    {images.length > 0 && (
                      <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4">
                        {images.map((img, index) => (
                          <div key={img.storageKey} className="relative overflow-hidden rounded-xl border border-ink-200">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={img.url} alt="" className="h-24 w-full object-cover" />
                            {img.uploading && (
                              <span className="absolute inset-0 flex items-center justify-center bg-ink-950/40 text-xs font-bold text-white">
                                ...
                              </span>
                            )}
                            <button
                              type="button"
                              className="absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-lg bg-ink-950/60 text-white transition hover:bg-ink-950/80"
                              aria-label={`Remove photo ${index + 1}`}
                              onClick={() => setImages((prev) => prev.filter((i) => i.storageKey !== img.storageKey))}
                            >
                              <X className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </FormSection>

              {attributes.length > 0 && (
                <FormSection
                  id="offering-attributes"
                  icon={ClipboardList}
                  title={tr("Tell clients about your service")}
                  description={tr("Details specific to the category you chose.")}
                  done={Object.keys(attributeValues).length > 0}
                >
                  <DynamicAttributeForm
                    attributes={attributes}
                    values={attributeValues}
                    onChange={(id, value) => setAttributeValues((prev) => ({ ...prev, [id]: value }))}
                  />
                </FormSection>
              )}
            </>
          )}

          {isOnboarding && (
            <FormSection
              id="offering-location"
              icon={MapPin}
              title={tr("Your base location")}
              description={tr("Clients see how far away you are. Drag the pin or click the map to adjust it.")}
              done={locationChanged || !!onboardingState?.location}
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
                <MapPin className="h-4 w-4" aria-hidden="true" />
                {tr("Use my current location")}
              </button>
            </FormSection>
          )}

          <div className="sticky bottom-[calc(3.25rem+env(safe-area-inset-bottom))] z-10 rounded-2xl border border-ink-200 bg-surface/95 p-3 shadow-card backdrop-blur-xl md:bottom-0">
            {error && (
              <div className="alert alert-error mb-3" role="alert">
                <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{tr(error)}</span>
              </div>
            )}
            <button type="submit" disabled={loading} className="btn-primary btn-lg w-full">
              {loading ? 'Saving…' : skipOffering ? 'Finish setup' : isOnboarding ? 'Add service & finish' : 'Add service'}
            </button>
          </div>
        </form>

        {!skipOffering && (
          <aside className="hidden lg:block">
            <div className="sticky top-20 space-y-4">
              <div className="surface-card overflow-hidden">
                <div className="border-b border-ink-100 bg-ink-50/40 px-4 py-3.5">
                  <p className="eyebrow-muted">{tr('Add a service')}</p>
                  <p className="mt-1 text-sm font-bold text-ink-950">{tr('Live summary')}</p>
                </div>
                <dl className="divide-y divide-ink-100 px-4">
                  {summaryRows.map((row) => (
                    <div key={row.label} className="flex items-start justify-between gap-3 py-3">
                      <dt className="shrink-0 text-xs text-ink-500">{row.label}</dt>
                      <dd className="min-w-0 text-right text-xs font-bold text-ink-900">{row.value}</dd>
                    </div>
                  ))}
                </dl>
              </div>
              <div className="surface-card p-4">
                <p className="eyebrow-muted mb-3">{tr('Checklist')}</p>
                <ChecklistPills items={checklist} />
              </div>
              <div className="flex items-start gap-2 rounded-xl border border-brand-200 bg-brand-50/50 p-3 text-xs leading-relaxed text-ink-600 dark:border-brand-500/20 dark:bg-brand-500/5">
                <Camera className="mt-0.5 h-4 w-4 shrink-0 text-brand-700" aria-hidden="true" />
                <p>{tr('Listings with clear photos and details get more serious requests.')}</p>
              </div>
            </div>
          </aside>
        )}
      </div>
    </main>
  );
}

export default function NewServiceOfferingPage() {
  const { translateMessage: tr } = useI18n();
  return (
    <Suspense fallback={null}>
      <NewServiceOfferingForm />
    </Suspense>
  );
}
