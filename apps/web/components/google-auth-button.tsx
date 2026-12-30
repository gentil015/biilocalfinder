'use client';

import { useI18n } from '@/components/locale-provider';
import { GoogleLogin, GoogleOAuthProvider } from '@react-oauth/google';
import { useEffect, useRef, useState } from 'react';
import { ApiError, authApi, type GoogleOnboardingRequired } from '@/lib/api';
import { Eye, EyeOff, LockKeyhole } from 'lucide-react';
import { adminCodeRequest, type AdminCodeRequest } from '@/components/admin-code-step';
import { useAuth, homeForRole } from '@/components/auth-provider';
import { pathAfterLogin } from '@/lib/after-login';
import { CURRENT_TERMS_VERSION } from '@/lib/legal';

type Role = 'CLIENT' | 'PROVIDER';

export function GoogleAuthButton({
  mode,
  role = 'CLIENT',
  termsAccepted = false,
  next,
  onError,
  onAdminCode,
  countryCode,
}: {
  mode: 'login' | 'register';
  role?: Role;
  termsAccepted?: boolean;
  next?: string | null;
  onError?: (message: string) => void;
  /** Only the login page has the place to type the code. */
  onAdminCode?: (request: AdminCodeRequest) => void;
  countryCode?: string;
}) {
  const { locale, setLocale, translateMessage: tr } = useI18n();
  const clientId = process.env.NEXT_PUBLIC_GOOGLE_WEB_CLIENT_ID;
  const { login: adoptSession } = useAuth();
  const [loading, setLoading] = useState(false);
  const googleWrapRef = useRef<HTMLDivElement>(null);
  const [googleWidth, setGoogleWidth] = useState(360);

  useEffect(() => {
    const el = googleWrapRef.current;
    if (!el) return;
    const update = () => {
      const w = Math.floor(el.getBoundingClientRect().width);
      if (w > 0) setGoogleWidth(Math.min(w, 400));
    };
    update();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(update) : null;
    ro?.observe(el);
    window.addEventListener('resize', update);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', update);
    };
  }, []);
  const [pendingLink, setPendingLink] = useState<{ idToken: string; email: string } | null>(null);
  const [linkPassword, setLinkPassword] = useState('');
  const [showLinkPassword, setShowLinkPassword] = useState(false);
  const [pendingOnboarding, setPendingOnboarding] = useState<{ idToken: string; email?: string } | null>(null);
  const [onboardingRole, setOnboardingRole] = useState<Role>(role);
  const [onboardingTerms, setOnboardingTerms] = useState(false);

  if (!clientId) return null;

  return (
    <GoogleOAuthProvider clientId={clientId}>
      <div className="mt-6">
        <div className="relative mb-5">
          <div className="absolute inset-0 flex items-center"><span className="w-full border-t border-ink-200/80" /></div>
          <div className="relative flex justify-center">
            <span className="bg-surface px-3 text-2xs font-semibold text-ink-400">{tr('or continue with')}</span>
          </div>
        </div>
        <div ref={googleWrapRef} className={`flex min-h-[44px] w-full justify-center ${loading ? 'pointer-events-none opacity-70' : ''}`}>
          <GoogleLogin
            onSuccess={async (credentialResponse) => {
              const idToken = credentialResponse.credential;
              if (!idToken) {
                onError?.('Google sign-in did not return a credential.');
                return;
              }
              // New Google users complete role + terms on the onboarding step.
              // Do not block here; backend returns onboarding/link requirements.
              setLoading(true);
              try {
                const result = await authApi.google({
                  idToken,
                  ...(mode === 'register' ? { role } : {}),
                  ...(mode === 'register' && termsAccepted
                    ? { termsAccepted: true as const, termsVersion: CURRENT_TERMS_VERSION }
                    : {}),
                  ...(countryCode ? { countryCode } : {}),
                });
                if (result && typeof result === 'object' && 'requiresOnboarding' in result && (result as GoogleOnboardingRequired).requiresOnboarding) {
                  const pending = result as GoogleOnboardingRequired;
                  try {
                    sessionStorage.setItem('bii_google_onboarding', JSON.stringify({
                      onboardingToken: pending.onboardingToken,
                      email: pending.email,
                      firstName: pending.firstName,
                      lastName: pending.lastName,
                      next: next ?? null,
                      role: mode === 'register' ? role : undefined,
                      createdAt: Date.now(),
                    }));
                  } catch {
                    // sessionStorage may be unavailable; URL-less fallback below still uses in-memory navigation state via query.
                  }
                  const qs = new URLSearchParams();
                  qs.set('token', pending.onboardingToken);
                  if (next) qs.set('next', next);
                  if (mode === 'register') qs.set('role', role);
                  window.location.assign(`/auth/complete-google?${qs.toString()}`);
                  return;
                }
                // A new account starts in English; keep the language this person is reading.
                if (mode === 'register') await setLocale(locale);
                const me = await adoptSession(result as any).catch(() => null);
                if (!me) {
                  onError?.('Google sign-in succeeded, but the session could not be established.');
                  return;
                }
                window.location.assign(await pathAfterLogin(me, next ?? null));
              } catch (err) {
                const codeRequest = adminCodeRequest(err);
                if (codeRequest && onAdminCode) return onAdminCode(codeRequest);
                if (err instanceof ApiError && err.code === 'GOOGLE_LINK_REQUIRED') {
                  const email = typeof (err.data as any)?.email === 'string' ? (err.data as any).email : 'this account';
                  setPendingLink({ idToken, email });
                  onError?.('An account with this email already exists. Enter your password to link Google.');
                  return;
                }
                // Compatibility fallback for older deployed API that doesn't return onboarding token.
                if (err instanceof ApiError && (err.status === 400 || err.status === 409)) {
                  const msg = (err.message || '').toLowerCase();
                  if (msg.includes('select an account type') || msg.includes('terms and conditions')) {
                    setPendingOnboarding({ idToken });
                    setOnboardingRole(role);
                    onError?.('Choose your account type and accept the Terms to finish creating your account.');
                    return;
                  }
                }
                onError?.(err instanceof ApiError ? err.message : 'Google sign-in failed. Please try again.');
              } finally {
                setLoading(false);
              }
            }}
            onError={() => onError?.('Google sign-in was cancelled or failed.')}
            useOneTap={mode === 'login'}
            theme="outline"
            shape="pill"
            size="large"
            width={googleWidth}
            text={mode === 'register' ? 'signup_with' : 'continue_with'}
            logo_alignment="left"
          />
        </div>
        {pendingOnboarding ? (
          <div className="mt-4 rounded-2xl border border-brand-200 bg-brand-50/40 p-4">
            <p className="text-sm font-semibold text-ink-900">{tr('Finish creating your account')}</p>
            <p className="mt-1 text-xs leading-relaxed text-ink-600">
              {tr('Your Google account was verified. Choose your role and accept the Terms to continue. No account is created until you confirm.')}
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {(['CLIENT','PROVIDER'] as const).map((v) => (
                <button key={v} type="button" onClick={() => setOnboardingRole(v)} className={`rounded-xl border px-3 py-2 text-sm font-semibold ${onboardingRole===v ? 'border-brand-600 bg-brand-50 text-brand-800' : 'border-ink-200 bg-white text-ink-700'}`}>
                  {v === 'CLIENT' ? tr('I need a service') : tr('I offer services')}
                </button>
              ))}
            </div>
            <label className="mt-3 flex cursor-pointer items-start gap-2 text-xs leading-relaxed text-ink-600">
              <input type="checkbox" checked={onboardingTerms} onChange={(e) => setOnboardingTerms(e.target.checked)} className="mt-0.5 h-4 w-4 rounded border-ink-300 text-brand-600 accent-brand-600" />
              <span>{tr('I agree to the')}{' '}<a href="/terms" target="_blank" className="font-semibold text-brand-700 underline">{tr('Terms and Conditions')}</a>{' '}{tr('and')}{' '}<a href="/privacy" target="_blank" className="font-semibold text-brand-700 underline">{tr('Privacy Policy')}</a>.</span>
            </label>
            <div className="mt-3 flex gap-2">
              <button type="button" className="btn-primary btn-sm" disabled={loading || !onboardingTerms} onClick={async () => {
                setLoading(true);
                onError?.('' as any);
                try {
                  const result = await authApi.google({
                    idToken: pendingOnboarding.idToken,
                    role: onboardingRole,
                    termsAccepted: true as const,
                    termsVersion: CURRENT_TERMS_VERSION,
                  });
                  if (result && typeof result === 'object' && 'requiresOnboarding' in result && (result as any).requiresOnboarding) {
                    // New backend path (should not normally happen here) - redirect to completion page.
                    const pending = result as GoogleOnboardingRequired;
                    try { sessionStorage.setItem('bii_google_onboarding', JSON.stringify({ ...pending, next: next ?? null, role: onboardingRole, createdAt: Date.now() })); } catch {}
                    window.location.assign(`/auth/complete-google?token=${encodeURIComponent(pending.onboardingToken)}${next ? `&next=${encodeURIComponent(next)}` : ''}&role=${onboardingRole}`);
                    return;
                  }
                  // A new account starts in English; keep the language this person is reading.
                  if (mode === 'register') await setLocale(locale);
                  const me = await adoptSession(result as any).catch(() => null);
                  if (!me) { onError?.('Account created, but the session could not be established. Please log in.'); return; }
                  setPendingOnboarding(null);
                  window.location.assign(next ?? (onboardingRole === 'PROVIDER' ? '/provider/onboarding' : homeForRole(me.role)));
                } catch (err) {
                  onError?.(err instanceof ApiError ? err.message : 'Could not complete Google registration.');
                } finally { setLoading(false); }
              }}>{loading ? tr('Creating account...') : tr('Create account')}</button>
              <button type="button" className="btn-secondary btn-sm" disabled={loading} onClick={() => { setPendingOnboarding(null); setOnboardingTerms(false); }}>{tr('Cancel')}</button>
            </div>
          </div>
        ) : null}
        {pendingLink ? (
          <div className="mt-4 rounded-2xl border border-ink-200 bg-ink-25/70 p-4">
            <p className="text-sm font-semibold text-ink-900">{tr('Link Google to your existing account')}</p>
            <p className="mt-1 text-xs leading-relaxed text-ink-600">
              {tr('An account for')}{' '}<span className="font-medium">{pendingLink.email}</span>{' '}{tr('already exists. Enter your BII LocalFinder password to confirm you own this account and link Google sign-in. We never link accounts without your confirmation.')}
            </p>
            <div className="group relative mt-3">
              <LockKeyhole className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-ink-400" aria-hidden="true" />
              <input
                type={showLinkPassword ? 'text' : 'password'}
                autoComplete="current-password"
                value={linkPassword}
                onChange={(e) => setLinkPassword(e.target.value)}
                placeholder={tr('Your account password')}
                className="auth-input auth-input-with-toggle"
                aria-label={tr('Account password')}
              />
              <button
                type="button"
                onClick={() => setShowLinkPassword((v) => !v)}
                className="absolute inset-y-0 right-0 flex w-12 items-center justify-center rounded-r-xl text-ink-400 transition hover:text-ink-700"
                aria-label={showLinkPassword ? tr('Hide password') : tr('Show password')}
              >
                {showLinkPassword ? <EyeOff className="h-[18px] w-[18px]" /> : <Eye className="h-[18px] w-[18px]" />}
              </button>
            </div>
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                className="btn-primary btn-sm"
                disabled={loading || !linkPassword}
                onClick={async () => {
                  setLoading(true);
                  try {
                    const tokens = await authApi.googleLink({ idToken: pendingLink.idToken, password: linkPassword });
                    const me = await adoptSession(tokens).catch(() => null);
                    if (!me) {
                      onError?.('Google account linked, but the session could not be established.');
                      return;
                    }
                    setPendingLink(null);
                    setLinkPassword('');
                    window.location.assign(await pathAfterLogin(me, next ?? null));
                  } catch (err) {
                    const codeRequest = adminCodeRequest(err);
                    if (codeRequest && onAdminCode) return onAdminCode(codeRequest);
                    onError?.(err instanceof ApiError ? err.message : 'Could not link Google account.');
                  } finally {
                    setLoading(false);
                  }
                }}
              >
                {loading ? tr('Linking...') : tr('Confirm and link')}
              </button>
              <button
                type="button"
                className="btn-secondary btn-sm"
                disabled={loading}
                onClick={() => { setPendingLink(null); setLinkPassword(''); }}
              >
                {tr('Cancel')}
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </GoogleOAuthProvider>
  );
}
