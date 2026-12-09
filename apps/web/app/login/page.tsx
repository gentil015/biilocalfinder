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
      <div className="relative overflow-hidden rounded-[28px] border border-ink-200/70 bg-surface/96 p-6 shadow-[0_28px_90px_-44px_rgba(11,23,18,0.45)] ring-1 ring-black/[0.03] backdrop-blur-sm sm:p-8">
        <div className="pointer-events-none absolute -right-20 -top-20 h-48 w-48 rounded-full bg-brand-500/[0.08] blur-3xl" aria-hidden="true" />
        <div className="pointer-events-none absolute -bottom-16 -left-12 h-44 w-44 rounded-full bg-[#c9963f]/[0.07] blur-3xl" aria-hidden="true" />
        <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-brand-500/25 to-transparent" aria-hidden="true" />

        <div className="relative">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.16em] text-brand-700">
                <span className="h-1.5 w-1.5 rounded-full bg-brand-500 shadow-[0_0_0_4px_rgba(34,197,94,0.10)]" aria-hidden="true" />
                {t('login.eyebrow')}
              </p>
              <h2 className="mt-3 font-display text-[1.9rem] font-extrabold leading-[1.12] tracking-[-0.02em] text-ink-950 sm:text-[2.1rem]">
                {t('login.title')}
              </h2>
              <p className="mt-2.5 max-w-[30rem] text-[15px] leading-7 text-ink-500">{t('login.description')}</p>
            </div>
            <div className="hidden h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-brand-200/70 bg-brand-50/80 text-brand-700 shadow-sm sm:flex">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </div>
          </div>

          <form onSubmit={onSubmit} className="mt-7 space-y-5">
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

            <div className="flex items-center justify-between gap-4 pt-0.5">
              <label className="group inline-flex cursor-pointer items-center gap-2.5 text-[13px] text-ink-600">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="h-4 w-4 rounded-[5px] border-ink-300 text-brand-600 accent-brand-600 ring-offset-surface focus:ring-2 focus:ring-brand-500/20"
                />
                <span className="transition-colors group-hover:text-ink-800">{t('auth.rememberMe')}</span>
              </label>
              <span className="hidden items-center gap-1.5 text-[12px] text-ink-400 sm:inline-flex">
                <LockKeyhole className="h-3.5 w-3.5" aria-hidden="true" />
                {t('auth.secureSignIn')}
              </span>
            </div>

            {error && (
              <div className="flex items-start gap-3 rounded-2xl border border-danger-200/80 bg-danger-50/90 px-4 py-3 text-sm text-danger-700" role="alert" aria-live="polite">
                <span className="mt-0.5 inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-danger-500" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            <button type="submit" disabled={loading} className="auth-submit group">
              {loading ? (
                <>
                  <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
                  {t('login.submitting')}
                </>
              ) : (
                <>
                  <span>{t('login.submit')}</span>
                  <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden="true" />
                </>
              )}
            </button>
          </form>

          <div className="mt-1">
            <GoogleAuthButton mode="login" next={next} onError={setError} />
          </div>

          <div className="mt-6 flex items-start gap-2.5 rounded-2xl border border-ink-100 bg-ink-25/70 px-3.5 py-3 text-[12px] leading-relaxed text-ink-500">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand-600/80" aria-hidden="true" />
            <span>{t('auth.securityNote')}</span>
          </div>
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
