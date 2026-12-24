'use client';

import { useState } from 'react';
import Link from 'next/link';
import { authApi, ApiError } from '@/lib/api';
import { AuthShell } from '@/components/auth-shell';
import { FormError, SubmitButton } from '@/components/auth-fields';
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
      title={t('forgot.title')}
      subtitle={t('forgot.description')}
      footer={
        <>
          {t('forgot.footer')}{' '}
          <Link href="/login" className="text-link">
            {t('forgot.footerAction')}
          </Link>
        </>
      }
    >
      {sent ? (
        <div className="space-y-4">
          <div className="alert alert-success" role="status">
            {t('forgot.sentCode')}
          </div>
          <Link href="/reset-password" className="auth-submit">
            {t('forgot.enterCode')}
          </Link>
          <p className="text-md text-ink-600">
            {t('forgot.nothing')}{' '}
            <button type="button" className="text-link" onClick={() => setSent(false)} disabled={loading}>
              {t('forgot.tryDifferent')}
            </button>
          </p>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="space-y-5">
          <div>
            <label htmlFor="email" className="auth-label">{t('auth.email')}</label>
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
          <FormError>{error}</FormError>
          <SubmitButton busy={loading} busyLabel={t('forgot.sending')}>
            {t('forgot.submit')}
          </SubmitButton>
        </form>
      )}
    </AuthShell>
  );
}
