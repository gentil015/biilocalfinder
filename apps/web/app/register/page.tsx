'use client';

import { Suspense, useEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  LoaderCircle,
  LockKeyhole,
  Mail,
  ShieldCheck,
  UserRound,
  Wrench,
} from 'lucide-react';
import { authApi, ApiError } from '@/lib/api';
import { AuthShell, AUTH_POINTS_CLIENT, AUTH_POINTS_PROVIDER } from '@/components/auth-shell';
import { useAuth, homeForRole } from '@/components/auth-provider';
import { GoogleAuthButton } from '@/components/google-auth-button';
import { useI18n } from '@/components/locale-provider';
import type { MessageKey } from '@/lib/locales';
import { CURRENT_TERMS_VERSION } from '@/lib/legal';
import { COUNTRIES, DEFAULT_COUNTRY } from '@/lib/countries';

const ROLES = [
  {
    value: 'CLIENT' as const,
    labelKey: 'register.roleClient' as MessageKey,
    hintKey: 'register.roleClientHint' as MessageKey,
    icon: UserRound,
  },
  {
    value: 'PROVIDER' as const,
    labelKey: 'register.roleProvider' as MessageKey,
    hintKey: 'register.roleProviderHint' as MessageKey,
    icon: Wrench,
  },
];

function countryByCodeSafe(code:string){return (COUNTRIES.find(c=>c.code===code)?.dialCode)||'+250';}
function toE164(dial:string, phone:string){ const p=phone.trim(); if(!p) return undefined; if(p.startsWith('+')) return p.replace(/\\s+/g,''); const digits=p.replace(/\D/g,'').replace(/^0+/,''); return dial + digits; }

