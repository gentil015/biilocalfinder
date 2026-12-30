'use client';

import Link from '@/components/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, ImagePlus, UserRound, X } from 'lucide-react';
import { AlertsCard } from '@/components/alerts-card';
import { DynamicAttributeForm } from '@/components/attributes/dynamic-attribute-form';
import { PasswordField } from '@/components/auth-fields';
import { useAuth } from '@/components/auth-provider';
import { useI18n } from '@/components/locale-provider';
import { needsAmount, PriceFields, type PriceType } from '@/components/price-fields';
import { PlaceInput } from '@/components/service-input';
import { FieldLabel } from '@/components/ui/field-label';
import { LoadingBlock } from '@/components/ui/page';
import { ServiceMissing } from '@/components/service-missing';
import { SearchablePicker } from '@/components/ui/searchable-picker';
import {
  ApiError,
  authApi,
  categoriesApi,
  filesApi,
  locationsApi,
  offeringsApi,
  portfolioApi,
  providerOnboardingApi,
  providersApi,
  servicesApi,
} from '@/lib/api';
import { CURRENT_TERMS_VERSION } from '@/lib/legal';
import { track } from '@/lib/visit';

const PHOTOS = 6;
const IMAGES = 'image/jpeg,image/png,image/webp';

interface Photo {
  file: File;
  url: string;
}

/**
 * Everything a client needs to see, on one page: who, what, where, how much
 * and photos. The account is made with it, so nothing waits for a next step.
 */
