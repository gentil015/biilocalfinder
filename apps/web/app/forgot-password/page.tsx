'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, CheckCircle2, LoaderCircle, Mail, ShieldCheck } from 'lucide-react';
import { authApi, ApiError } from '@/lib/api';
import { AuthShell, AUTH_POINTS_CLIENT } from '@/components/auth-shell';
import { useI18n } from '@/components/locale-provider';

const RESET_EMAIL_KEY = 'bii.reset.email';

export default function ForgotPasswordPage() {
  const { t } = useI18n();
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await authApi.requestPasswordReset(email);
      // Carried to the next step without putting an address in the URL.
      try { sessionStorage.setItem(RESET_EMAIL_KEY, email.trim()); } catch {}
      setSent(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('forgot.failed'));
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell
      mode="forgot"
      eyebrow={t('forgot.eyebrow')}
      heading={t('forgot.heroTitle')}
      description={t('forgot.heroDescription')}
      footer={
        <>
          {t('forgot.footer')}{' '}
          <Link href="/login" className="text-link">
            {t('forgot.footerAction')}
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
            {t('forgot.eyebrow')}
          </div>

          <h2 className="font-display text-[2rem] font-extrabold leading-tight tracking-tight text-ink-950 sm:text-[2.15rem]">
            {t('forgot.title')}
          </h2>
          <p className="mt-2.5 max-w-sm text-[15px] leading-7 text-ink-500">{t('forgot.description')}</p>

          {sent ? (
            <div className="mt-8 space-y-4">
              <div className="flex items-start gap-3 rounded-2xl border border-success-200/80 bg-success-50/90 px-4 py-3.5 text-sm text-success-800" role="status">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{t('forgot.sentCode')}</span>
              </div>
              <Link href="/reset-password" className="auth-submit">
                {t('forgot.enterCode')}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <p className="text-sm leading-relaxed text-ink-500">
                {t('forgot.nothing')}{' '}
                <button type="button" className="text-link" onClick={() => setSent(false)} disabled={loading}>
                  {t('forgot.tryDifferent')}
                </button>
                .
              </p>
            </div>
          ) : (
            <form onSubmit={onSubmit} className="mt-8 space-y-5">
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
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="auth-input"
                  />
                </div>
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
                    {t('forgot.sending')}
                  </>
                ) : (
                  <>
                    {t('forgot.submit')}
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </>
                )}
              </button>
            </form>
          )}

          <p className="mt-6 flex items-start gap-2 text-xs leading-relaxed text-ink-400">
            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-600/80" aria-hidden="true" />
            <span>{t('auth.securityNote')}</span>
          </p>
        </div>
      </div>
    </AuthShell>
  );
}
