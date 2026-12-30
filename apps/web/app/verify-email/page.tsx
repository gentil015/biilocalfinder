'use client';

import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import Link from '@/components/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ApiError, contactVerificationApi } from '@/lib/api';
import { AuthShell } from '@/components/auth-shell';
import { FormError, SubmitButton } from '@/components/auth-fields';
import { homeForRole, useAuth } from '@/components/auth-provider';
import { useI18n } from '@/components/locale-provider';
import { safeNextPath } from '@/lib/safe-next';

function VerifyEmailForm() {
  const { t } = useI18n();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, loading, refresh } = useAuth();
  const next = safeNextPath(searchParams.get('next')) ?? (user ? homeForRole(user.role) : '/');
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
      title={t('verifyEmail.title')}
      audience={user?.role === 'PROVIDER' ? 'provider' : 'client'}
      subtitle={
        <>
          <p>{t('verifyEmail.subtitle')}</p>
          {user?.email && <p className="mt-1 font-semibold text-ink-950">{user.email}</p>}
        </>
      }
    >
      <form onSubmit={onSubmit} className="space-y-4">
        <div>
          <label htmlFor="code" className="auth-label">{t('verifyEmail.codeLabel')}</label>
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
            className="auth-input tabular"
          />
          <p className="hint">{t('verifyEmail.hint')}</p>
        </div>
        <FormError>{error}</FormError>
        <SubmitButton busy={verifying} busyLabel={t('verifyEmail.verifying')} disabled={!/^\d{6}$/.test(code)}>
          {t('verifyEmail.verify')}
        </SubmitButton>
        <button type="button" disabled={sending || verifying} onClick={() => void sendCode()} className="btn-secondary w-full">
          {sending ? t('verifyEmail.sending') : sent ? t('verifyEmail.resend') : t('verifyEmail.send')}
        </button>
        <Link href={next} className="btn-ghost w-full">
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
