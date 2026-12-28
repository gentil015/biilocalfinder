'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ChevronDown, ImagePlus, LocateFixed, MapPin, X } from 'lucide-react';
import {
  ApiError,
  categoriesApi,
  filesApi,
  locationsApi,
  offeringsApi,
  providerOnboardingApi,
  providersApi,
  servicesApi,
  type GeocodeResult,
  type ProviderOnboardingState,
} from '@/lib/api';
import { DynamicAttributeForm } from '@/components/attributes/dynamic-attribute-form';
import { useI18n } from '@/components/locale-provider';
import { LocationPickerMap } from '@/components/location-picker-map';
import { PriceFields, needsAmount, type PriceType } from '@/components/price-fields';
import { FieldLabel } from '@/components/ui/field-label';
import { ServiceMissing } from '@/components/service-missing';
import { SearchablePicker } from '@/components/ui/searchable-picker';

const MAX_PHOTOS = 8;
/** Kigali: where the map opens for someone who prefers to place the pin by hand. */
const MAP_START = { latitude: -1.9441, longitude: 30.0619 };

interface Photo {
  storageKey: string;
  url: string;
  uploading?: boolean;
}

interface Place {
  latitude: number;
  longitude: number;
  label?: string;
  city?: string;
}

/**
 * Adding a service: what it is and what it costs. Anything the category
 * insists on is asked up front; everything else waits under "Add more".
 * During sign-up it also asks where the provider works, then finishes setup.
 */
