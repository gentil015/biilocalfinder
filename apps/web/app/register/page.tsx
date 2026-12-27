'use client';

import { keepFriendCode } from '@/lib/friend-code';
import { Suspense, useEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { authApi, ApiError, growthApi } from '@/lib/api';
import { AuthShell } from '@/components/auth-shell';
import { FormError, PasswordField, RoleChoice, SubmitButton } from '@/components/auth-fields';
import { useAuth, homeForRole } from '@/components/auth-provider';
import { GoogleAuthButton } from '@/components/google-auth-button';
import { useI18n } from '@/components/locale-provider';
import { CURRENT_TERMS_VERSION } from '@/lib/legal';
import { COUNTRIES, DEFAULT_COUNTRY } from '@/lib/countries';
import { safeNextPath } from '@/lib/safe-next';

function countryByCodeSafe(code:string){return (COUNTRIES.find(c=>c.code===code)?.dialCode)||'+250';}
function toE164(dial:string, phone:string){
  const p = phone.trim();
  if (!p) return undefined;
  // Keep a leading "+" and strip every non-digit (spaces, dashes, brackets),
  // otherwise "+250 788 123 456" reached the server with its spaces intact.
  if (p.startsWith('+')) return `+${p.replace(/\D/g, '')}`;
  const digits = p.replace(/\D/g, '').replace(/^0+/, '');
  return `${dial}${digits}`;
}

function RegisterForm() {
  const { t, translateMessage: tr } = useI18n();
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
  });
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [showPhone, setShowPhone] = useState(false);
  const justRegistered = useRef(false);

  useEffect(() => keepFriendCode(new URLSearchParams(window.location.search).get('ref')), []);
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

    if (!termsAccepted) {
      setError(t('register.acceptTermsError'));
      return;
    }

    setLoading(true);
    try {
      const ref = new URLSearchParams(window.location.search).get('ref');
      const dial = countryByCodeSafe(form.countryCode || DEFAULT_COUNTRY);
      const phone = toE164(dial, form.phone);
      if (phone && !/^\+[1-9]\d{7,14}$/.test(phone)) { setError('Enter a valid phone number for the selected country.'); return; }
      const email = form.email.trim().toLowerCase() || undefined;
      if (!email && !phone) { setError(t('register.contactRequired')); return; }
      const tokens = await authApi.register({
        firstName: form.firstName,
        lastName: form.lastName,
        email,
        phone,
        countryCode: form.countryCode || DEFAULT_COUNTRY,
        password: form.password,
        role,
        termsAccepted: true,
        termsVersion: CURRENT_TERMS_VERSION,
      });
      justRegistered.current = true;
      const me = await adoptSession(tokens);
      void growthApi.track({
        name: role === 'PROVIDER' ? 'provider_registered' : 'customer_registered',
        countryCode: form.countryCode || DEFAULT_COUNTRY,
        refCode: ref || undefined,
      });
      const next = safeNextPath(new URLSearchParams(window.location.search).get('next'));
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
      title={t('register.title')}
      audience={isProvider ? 'provider' : 'client'}
      footer={
        <>
          {t('register.footer')}{' '}
          <Link href={next ? `/login?next=${encodeURIComponent(next)}` : '/login'} className="text-link">
            {t('register.footerAction')}
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} className="space-y-5">
        <RoleChoice
          value={role}
          onChange={setRole}
          legend={t('register.roleQuestion')}
          labels={{
            CLIENT: { label: t('register.roleClient'), hint: t('register.roleClientHint') },
            PROVIDER: { label: t('register.roleProvider'), hint: t('register.roleProviderHint') },
          }}
        />

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="firstName" className="auth-label">{t('register.firstName')}</label>
            <input
              id="firstName"
              required
              autoComplete="given-name"
              value={form.firstName}
              onChange={(e) => setForm({ ...form, firstName: e.target.value })}
              className="auth-input"
            />
          </div>
          <div>
            <label htmlFor="lastName" className="auth-label">{t('register.lastName')}</label>
            <input
              id="lastName"
              required
              autoComplete="family-name"
              value={form.lastName}
              onChange={(e) => setForm({ ...form, lastName: e.target.value })}
              className="auth-input"
            />
          </div>
        </div>

        <div>
          <label htmlFor="email" className="auth-label">
            {t('auth.email')} <span className="font-normal text-ink-600">{tr('(optional if you add a phone)')}</span>
          </label>
          <input
            id="email"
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
          {!showPhone && (
            <button type="button" onClick={() => setShowPhone(true)} className="text-link text-sm">
              {tr('Add a phone number')}
            </button>
          )}
        </div>

        {showPhone && (
          <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-3">
            <div>
              <label htmlFor="countryCode" className="auth-label">{tr('Country')}</label>
              <select
                id="countryCode"
                value={form.countryCode}
                onChange={(e) => setForm({ ...form, countryCode: e.target.value })}
                className="auth-input"
              >
                {COUNTRIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.name} ({c.dialCode})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="phone" className="auth-label">{tr('Phone number')}</label>
              <input
                id="phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel-national"
                placeholder="788 123 456"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="auth-input"
              />
            </div>
          </div>
        )}

        <PasswordField
          id="password"
          required
          label={t('auth.password')}
          autoComplete="new-password"
          minLength={8}
          hint={t('register.passwordSupport')}
          value={form.password}
          onChange={(e) => setForm({ ...form, password: e.target.value })}
        />

        <label className="check-row !text-sm">
          <input type="checkbox" required checked={termsAccepted} onChange={(event) => setTermsAccepted(event.target.checked)} />
          <span>
            {t('register.termsPrefix')}{' '}
            <Link href="/terms" target="_blank" rel="noreferrer" className="font-semibold text-brand-700 underline underline-offset-4">
              {t('register.termsLink')}
            </Link>{' '}
            {tr('and the')}{' '}
            <Link href="/terms#terms-section-12" target="_blank" rel="noreferrer" className="font-semibold text-brand-700 underline underline-offset-4">
              {tr('Privacy Policy')}
            </Link>
            .
          </span>
        </label>

        <FormError>{error && tr(error)}</FormError>
        <SubmitButton busy={loading} busyLabel={t('register.creating')}>
          {isProvider ? t('register.submitProvider') : t('register.submitClient')}
        </SubmitButton>
      </form>
      <GoogleAuthButton mode="register" role={role} termsAccepted={termsAccepted} next={next} onError={setError} />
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