function RegisterForm() {
  const { t } = useI18n();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, loading: sessionLoading, login: adoptSession } = useAuth();
  const [role, setRole] = useState<'CLIENT' | 'PROVIDER'>(
    searchParams.get('role') === 'provider' ? 'PROVIDER' : 'CLIENT',
  );
  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    countryCode: DEFAULT_COUNTRY,
    password: '',
    confirmPassword: '',
  });
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const justRegistered = useRef(false);

  useEffect(() => {
    if (sessionLoading || !user) return;
    if (justRegistered.current) {
      justRegistered.current = false;
      return;
    }
    router.replace(homeForRole(user.role));
  }, [user, sessionLoading, router]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (form.password !== form.confirmPassword) {
      setError(t('register.passwordMismatch'));
      return;
    }
    if (!termsAccepted) {
      setError(t('register.acceptTermsError'));
      return;
    }

    setLoading(true);
    try {
      const ref = new URLSearchParams(window.location.search).get('ref');
      const dial = countryByCodeSafe(form.countryCode || DEFAULT_COUNTRY);
      const phone = toE164(dial, form.phone);
      if (phone && !/^\\+[1-9]\\d{7,14}$/.test(phone)) { setError('Enter a valid phone number for the selected country.'); return; }
      const tokens = await authApi.register({
        firstName: form.firstName,
        lastName: form.lastName,
        email: form.email,
        phone,
        countryCode: form.countryCode || DEFAULT_COUNTRY,
        password: form.password,
        role,
        termsAccepted: true,
        termsVersion: CURRENT_TERMS_VERSION,
      });
      justRegistered.current = true;
      const me = await adoptSession(tokens);
      if (ref && me?.id) { fetch((process.env.NEXT_PUBLIC_API_URL||'http://localhost:4000') + '/api/referrals/track', {method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({code: ref, refereeUserId: me.id})}).catch(()=>{}); }
      fetch((process.env.NEXT_PUBLIC_API_URL||'http://localhost:4000') + '/api/analytics-events', {method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({name: role==='PROVIDER'?'provider_registered':'customer_registered', userId: me?.id, countryCode: form.countryCode || DEFAULT_COUNTRY, refCode: ref || undefined})}).catch(()=>{});
      const requestedNext = new URLSearchParams(window.location.search).get('next');
      const next =
        requestedNext && requestedNext.startsWith('/') && !requestedNext.startsWith('//')
          ? requestedNext
          : null;
      const destination = next ?? (role === 'PROVIDER' ? '/provider/onboarding' : '/');
      if (!me.emailVerified) {
        router.push(`/verify-email?next=${encodeURIComponent(destination)}`);
        return;
      }
      router.push(destination);
    } catch (err) {
      justRegistered.current = false;
      setError(err instanceof ApiError ? err.message : t('register.failed'));
    } finally {
      setLoading(false);
    }
  }

  const isProvider = role === 'PROVIDER';
  const next = new URLSearchParams(typeof window !== 'undefined' ? window.location.search : '').get('next');

  return (
    <AuthShell
      mode="register"
      eyebrow={isProvider ? t('register.forProviders') : t('register.forClients')}
      heading={t('register.heroTitle')}
      description={isProvider ? t('register.heroDescriptionProvider') : t('register.heroDescriptionClient')}
      footer={
        <>
          {t('register.footer')}{' '}
          <Link href="/login" className="text-link">
            {t('register.footerAction')}
          </Link>
        </>
      }
      asideFooter={t('register.asideFooter')}
      points={isProvider ? AUTH_POINTS_PROVIDER : AUTH_POINTS_CLIENT}
    >
      <div className="relative overflow-hidden rounded-[28px] border border-ink-200/80 bg-surface/95 p-6 shadow-[0_24px_80px_-40px_rgba(11,23,18,0.45)] ring-1 ring-black/[0.02] backdrop-blur-sm sm:p-8">
        <div className="pointer-events-none absolute -right-16 -top-16 h-44 w-44 rounded-full bg-brand-500/10 blur-3xl" aria-hidden="true" />
        <div className="pointer-events-none absolute -bottom-16 -left-10 h-44 w-44 rounded-full bg-[#c9963f]/10 blur-3xl" aria-hidden="true" />

        <div className="relative">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-brand-200/80 bg-brand-50/80 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.14em] text-brand-700">
            <span className="h-1.5 w-1.5 rounded-full bg-brand-500" aria-hidden="true" />
            {t('register.eyebrow')}
          </div>

          <h2 className="font-display text-[2rem] font-extrabold leading-tight tracking-tight text-ink-950 sm:text-[2.15rem]">
            {t('register.title')}
          </h2>
          <p className="mt-2.5 max-w-sm text-[15px] leading-7 text-ink-500">{t('register.subtitle')}</p>

          <div className="mt-7">
            <p className="auth-label">{t('register.roleQuestion')}</p>
            <div role="radiogroup" aria-label={t('register.accountType')} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {ROLES.map(({ value, labelKey, hintKey, icon: Icon }) => {
                const active = role === value;
                return (
                  <button
                    key={value}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setRole(value)}
                    className={`group relative flex items-start gap-3 rounded-2xl border p-4 text-left transition duration-200 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-500/15 ${
                      active
                        ? 'border-brand-600 bg-brand-50/70 shadow-[0_0_0_1px_rgba(8,127,91,0.2)]'
                        : 'border-ink-200 bg-surface/60 hover:border-ink-300 hover:bg-ink-25'
                    }`}
                  >
                    <span className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition ${active ? 'bg-brand-700 text-white shadow-sm dark:text-home-night' : 'bg-ink-100 text-ink-600 group-hover:text-ink-800'}`}>
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-bold text-ink-950">{t(labelKey)}</span>
                      <span className="mt-1 block text-xs leading-relaxed text-ink-500">{t(hintKey)}</span>
                    </span>
                    <span aria-hidden="true" className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition ${active ? 'border-brand-700 bg-brand-700 text-white dark:text-home-night' : 'border-ink-300 bg-surface'}`}>
                      {active && <Check className="h-3 w-3" strokeWidth={3} />}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <form onSubmit={onSubmit} className="mt-7 space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="firstName" className="auth-label">{t('register.firstName')}</label>
                <div className="group relative">
                  <UserRound className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-ink-400 transition-colors group-focus-within:text-brand-600" aria-hidden="true" />
                  <input
                    id="firstName"
                    required
                    autoComplete="given-name"
                    placeholder={t('register.firstNamePlaceholder')}
                    value={form.firstName}
                    onChange={(e) => setForm({ ...form, firstName: e.target.value })}
                    className="auth-input"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="lastName" className="auth-label">{t('register.lastName')}</label>
                <div className="group relative">
                  <UserRound className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-ink-400 transition-colors group-focus-within:text-brand-600" aria-hidden="true" />
                  <input
                    id="lastName"
                    required
                    autoComplete="family-name"
                    placeholder={t('register.lastNamePlaceholder')}
                    value={form.lastName}
                    onChange={(e) => setForm({ ...form, lastName: e.target.value })}
                    className="auth-input"
                  />
                </div>
              </div>
            </div>

            <div>
              <label htmlFor="email" className="auth-label">{t('auth.email')}</label>
              <div className="group relative">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-ink-400 transition-colors group-focus-within:text-brand-600" aria-hidden="true" />
                <input
                  id="email"
                  required
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  placeholder={t('auth.emailPlaceholder')}
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="auth-input"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="countryCode" className="auth-label">Country</label>
                <select id="countryCode" value={form.countryCode} onChange={(e)=>setForm({...form,countryCode:e.target.value})} className="auth-input">
                  {COUNTRIES.map(c => <option key={c.code} value={c.code}>{c.flag} {c.name} ({c.code})</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="phone" className="auth-label">Phone (optional)</label>
                <div className="flex gap-2"><span className="inline-flex items-center rounded-xl border border-ink-200 bg-ink-25 px-3 text-sm text-ink-700">{countryByCodeSafe(form.countryCode)}</span><input id="phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="7xxxxxxxx" value={form.phone} onChange={(e)=>setForm({...form,phone:e.target.value})} className="auth-input" /></div>
              </div>
            </div>

            <div>
              <label htmlFor="password" className="auth-label">{t('auth.password')}</label>
              <div className="group relative">
                <LockKeyhole className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-ink-400 transition-colors group-focus-within:text-brand-600" aria-hidden="true" />
                <input
                  id="password"
                  required
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  minLength={8}
                  placeholder={t('register.passwordHint')}
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  className="auth-input auth-input-with-toggle"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute inset-y-0 right-0 flex w-12 items-center justify-center rounded-r-xl text-ink-400 transition hover:text-ink-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500/40"
                  aria-label={showPassword ? t('auth.hidePassword') : t('auth.showPassword')}
                  aria-pressed={showPassword}
                >
                  {showPassword ? <EyeOff className="h-[18px] w-[18px]" /> : <Eye className="h-[18px] w-[18px]" />}
                </button>
              </div>
              <p className="mt-2 text-xs text-ink-400">{t('register.passwordSupport')}</p>
            </div>

            <div>
              <label htmlFor="confirmPassword" className="auth-label">{t('register.confirmPassword')}</label>
              <div className="group relative">
                <LockKeyhole className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-ink-400 transition-colors group-focus-within:text-brand-600" aria-hidden="true" />
                <input
                  id="confirmPassword"
                  required
                  type={showConfirmPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  minLength={8}
                  placeholder={t('register.confirmPasswordPlaceholder')}
                  value={form.confirmPassword}
                  onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })}
                  className="auth-input auth-input-with-toggle"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword((v) => !v)}
                  className="absolute inset-y-0 right-0 flex w-12 items-center justify-center rounded-r-xl text-ink-400 transition hover:text-ink-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500/40"
                  aria-label={showConfirmPassword ? t('auth.hidePassword') : t('auth.showPassword')}
                  aria-pressed={showConfirmPassword}
                >
                  {showConfirmPassword ? <EyeOff className="h-[18px] w-[18px]" /> : <Eye className="h-[18px] w-[18px]" />}
                </button>
              </div>
            </div>

            <label className="flex items-start gap-3 rounded-2xl border border-ink-200/80 bg-ink-25/70 px-4 py-3.5 text-sm leading-relaxed text-ink-600">
              <input
                type="checkbox"
                required
                checked={termsAccepted}
                onChange={(event) => setTermsAccepted(event.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 rounded border-ink-300 text-brand-600 accent-brand-600 focus:ring-brand-500/20"
              />
              <span>
                {t('register.termsPrefix')}{' '}
                <Link href="/terms" target="_blank" rel="noreferrer" className="font-semibold text-brand-700 underline decoration-brand-700/25 underline-offset-4 hover:text-brand-800">
                  {t('register.termsLink')}
                </Link>{' '}and{' '}
                <Link href="/terms#terms-section-12" target="_blank" rel="noreferrer" className="font-semibold text-brand-700 underline decoration-brand-700/25 underline-offset-4 hover:text-brand-800">
                  Privacy Policy
                </Link>.
              </span>
            </label>

            {error && (
              <div className="flex items-start gap-3 rounded-2xl border border-danger-200/80 bg-danger-50/90 px-4 py-3 text-sm text-danger-700" role="alert" aria-live="polite">
                <span className="mt-0.5 inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-danger-500" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            <button type="submit" disabled={loading} className="auth-submit">
              {loading ? (
                <>
                  <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
                  {t('register.creating')}
                </>
              ) : (
                <>
                  {isProvider ? t('register.submitProvider') : t('register.submitClient')}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </>
              )}
            </button>
          </form>

          <GoogleAuthButton mode="register" role={role} termsAccepted={termsAccepted} next={next} onError={setError} />

          <p className="mt-6 flex items-start gap-2 text-xs leading-relaxed text-ink-400">
            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-600/80" aria-hidden="true" />
            <span>{t('auth.securityNote')}</span>
          </p>
        </div>
      </div>
    </AuthShell>
  );
}

export default function RegisterPage() {
  return (
    <Suspense fallback={null}>
      <RegisterForm />
    </Suspense>
  );
}
