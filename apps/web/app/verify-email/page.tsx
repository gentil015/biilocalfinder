'use client';

import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { CheckCircle2, Mail } from 'lucide-react';
import { ApiError, contactVerificationApi } from '@/lib/api';
import {
  AUTH_POINTS_CLIENT,
  AUTH_POINTS_PROVIDER,
  AuthShell,
} from '@/components/auth-shell';
import { homeForRole, useAuth } from '@/components/auth-provider';
import { useI18n } from '@/components/locale-provider';

function safeNext(value: string | null): string | null {
  return value && value.startsWith('/') && !value.startsWith('//') ? value : null;
}

function VerifyEmailForm() {
  const { t } = useI18n();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, loading, refresh } = useAuth();
  const next = safeNext(searchParams.get('next')) ?? (user ? homeForRole(user.role) : '/');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [sending, setSending] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const requested = useRef(false);

  const sendCode = useCallback(async () => {
    setSending(true);
    setError(null);
    try {
      await contactVerificationApi.request('EMAIL');
      setSent(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('verifyEmail.sendFailed'));
    } finally {
      setSending(false);
    }
  }, [t]);

  useEffect(() => {
    if (loading || !user || user.emailVerified || done || requested.current) return;
    requested.current = true;
    void sendCode();
  }, [done, loading, sendCode, user]);

  useEffect(() => {
    if (!loading && !user) {
      router.replace('/login');
      return;
    }
    if (!loading && user?.emailVerified && !done) {
      router.replace(next);
    }
  }, [done, loading, next, router, user]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (verifying || !/^\d{6}$/.test(code)) return;
    setVerifying(true);
    setError(null);
    try {
      await contactVerificationApi.confirm('EMAIL', code.trim());
      setDone(true);
      await refresh();
      router.replace(next);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('verifyEmail.verifyFailed'));
    } finally {
      setVerifying(false);
    }
  }

  return (
    <AuthShell
      eyebrow={t('verifyEmail.eyebrow')}
      heading={t('verifyEmail.heading')}
      footer={
        <>
          {t('register.footer')}{' '}
          <Link href="/login" className="text-link">
            {t('register.footerAction')}
          </Link>
        </>
      }
      asideFooter={t('login.asideCities')}
      points={user?.role === 'PROVIDER' ? AUTH_POINTS_PROVIDER : AUTH_POINTS_CLIENT}
    >
      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
        {done ? <CheckCircle2 size={22} /> : <Mail size={22} />}
      </div>
      <h1 className="mt-4 font-display text-[28px] font-extrabold tracking-tight text-ink-950">
        {t('verifyEmail.title')}
      </h1>
      <p className="mt-2 text-sm text-ink-500">{t('verifyEmail.subtitle')}</p>
      {user?.email && <p className="mt-1 text-sm font-semibold text-ink-700">{user.email}</p>}

      <form onSubmit={onSubmit} className="mt-8 flex flex-col gap-4">
        <div className="field">
          <label htmlFor="code" className="label">
            {t('verifyEmail.codeLabel')}
          </label>
          <input
            id="code"
            required
            type="text"
            inputMode="numeric"
            pattern="[0-9]{6}"
            maxLength={6}
            autoComplete="one-time-code"
            placeholder={t('verifyEmail.placeholder')}
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
          />
          <p className="mt-1 text-xs text-ink-500">{t('verifyEmail.hint')}</p>
        </div>

        {error && (
          <div className="alert alert-error py-3" role="alert">
            {error}
          </div>
        )}

        <button disabled={verifying || !/^\d{6}$/.test(code)} className="btn-primary btn-lg w-full">
          {verifying ? t('verifyEmail.verifying') : t('verifyEmail.verify')}
        </button>
        <button
          type="button"
          disabled={sending || verifying}
          onClick={() => void sendCode()}
          className="btn-ghost w-full"
        >
          {sending ? t('verifyEmail.sending') : sent ? t('verifyEmail.resend') : t('verifyEmail.send')}
        </button>
        <Link href={next} className="text-center text-sm text-ink-500 hover:text-ink-800">
          {t('verifyEmail.skip')}
        </Link>
      </form>
    </AuthShell>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={null}>
      <VerifyEmailForm />
    </Suspense>
  );
}
