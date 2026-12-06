'use client';

import { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  LoaderCircle,
  LockKeyhole,
  Mail,
  ShieldCheck,
} from 'lucide-react';
import { authApi, ApiError } from '@/lib/api';
import { AuthShell, AUTH_POINTS_CLIENT } from '@/components/auth-shell';
import { useAuth, homeForRole } from '@/components/auth-provider';
import { GoogleAuthButton } from '@/components/google-auth-button';
import { useI18n } from '@/components/locale-provider';

function LoginForm() {
  const { t } = useI18n();
  const router = useRouter();
  const searchParams = useSearchParams();
  const justReset = searchParams.get('reset') === '1';
  const requestedNext = searchParams.get('next');
  const next =
    requestedNext && requestedNext.startsWith('/') && !requestedNext.startsWith('//')
      ? requestedNext
      : null;
  const { login: adoptSession } = useAuth();
  const [form, setForm] = useState({ email: '', password: '' });
  const [rememberMe, setRememberMe] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const tokens = await authApi.login(form);
      const me = await adoptSession(tokens).catch(() => null);
      if (!me) {
        setError(t('login.failed'));
        return;
      }
      router.push(next ?? homeForRole(me.role));
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('login.failed'));
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell
      mode="login"
      eyebrow={t('login.eyebrow')}
      heading={t('login.heroTitle')}
      description={t('login.heroDescription')}
      footer={
        <>
          {t('login.footer')}{' '}
          <Link href={next ? `/register?next=${encodeURIComponent(next)}` : '/register'} className="text-link">
            {t('login.footerAction')}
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
            {t('login.eyebrow')}
          </div>

          <h2 className="font-display text-[2rem] font-extrabold leading-tight tracking-tight text-ink-950 sm:text-[2.15rem]">
            {t('login.title')}
          </h2>
          <p className="mt-2.5 max-w-sm text-[15px] leading-7 text-ink-500">{t('login.description')}</p>

          <form onSubmit={onSubmit} className="mt-8 space-y-5">
            {justReset && (
              <div
                className="flex items-start gap-3 rounded-2xl border border-success-200/80 bg-success-50/90 px-4 py-3 text-sm text-success-800"
                role="status"
              >
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{t('login.passwordUpdated')}</span>
              </div>
            )}

            <div className="space-y-4">
              <div>
                <label htmlFor="email" className="auth-label">
                  {t('auth.email')}
                </label>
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

              <div>
                <div className="mb-2 flex items-center justify-between gap-3">
                  <label htmlFor="password" className="auth-label mb-0">
                    {t('auth.password')}
                  </label>
                  <Link href="/forgot-password" className="text-[13px] font-semibold text-brand-700 transition hover:text-brand-800 hover:underline underline-offset-4">
                    {t('auth.forgotPassword')}
                  </Link>
                </div>
                <div className="group relative">
                  <LockKeyhole className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-ink-400 transition-colors group-focus-within:text-brand-600" aria-hidden="true" />
                  <input
                    id="password"
                    required
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    placeholder={t('auth.passwordPlaceholder')}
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
              </div>
            </div>

            <div className="flex items-center justify-between gap-4">
              <label className="inline-flex cursor-pointer items-center gap-2.5 text-sm text-ink-600">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="h-4 w-4 rounded border-ink-300 text-brand-600 accent-brand-600 focus:ring-brand-500/20"
                />
                <span>{t('auth.rememberMe')}</span>
              </label>
              <span className="hidden text-xs text-ink-400 sm:inline">{t('auth.secureSignIn')}</span>
            </div>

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
                  {t('login.submitting')}
                </>
              ) : (
                <>
                  {t('login.submit')}
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                </>
              )}
            </button>
          </form>

          <GoogleAuthButton mode="login" next={next} onError={setError} />

          <p className="mt-6 flex items-start gap-2 text-xs leading-relaxed text-ink-400">
            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-600/80" aria-hidden="true" />
            <span>{t('auth.securityNote')}</span>
          </p>
        </div>
      </div>
    </AuthShell>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginForm />
    </Suspense>
  );
}
