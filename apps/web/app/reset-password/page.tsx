'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { authApi, ApiError } from '@/lib/api';
import { AuthShell } from '@/components/auth-shell';
import { FormError, PasswordField, SubmitButton } from '@/components/auth-fields';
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
      title={t('reset.title')}
      subtitle={t('reset.descriptionCode')}
      footer={
        <>
          {t('reset.footer')}{' '}
          <Link href="/login" className="text-link">
            {t('reset.footerAction')}
          </Link>
        </>
      }
    >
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
            spellCheck={false}
            placeholder={t('auth.emailPlaceholder')}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="auth-input"
          />
        </div>
        <div>
          <div className="flex items-end justify-between gap-3">
            <label htmlFor="code" className="auth-label">{t('reset.code')}</label>
            <Link href="/forgot-password" className="text-link text-sm">
              {t('reset.requestNewCode')}
            </Link>
          </div>
          <input
            id="code"
            required
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]{6}"
            maxLength={6}
            placeholder="123456"
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
            className="auth-input tabular"
          />
        </div>
        <PasswordField
          id="password"
          required
          label={t('reset.newPassword')}
          autoComplete="new-password"
          minLength={MIN_PASSWORD_LENGTH}
          hint={t('reset.minChars', { min: MIN_PASSWORD_LENGTH })}
          value={form.password}
          onChange={(e) => setForm({ ...form, password: e.target.value })}
        />
        <PasswordField
          id="confirm"
          required
          label={t('reset.confirmPassword')}
          autoComplete="new-password"
          minLength={MIN_PASSWORD_LENGTH}
          value={form.confirm}
          onChange={(e) => setForm({ ...form, confirm: e.target.value })}
        />
        <FormError>{error}</FormError>
        <SubmitButton busy={loading} busyLabel={t('reset.updating')}>
          {t('reset.submit')}
        </SubmitButton>
      </form>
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