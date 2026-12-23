'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { authApi, ApiError } from '@/lib/api';
import { AuthShell, AUTH_POINTS_CLIENT } from '@/components/auth-shell';
import { useI18n } from '@/components/locale-provider';

// Mirrors RegisterDto's rule (min 8). The API enforces it too; this is only
// so the user finds out before a round trip.
const MIN_PASSWORD_LENGTH = 8;
const RESET_EMAIL_KEY = 'bii.reset.email'; // set by /forgot-password

function ResetPasswordForm() {
  const { t } = useI18n();
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get('token') ?? '';
  const [email, setEmail] = useState('');
  const [code, setCode] = useState(token);
  const [form, setForm] = useState({ password: '', confirm: '' });
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    try {
      setEmail(sessionStorage.getItem(RESET_EMAIL_KEY) ?? '');
    } catch {
      // Storage can be unavailable; the field is simply left for the user.
    }
  }, []);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!code.trim()) {
      setError(t('reset.noCode'));
      return;
    }
    if (form.password !== form.confirm) {
      setError(t('reset.mismatch'));
      return;
    }
    if (form.password.length < MIN_PASSWORD_LENGTH) {
      setError(t('reset.minChars', { min: MIN_PASSWORD_LENGTH }));
      return;
    }

    setLoading(true);
    try {
      await authApi.resetPassword(email.trim(), code.trim(), form.password);
      try { sessionStorage.removeItem(RESET_EMAIL_KEY); } catch {}
      router.replace('/login?reset=1');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('reset.failed'));
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell
      mode="reset"
      eyebrow={t('reset.eyebrow')}
      heading={t('reset.heroTitle')}
      description={t('reset.heroDescription')}
      footer={
        <>
          {t('reset.footer')}{' '}
          <Link href="/login" className="text-link">
            {t('reset.footerAction')}
          </Link>
        </>
      }
      asideFooter={t('login.asideCities')}
      points={AUTH_POINTS_CLIENT}
    >
      <div className="relative overflow-hidden rounded-[28px] border border-ink-200/80 bg-surface/95 p-6 shadow-[0_24px_80px_-40px_rgba(11,23,18,0.45)] ring-1 ring-black/[0.02] backdrop-blur-sm sm:p-8">
        <div className="pointer-events-none absolute -right-16 -top-16 h-44 w-44 rounded-full bg-brand-500/10 blur-3xl" aria-hidden="true" />
        <div className="pointer-events-none absolute -bottom-16 -left-10 h-44 w-44 rounded-full bg-[#c9963f]/10 blur-3xl" aria-hidden="true" />
        <div className="relative">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-brand-200/80 bg-brand-50/80 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.14em] text-brand-700">
            <span className="h-1.5 w-1.5 rounded-full bg-brand-500" aria-hidden="true" />
            {t('reset.eyebrow')}
          </div>
          <h2 className="font-display text-[2rem] font-extrabold leading-tight tracking-tight text-ink-950 sm:text-[2.15rem]">
            {t('reset.title')}
          </h2>
          <p className="mt-2.5 max-w-sm text-[15px] leading-7 text-ink-500">{t('reset.descriptionCode')}</p>

          <form onSubmit={onSubmit} className="mt-8 space-y-5">
            <div>
              <label htmlFor="email" className="auth-label">
                {t('auth.email')}
              </label>
              <input
                id="email"
                required
                type="email"
                inputMode="email"
                autoComplete="email"
                autoCapitalize="none"
                spellCheck={false}
                placeholder={t('auth.emailPlaceholder')}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="auth-input !pl-4"
              />
            </div>

            <div>
              <label htmlFor="code" className="auth-label">
                {t('reset.code')}
              </label>
              <input
                id="code"
                required
                type="text"
                inputMode="numeric"
                pattern="[0-9]{6}"
                maxLength={6}
                placeholder="123456"
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                className="auth-input !pl-4"
              />
            </div>

            <div>
              <label htmlFor="password" className="auth-label">
                {t('reset.newPassword')}
              </label>
              <input
                id="password"
                required
                type="password"
                autoComplete="new-password"
                placeholder={t('auth.passwordPlaceholder')}
                minLength={MIN_PASSWORD_LENGTH}
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                className="auth-input !pl-4"
              />
              <p className="mt-2 text-xs text-ink-400">{t('reset.minChars', { min: MIN_PASSWORD_LENGTH })}</p>
            </div>

            <div>
              <label htmlFor="confirm" className="auth-label">
                {t('reset.confirmPassword')}
              </label>
              <input
                id="confirm"
                required
                type="password"
                autoComplete="new-password"
                placeholder={t('register.confirmPasswordPlaceholder')}
                minLength={MIN_PASSWORD_LENGTH}
                value={form.confirm}
                onChange={(e) => setForm({ ...form, confirm: e.target.value })}
                className="auth-input !pl-4"
              />
            </div>

            {error && (
              <div className="flex items-start gap-3 rounded-2xl border border-danger-200/80 bg-danger-50/90 px-4 py-3 text-sm text-danger-700" role="alert" aria-live="polite">
                <span className="mt-0.5 inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-danger-500" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            <button type="submit" disabled={loading} className="auth-submit">
              {loading ? t('reset.updating') : t('reset.submit')}
            </button>
            <Link href="/forgot-password" className="block text-center text-sm font-semibold text-brand-700 underline decoration-brand-700/25 underline-offset-4 transition hover:text-brand-800">
              {t('reset.requestNewCode')}
            </Link>
          </form>
        </div>
      </div>
    </AuthShell>
  );
}

// useSearchParams needs a Suspense boundary during static prerendering.
export default function ResetPasswordPage() {
  return (
    <Suspense fallback={null}>
      <ResetPasswordForm />
    </Suspense>
  );
}