export function ServiceForm({ setup }: { setup?: ProviderOnboardingState }) {
  const router = useRouter();
  const { translateMessage: tr } = useI18n();
  // Someone who left setup after adding a service only has the place left.
  const needsService = !setup?.hasActiveOffering;

  const [services, setServices] = useState<any[] | null>(null);
  const [serviceId, setServiceId] = useState('');
  const [attributes, setAttributes] = useState<any[]>([]);
  const [answers, setAnswers] = useState<Record<string, unknown>>({});
  const [priceType, setPriceType] = useState<PriceType>('FIXED');
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [duration, setDuration] = useState('');
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [place, setPlace] = useState<Place | null>(setup?.location ? { ...setup.location, city: setup.location.city ?? undefined } : null);
  // A place that was typed but not looked up yet.
  const typedPlace = useRef('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  // If finishing setup fails after the service was saved, do not add it twice.
  const created = useRef(false);

  useEffect(() => {
    if (!needsService) return;
    servicesApi.list().then(setServices).catch(() => setServices([]));
  }, [needsService]);

  const categoryId = services?.find((service) => service.id === serviceId)?.categoryId;
  useEffect(() => {
    setAnswers({});
    setAttributes([]);
    if (!categoryId) return;
    let cancelled = false;
    categoriesApi
      .attributes(categoryId)
      .then((list) => !cancelled && setAttributes(list))
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [categoryId]);

  const options = useMemo(
    () => (services ?? []).map((s) => ({ value: s.id, label: s.name, group: s.category?.name })),
    [services],
  );
  const required = attributes.filter((attribute) => attribute.isRequired);
  const optional = attributes.filter((attribute) => !attribute.isRequired);
  const answer = (id: string, value: unknown) => setAnswers((prev) => ({ ...prev, [id]: value }));

  async function addPhotos(files: File[]) {
    setError(null);
    for (const file of files.slice(0, MAX_PHOTOS - photos.length)) {
      const temporary = `uploading-${file.name}-${file.lastModified}`;
      setPhotos((prev) => [...prev, { storageKey: temporary, url: URL.createObjectURL(file), uploading: true }]);
      try {
        const saved = await filesApi.uploadImage(file);
        setPhotos((prev) => prev.map((p) => (p.storageKey === temporary ? { storageKey: saved.key, url: saved.url } : p)));
      } catch {
        setPhotos((prev) => prev.filter((p) => p.storageKey !== temporary));
        setError(`${tr('This photo could not be uploaded:')} ${file.name}`);
      }
    }
  }

  function problem(): string | null {
    if (needsService && !created.current) {
      if (!serviceId) return tr('Choose a service.');
      if (needsAmount(priceType) && !(Number(amount) > 0)) return tr('Enter a price above zero.');
      const missing = required.find((a) => answers[a.id] == null || answers[a.id] === '');
      if (missing) return `${tr('Please answer:')} ${missing.name}`;
    }
    if (setup && !place && typedPlace.current.trim().length < 2) return tr('Tell us where you work.');
    return null;
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const message = problem();
    setError(message);
    if (message) return;
    setSaving(true);
    let needsPermit = false;
    let base = place;
    if (setup && !base) {
      // Many people type "Kigali" and press Finish. Look it up for them.
      const typed = typedPlace.current.trim();
      const found = await locationsApi.search(typed).catch(() => null);
      if (!found?.length) {
        setError(tr(found ? 'We could not find that place. Try the city name.' : 'Place search is not working right now. Use your location instead.'));
        setSaving(false);
        return;
      }
      base = { latitude: found[0].latitude, longitude: found[0].longitude, city: found[0].city ?? typed, label: typed };
      setPlace(base);
    }
    try {
      if (needsService && !created.current) {
        const saved = await offeringsApi.create({
          serviceId,
          priceType,
          basePrice: needsAmount(priceType) ? Number(amount) : null,
          description: description.trim() || undefined,
          duration: duration.trim() || undefined,
          images: photos.filter((p) => !p.uploading).map(({ storageKey, url }) => ({ storageKey, url })),
          attributeValues: answers,
        });
        created.current = true;
        needsPermit = saved.needsPermit;
      }
      if (setup && base) {
        await providersApi.setLocation({
          latitude: base.latitude,
          longitude: base.longitude,
          city: base.city,
          label: base.label,
        });
        const { licences } = await providerOnboardingApi.getState();
        if (licences.some((licence) => !licence.allowed && licence.canSend && licence.status !== 'WAITING')) {
          router.push('/provider/onboarding/permit');
          return;
        }
        await providerOnboardingApi.complete();
      }
      router.push(setup ? '/provider/dashboard' : needsPermit ? '/provider/permit' : '/provider/offerings');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : tr('Could not save. Try again.'));
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="surface-card space-y-6 p-5 sm:p-6">
      {needsService && (
        <>
          <div>
            <FieldLabel htmlFor="service" label={tr('Which service?')} />
            <SearchablePicker
              id="service"
              options={options}
              findMore={servicesApi.idsFor}
              value={serviceId}
              onChange={setServiceId}
              placeholder={services ? tr('Choose a service') : tr('Loading services…')}
              searchPlaceholder={tr('Search services…')}
              emptyLabel={tr('No matching service')}
            />
            <ServiceMissing />
          </div>

          <PriceFields type={priceType} amount={amount} onType={setPriceType} onAmount={setAmount} />
          <DynamicAttributeForm attributes={required} values={answers} onChange={answer} />

          <details className="group rounded-lg border border-ink-200">
            <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between px-4 text-md font-semibold text-ink-950 [&::-webkit-details-marker]:hidden">
              {tr('Add photos and details (optional)')}
              <ChevronDown className="h-4 w-4 text-ink-400 group-open:rotate-180" aria-hidden="true" />
            </summary>
            <div className="space-y-5 border-t border-ink-200 p-4">
              <div>
                <FieldLabel htmlFor="service-description" label={tr('What is included?')} />
                <textarea
                  id="service-description"
                  rows={3}
                  maxLength={2000}
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                />
              </div>
              <div>
                <FieldLabel htmlFor="service-duration" label={tr('How long does it take?')} />
                <input
                  id="service-duration"
                  placeholder={tr('e.g. 2 hours')}
                  value={duration}
                  onChange={(event) => setDuration(event.target.value)}
                />
              </div>
              <DynamicAttributeForm attributes={optional} values={answers} onChange={answer} />
              <div>
                <p className="mb-2 text-sm font-semibold text-ink-900">{tr('Photos')} ({photos.length}/{MAX_PHOTOS})</p>
                <ul className="grid grid-cols-4 gap-2">
                  {photos.map((photo, index) => (
                    <li key={photo.storageKey} className="relative aspect-square overflow-hidden rounded-lg bg-ink-100">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={photo.url} alt="" className={`h-full w-full object-cover ${photo.uploading ? 'opacity-40' : ''}`} />
                      <button
                        type="button"
                        aria-label={`${tr('Remove')} ${index + 1}`}
                        onClick={() => setPhotos((prev) => prev.filter((p) => p.storageKey !== photo.storageKey))}
                        className="absolute right-1 top-1 flex h-8 w-8 items-center justify-center rounded-full bg-home-night/70 text-white"
                      >
                        <X className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                  {photos.length < MAX_PHOTOS && (
                    <li>
                      <label className="flex aspect-square cursor-pointer items-center justify-center rounded-lg border border-dashed border-ink-300 text-brand-700 focus-within:ring-2 focus-within:ring-brand-600/25">
                        <ImagePlus className="h-6 w-6" aria-hidden="true" />
                        <span className="sr-only">{tr('Add photos')}</span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          multiple
                          className="sr-only"
                          onChange={(event) => {
                            const files = Array.from(event.target.files ?? []);
                            event.target.value = '';
                            void addPhotos(files);
                          }}
                        />
                      </label>
                    </li>
                  )}
                </ul>
              </div>
            </div>
          </details>
        </>
      )}

      {setup && <PlaceField place={place} onChange={setPlace} onType={(text) => (typedPlace.current = text)} />}

      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}
      <button type="submit" disabled={saving || photos.some((p) => p.uploading)} className="btn-primary min-h-12 w-full">
        {tr(saving ? 'Saving…' : setup ? 'Finish' : 'Add service')}
      </button>
    </form>
  );
}

/** Where a provider is based: type a place, use the phone's location, or move the pin. */
function PlaceField({ place, onChange, onType }: { place: Place | null; onChange: (place: Place) => void; onType: (text: string) => void }) {
  const { translateMessage: tr } = useI18n();
  const [text, setText] = useState(place?.label ?? place?.city ?? '');
  const [results, setResults] = useState<GeocodeResult[] | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function find() {
    if (text.trim().length < 2) return;
    setBusy(true);
    setMessage(null);
    try {
      const found = await locationsApi.search(text.trim());
      setResults(found.slice(0, 5));
      if (found.length === 0) setMessage(tr('We could not find that place. Try the city name.'));
    } catch {
      setMessage(tr('Place search is not working right now. Use your location instead.'));
    } finally {
      setBusy(false);
    }
  }

  function locate() {
    setMessage(null);
    if (!navigator.geolocation) {
      setMessage(tr('Your browser does not support location.'));
      return;
    }
    setBusy(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const typed = text.trim() || undefined;
        onChange({ latitude: coords.latitude, longitude: coords.longitude, city: typed, label: typed });
        setResults(null);
        setBusy(false);
      },
      () => {
        setMessage(tr('We could not get your location. Type your area instead.'));
        setBusy(false);
      },
      { timeout: 10000 },
    );
  }

  return (
    <div>
      <FieldLabel htmlFor="place" label={tr('Where do you work from?')} />
      <div className="flex gap-2">
        <input
          id="place"
          value={text}
          placeholder={tr('Area and city, e.g. Remera, Kigali')}
          onChange={(event) => {
            setText(event.target.value);
            onType(event.target.value);
            // Someone who placed a pin can still name the area clients will see.
            if (place) onChange({ ...place, city: event.target.value.trim() || undefined, label: event.target.value.trim() || undefined });
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              void find();
            }
          }}
        />
        <button type="button" onClick={() => void find()} disabled={busy} className="btn-secondary shrink-0">{tr('Search')}</button>
      </div>
      {results && results.length > 0 && (
        <ul className="mt-2 divide-y divide-ink-200 rounded-lg border border-ink-200">
          {results.map((result) => (
            <li key={`${result.latitude},${result.longitude},${result.label}`}>
              <button
                type="button"
                className="min-h-11 w-full px-4 py-2 text-left text-sm font-medium text-ink-800 hover:bg-brand-50"
                onClick={() => {
                  onChange({ latitude: result.latitude, longitude: result.longitude, city: result.city ?? text.trim(), label: result.label });
                  setText(result.label);
                  setResults(null);
                }}
              >
                {result.label}
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-2 flex flex-wrap gap-x-5">
        <button type="button" onClick={locate} disabled={busy} className="btn-link inline-flex min-h-11 items-center gap-2 text-sm">
          <LocateFixed className="h-4 w-4" aria-hidden="true" />
          {tr('Use my location')}
        </button>
        {!place && (
          // Always possible, even when location is refused and place search is down.
          <button
            type="button"
            onClick={() => {
              const typed = text.trim() || undefined;
              setMessage(null);
              onChange({ ...MAP_START, city: typed, label: typed });
            }}
            className="btn-link inline-flex min-h-11 items-center gap-2 text-sm"
          >
            <MapPin className="h-4 w-4" aria-hidden="true" />
            {tr('Choose on the map')}
          </button>
        )}
      </div>
      {message && <p className="error-text" role="alert">{message}</p>}
      {place && (
        <div className="mt-2">
          <div className="overflow-hidden rounded-lg border border-ink-200">
            <LocationPickerMap
              height={180}
              center={{ lat: place.latitude, lng: place.longitude }}
              onCenterChange={({ lat, lng }) => onChange({ ...place, latitude: lat, longitude: lng })}
            />
          </div>
          <p className="mt-1.5 text-sm text-ink-600">{tr('Move the pin if it is not right. Clients only see the general area.')}</p>
        </div>
      )}
    </div>
  );
}