export function JoinForm() {
  const router = useRouter();
  const { user, loading, login } = useAuth();
  const { locale, setLocale, translateMessage: tr } = useI18n();
  const [ready, setReady] = useState(false);
  const [form, setForm] = useState({ firstName: '', lastName: '', business: '', phone: '', email: '', password: '', place: '' });
  const [terms, setTerms] = useState(false);
  const [services, setServices] = useState<any[] | null>(null);
  const [serviceId, setServiceId] = useState('');
  const [attributes, setAttributes] = useState<any[]>([]);
  const [answers, setAnswers] = useState<Record<string, unknown>>({});
  const [priceType, setPriceType] = useState<PriceType>('STARTING_FROM');
  const [amount, setAmount] = useState('');
  const [face, setFace] = useState<Photo | null>(null);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [taken, setTaken] = useState(false);
  const [step, setStep] = useState<string | null>(null);
  const [done, setDone] = useState<{ providerId: string; lostPhotos: number } | null>(null);
  // What is saved already, so trying again never saves it twice.
  const saved = useRef({ busy: false, account: false, offering: false, faceUrl: '', projectId: '', photos: new Set<string>() });
  const update = useCallback((patch: Partial<typeof form>) => setForm((now) => ({ ...now, ...patch })), []);

  // Someone who already has an account continues where they are.
  useEffect(() => {
    if (loading || saved.current.busy || done) return;
    if (!user) return setReady(true);
    if (user.role !== 'PROVIDER') return router.replace(user.role === 'ADMIN' ? '/admin/find-someone' : '/become-a-provider');
    if (saved.current.account) return;
    providerOnboardingApi
      .getState()
      .then((state) => {
        if (state.onboardingStep === 'COMPLETED') return router.replace('/provider/dashboard');
        if (state.hasActiveOffering || state.onboardingStep === 'VERIFICATION') return router.replace('/provider/onboarding');
        saved.current.account = true;
        update({ firstName: user.firstName ?? '', lastName: user.lastName ?? '', phone: state.phone ?? state.accountPhone ?? '' });
        setReady(true);
      })
      .catch(() => router.replace('/provider/onboarding'));
  }, [user, loading, done, router, update]);

  // A link we prepared for this person. The part after # never reaches a server.
  useEffect(() => {
    const given = new URLSearchParams(window.location.hash.slice(1));
    if (![...given.keys()].length) return;
    window.history.replaceState(null, '', window.location.pathname + window.location.search);
    const [firstName = '', ...rest] = (given.get('name') ?? '').trim().split(/\s+/);
    update({ firstName, lastName: rest.join(' '), place: given.get('place') ?? '' });
    if (given.get('service')) setServiceId(given.get('service')!);
    if (Number(given.get('price')) > 0) setAmount(String(Number(given.get('price'))));
  }, [update]);

  useEffect(() => {
    servicesApi.list().then(setServices).catch(() => setServices([]));
  }, []);
  const service = services?.find((item) => item.id === serviceId);
  const categoryId = service?.categoryId;
  useEffect(() => {
    setAnswers({});
    setAttributes([]);
    if (!categoryId) return;
    let cancelled = false;
    categoriesApi
      .attributes(categoryId)
      .then((list) => !cancelled && setAttributes(list.filter((attribute: any) => attribute.isRequired)))
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [categoryId]);
  const options = useMemo(() => (services ?? []).map((item) => ({ value: item.id, label: item.name, group: item.category?.name })), [services]);

  const guest = !saved.current.account;
  function problem(): string | null {
    if (!form.firstName.trim() || !form.lastName.trim()) return tr('Enter your first name and last name.');
    if (form.phone.replace(/\D/g, '').length < 9) return tr('Enter your phone number.');
    if (guest && form.password.length < 8) return tr('Use a password with 8 or more characters.');
    if (!service) return tr('Choose a service.');
    if (needsAmount(priceType) && !(Number(amount) > 0)) return tr('Enter a price above zero.');
    const missing = attributes.find((item) => answers[item.id] == null || answers[item.id] === '');
    if (missing) return `${tr('Please answer:')} ${missing.name}`;
    if (!form.place.trim()) return tr('Tell us where you work.');
    if (guest && !terms) return tr('Accept the Terms to continue.');
    return null;
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const message = problem();
    setError(message);
    setTaken(false);
    if (message) return;
    const now = saved.current;
    now.busy = true;
    setStep(tr('Finding your place…'));
    try {
      // First, because a wrong place must not leave a half-made account.
      const [place] = await locationsApi.search(form.place.trim());
      if (!place) throw new ApiError(tr('We could not find that place. Try the city name.'), 400);

      if (!now.account) {
        setStep(tr('Making your account…'));
        const tokens = await authApi.register({
          firstName: form.firstName.trim(),
          lastName: form.lastName.trim(),
          email: form.email.trim().toLowerCase() || undefined,
          phone: form.phone.trim(),
          countryCode: 'RW',
          password: form.password,
          role: 'PROVIDER',
          termsAccepted: true,
          termsVersion: CURRENT_TERMS_VERSION,
        });
        now.account = true;
        // A new account starts in English; keep the language this person is reading.
        await setLocale(locale);
        await login(tokens);
        track('provider_registered');
      }

      setStep(tr('Saving your service…'));
      if (face && !now.faceUrl) now.faceUrl = await filesApi.uploadImage(face.file).then(({ url }) => url, () => '');
      await providerOnboardingApi.selectType('INDIVIDUAL');
      await providerOnboardingApi.updateProfile({
        businessName: form.business.trim() || `${form.firstName.trim()} ${form.lastName.trim()}`,
        phone: form.phone.trim(),
        logoUrl: now.faceUrl || undefined,
      });
      if (!now.offering) {
        await offeringsApi.create({ serviceId, priceType, basePrice: needsAmount(priceType) ? Number(amount) : null, attributeValues: answers });
        now.offering = true;
      }
      const label = form.place.trim();
      await providersApi.setLocation({ latitude: place.latitude, longitude: place.longitude, city: place.city || label, label });

      let lostPhotos = 0;
      for (const [index, photo] of photos.entries()) {
        if (now.photos.has(photo.url)) continue;
        setStep(`${tr('Adding your photos…')} ${index + 1}/${photos.length}`);
        try {
          const { key, url } = await filesApi.uploadImage(photo.file);
          if (!now.projectId) now.projectId = (await portfolioApi.create({ title: service.name, serviceId })).id;
          await portfolioApi.addImage(now.projectId, { url, storageKey: key });
          now.photos.add(photo.url);
        } catch {
          // One bad photo must not keep the page offline; they can add it later.
          lostPhotos += 1;
        }
      }

      const state = await providerOnboardingApi.getState();
      if (state.licences.some((licence) => !licence.allowed && licence.canSend && licence.status !== 'WAITING')) {
        router.push('/provider/onboarding/permit');
        return;
      }
      const finished = await providerOnboardingApi.complete();
      setDone({ providerId: finished.id, lostPhotos });
      window.scrollTo({ top: 0 });
    } catch (err) {
      setTaken(err instanceof ApiError && err.status === 409);
      setError(err instanceof ApiError && err.message ? tr(err.message) : tr('Could not save. Try again.'));
    } finally {
      now.busy = false;
      setStep(null);
    }
  }

  const pick = (files: FileList | null) => Array.from(files ?? []).map((file) => ({ file, url: URL.createObjectURL(file) }));

  if (done) {
    return (
      <main className="page-narrow py-10 text-center">
        <CheckCircle2 className="mx-auto h-14 w-14 text-ink-950" aria-hidden="true" />
        <h1 className="page-title mt-4">{tr('Your page is online')}</h1>
        <p className="body-text mt-2">{tr('Clients can find you now. Share your page with people you know.')}</p>
        {done.lostPhotos > 0 && <p className="alert alert-info mt-5 text-left">{tr('Some photos could not be added. You can add them later.')}</p>}
        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
          <Link href={`/providers/${done.providerId}`} className="btn-primary min-h-12">{tr('See my page')}</Link>
          <Link href="/provider/dashboard" className="btn-secondary min-h-12">{tr('Go to my business')}</Link>
        </div>
        <AlertsCard className="mt-8 text-left" title="Hear about new jobs" body="Turn on alerts, so you can answer a client quickly." />
        {!form.email && !user?.email && <p className="alert alert-info mt-5 text-left">{tr('Add your email in your account. You need it if you forget your password.')}</p>}
      </main>
    );
  }
  if (!ready) return <main className="page-narrow py-10"><LoadingBlock label={tr('Loading…')} /></main>;

  return (
    <main className="page-narrow py-6 md:py-10">
      <h1 className="page-title">{tr('Put your work online')}</h1>
      <p className="mt-2 text-ink-700">{tr('One page, about 3 minutes. Free for up to 3 services. Clients pay you directly.')}</p>

      <form onSubmit={submit} noValidate className="mt-6 space-y-6">
        <section className="surface-card space-y-5 p-5 sm:p-6">
          <h2 className="section-title">{tr('About you')}</h2>
          <label className="flex cursor-pointer items-center gap-4 rounded-2xl focus-within:ring-2 focus-within:ring-brand-600/25">
            <span className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full bg-ink-100 text-ink-600">
              {face ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={face.url} alt="" className="h-full w-full object-cover" />
              ) : (
                <UserRound className="h-8 w-8" aria-hidden="true" />
              )}
            </span>
            <span className="text-md font-semibold text-ink-950 underline underline-offset-4">{tr(face ? 'Change photo' : 'Add your photo or logo')}</span>
            <input
              type="file"
              accept={IMAGES}
              className="sr-only"
              onChange={(event) => {
                const [photo] = pick(event.target.files);
                event.target.value = '';
                saved.current.faceUrl = '';
                if (photo) setFace(photo);
              }}
            />
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <FieldLabel htmlFor="firstName" label={tr('First name')} />
              <input id="firstName" autoComplete="given-name" maxLength={60} value={form.firstName} onChange={(event) => update({ firstName: event.target.value })} />
            </div>
            <div>
              <FieldLabel htmlFor="lastName" label={tr('Last name')} />
              <input id="lastName" autoComplete="family-name" maxLength={60} value={form.lastName} onChange={(event) => update({ lastName: event.target.value })} />
            </div>
          </div>
          <div>
            <FieldLabel htmlFor="business" label={tr('Business name')} optional />
            <input id="business" autoComplete="organization" maxLength={150} value={form.business} onChange={(event) => update({ business: event.target.value })} />
          </div>
          <div>
            <FieldLabel htmlFor="phone" label={tr('Phone number')} />
            <input id="phone" type="tel" inputMode="tel" autoComplete="tel" maxLength={30} placeholder="0788 123 456" value={form.phone} onChange={(event) => update({ phone: event.target.value })} />
            <p className="hint">{tr('Shared with a client only after you agree on a job.')}</p>
          </div>
          {guest && (
            <>
              <div>
                <FieldLabel htmlFor="email" label={tr('Email')} optional />
                <input id="email" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" maxLength={254} value={form.email} onChange={(event) => update({ email: event.target.value })} />
                <p className="hint">{tr('We send new jobs here. You also need it if you forget your password.')}</p>
              </div>
              <PasswordField id="password" label={tr('Password')} autoComplete="new-password" minLength={8} hint={tr('8 or more characters.')} value={form.password} onChange={(event) => update({ password: event.target.value })} />
            </>
          )}
        </section>

        <section className="surface-card space-y-5 p-5 sm:p-6">
          <h2 className="section-title">{tr('Your work')}</h2>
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
          <DynamicAttributeForm attributes={attributes} values={answers} onChange={(id, value) => setAnswers((now) => ({ ...now, [id]: value }))} />
          <div>
            <FieldLabel htmlFor="place" label={tr('Where do you work from?')} />
            <PlaceInput id="place" value={form.place} onChange={(place) => update({ place })} />
          </div>
        </section>

        <section className="surface-card p-5 sm:p-6">
          <h2 className="section-title">{tr('Photos of your work')}</h2>
          <p className="mt-1 text-ink-700">{tr('Add 3 or more. People choose with their eyes, and your photos also show on the Ideas page.')}</p>
          <ul className="mt-4 grid grid-cols-3 gap-3">
            {photos.map((photo, index) => (
              <li key={photo.url} className="relative aspect-square overflow-hidden rounded-2xl bg-ink-100">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={photo.url} alt="" className="h-full w-full object-cover" />
                <button
                  type="button"
                  aria-label={`${tr('Remove photo')} ${index + 1}`}
                  onClick={() => setPhotos((now) => now.filter((item) => item.url !== photo.url))}
                  className="absolute right-0 top-0 flex h-11 w-11 items-center justify-center"
                >
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-home-night/80 text-white"><X className="h-4 w-4" aria-hidden="true" /></span>
                </button>
              </li>
            ))}
            {photos.length < PHOTOS && (
              <li>
                <label className="flex aspect-square cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl border border-dashed border-ink-400 p-2 text-center text-sm font-semibold text-ink-950 focus-within:ring-2 focus-within:ring-brand-600/25">
                  <ImagePlus className="h-6 w-6" aria-hidden="true" />
                  {tr('Add photos')}
                  <input
                    type="file"
                    accept={IMAGES}
                    multiple
                    className="sr-only"
                    onChange={(event) => {
                      const added = pick(event.target.files);
                      event.target.value = '';
                      setPhotos((now) => [...now, ...added].slice(0, PHOTOS));
                    }}
                  />
                </label>
              </li>
            )}
          </ul>
        </section>

        {guest && (
          <label className="check-row">
            <input type="checkbox" checked={terms} onChange={(event) => setTerms(event.target.checked)} />
            <span>
              {tr('I accept the')} <Link href="/terms" target="_blank" rel="noreferrer" className="font-semibold underline underline-offset-4">{tr('Terms')}</Link>{' '}
              {tr('and the')} <Link href="/privacy" target="_blank" rel="noreferrer" className="font-semibold underline underline-offset-4">{tr('Privacy Policy')}</Link>
            </span>
          </label>
        )}
        {error && (
          <div className="alert alert-error" role="alert">
            <div>
              {error}
              {taken && <Link href="/login" className="mt-1 block font-semibold underline">{tr('Log in')}</Link>}
            </div>
          </div>
        )}
        <button type="submit" disabled={step !== null} aria-live="polite" className="btn-primary min-h-14 w-full text-lg">{step ?? tr('Put my page online')}</button>
        {guest && (
          <p className="text-center text-md text-ink-700">
            {tr('Registered business, team or agency?')} <Link href="/register?role=provider" className="text-link">{tr('Sign up here')}</Link>
          </p>
        )}
      </form>
    </main>
  );
}
