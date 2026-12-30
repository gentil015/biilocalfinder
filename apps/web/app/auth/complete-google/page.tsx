'use client';

import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from '@/components/link';
import { ApiError, authApi } from '@/lib/api';
import { AuthShell } from '@/components/auth-shell';
import { FormError, RoleChoice, SubmitButton } from '@/components/auth-fields';
import { COUNTRIES } from '@/lib/countries';
import { useI18n } from '@/components/locale-provider';
import { useAuth, homeForRole } from '@/components/auth-provider';
import { CURRENT_TERMS_VERSION } from '@/lib/legal';
import { safeNextPath } from '@/lib/safe-next';

const STORAGE_KEY = 'bii_google_onboarding';

type StoredOnboarding = {
  onboardingToken: string;
  email?: string;
  firstName?: string;
  lastName?: string;
  next?: string | null;
  role?: 'CLIENT' | 'PROVIDER';
  countryCode?: string;
  createdAt?: number;
};

function readStored(): StoredOnboarding | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as StoredOnboarding;
  } catch {
    return null;
  }
}

function CompleteGoogleForm() {
  const { t, locale, setLocale, translateMessage: tr } = useI18n();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { login: adoptSession, user, loading: sessionLoading } = useAuth();
  const [role, setRole] = useState<'CLIENT' | 'PROVIDER'>('CLIENT');
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [state, setState] = useState<StoredOnboarding | null>(null);
  const [countryCode, setCountryCode] = useState('RW');

  useEffect(() => {
    if (sessionLoading) return;
    if (user) {
      router.replace(homeForRole(user.role));
      return;
    }
    const tokenFromUrl = searchParams.get('token');
    const nextFromUrl = searchParams.get('next');
    const roleFromUrl = searchParams.get('role');
    const stored = readStored();
    const onboardingToken = tokenFromUrl || stored?.onboardingToken || '';
    const requestedRole = roleFromUrl === 'PROVIDER' || roleFromUrl === 'CLIENT' ? roleFromUrl : (stored as any)?.role;
    if (requestedRole === 'PROVIDER' || requestedRole === 'CLIENT') setRole(requestedRole);
    if (!onboardingToken) {
      setState(null);
      return;
    }
    const merged: StoredOnboarding = {
      onboardingToken,
      email: stored?.email,
      firstName: stored?.firstName,
      lastName: stored?.lastName,
      next: nextFromUrl ?? stored?.next ?? null,
      role: requestedRole,
      countryCode: stored?.countryCode || 'RW',
      createdAt: stored?.createdAt ?? Date.now(),
    };
    setCountryCode(merged.countryCode || 'RW');
    setState(merged);
    try { sessionStorage.setItem(STORAGE_KEY, JSON.stringify(merged)); } catch {}
    // Remove token from URL to reduce leakage via history/referrers.
    if (tokenFromUrl) {
      const params = new URLSearchParams();
      if (nextFromUrl ?? merged.next) params.set('next', (nextFromUrl ?? merged.next)!);
      if (requestedRole) params.set('role', requestedRole);
      const clean = params.toString() ? `/auth/complete-google?${params.toString()}` : '/auth/complete-google';
      router.replace(clean);
    }
  }, [searchParams, router, user, sessionLoading]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!state?.onboardingToken) {
      setError('Your Google sign-in session expired. Please continue with Google again.');
      return;
    }
    if (!termsAccepted) {
      setError('Please accept the Terms and Conditions to continue.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const tokens = await authApi.googleComplete({
        onboardingToken: state.onboardingToken,
        role,
        termsAccepted: true,
        termsVersion: CURRENT_TERMS_VERSION,
        countryCode,
      });
      // A new account starts in English; keep the language this person is reading.
      await setLocale(locale);
      const me = await adoptSession(tokens).catch(() => null);
      if (!me) {
        setError('Account created, but the session could not be established. Please log in.');
        return;
      }
      try { sessionStorage.removeItem(STORAGE_KEY); } catch {}
      const destination = safeNextPath(state.next)
        ?? (role === 'PROVIDER' ? '/provider/onboarding' : homeForRole(me.role));
      window.location.assign(destination);
    } catch (err) {
      if (err instanceof ApiError && err.code === 'GOOGLE_LINK_REQUIRED') {
        setError('An account with this email already exists. Go back to log in and use Google, then confirm your password to link the account.');
        return;
      }
      const message = err instanceof ApiError ? err.message : 'Could not complete Google registration.';
      setError(message);
      if (err instanceof ApiError && (err.status === 401 || /expired/i.test(message))) {
        try { sessionStorage.removeItem(STORAGE_KEY); } catch {}
        setState(null);
      }
    } finally {
      setLoading(false);
    }
  }

  const isProvider = role === 'PROVIDER';

  return (
    <AuthShell
      title={tr('Finish setting up your account')}
      audience={isProvider ? 'provider' : 'client'}
      subtitle={state?.email ? <>{tr('Continue as')} <strong className="font-semibold text-ink-950">{state.email}</strong></> : undefined}
      footer={
        <>
          {t('register.footer')}{' '}
          <Link href="/login" className="text-link">{t('register.footerAction')}</Link>
        </>
      }
    >
      {!state?.onboardingToken ? (
        <div className="alert alert-warning flex-col" role="alert">
          <div>
            <p className="font-semibold">{tr('Your Google sign-in has expired.')}</p>
            <p className="mt-1">{tr('Continue with Google again to finish creating your account.')}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/login" className="btn-primary btn-sm">{tr('Log in')}</Link>
            <Link href="/register" className="btn-secondary btn-sm">{tr('Sign up')}</Link>
          </div>
        </div>
      ) : (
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
          <div>
            <label className="auth-label" htmlFor="google-country">{tr('Country')}</label>
            <select id="google-country" className="auth-input" value={countryCode} onChange={(e) => setCountryCode(e.target.value)}>
              {['RW', 'KE', 'UG', 'TZ', 'BI', 'CD', 'NG', 'GH', 'ZA', 'US', 'GB', 'CA', 'FR', 'DE', 'IN'].map((code) => (
                <option key={code} value={code}>
                  {COUNTRIES.find((country) => country.code === code)?.name ?? code}
                </option>
              ))}
            </select>
          </div>
          <label className="check-row !text-sm">
            <input type="checkbox" checked={termsAccepted} onChange={(e) => setTermsAccepted(e.target.checked)} />
            <span>
              {t('register.termsPrefix')}{' '}
              <Link href="/terms" target="_blank" rel="noreferrer" className="font-semibold text-brand-700 underline underline-offset-4">
                {t('register.termsLink')}
              </Link>{' '}
              {tr('and the')}{' '}
              <Link href="/privacy" target="_blank" rel="noreferrer" className="font-semibold text-brand-700 underline underline-offset-4">
                {tr('Privacy Policy')}
              </Link>
              .
            </span>
          </label>
          <FormError>{error && tr(error)}</FormError>
          <SubmitButton busy={loading} busyLabel={t('register.creating')} disabled={!termsAccepted}>
            {isProvider ? t('register.submitProvider') : t('register.submitClient')}
          </SubmitButton>
        </form>
      )}
    </AuthShell>
  );
}

export default function CompleteGooglePage() {
  return (
    <Suspense fallback={null}>
      <CompleteGoogleForm />
    </Suspense>
  );
}
