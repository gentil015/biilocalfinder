'use client';

import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { authApi, ApiError } from '@/lib/api';
import { AuthShell } from '@/components/auth-shell';
import { FormError, PasswordField, SubmitButton } from '@/components/auth-fields';
import { useAuth } from '@/components/auth-provider';
import { GoogleAuthButton } from '@/components/google-auth-button';
import { useI18n } from '@/components/locale-provider';
import { pathAfterLogin } from '@/lib/after-login';
import { safeNextPath } from '@/lib/safe-next';

function LoginForm() {
  const { t, translateMessage: tr } = useI18n();
  const router = useRouter();
  const searchParams = useSearchParams();
  const justReset = searchParams.get('reset') === '1';
  const next = safeNextPath(searchParams.get('next'));
  const { login: adoptSession, user } = useAuth();
  const [form, setForm] = useState({ identifier: '', password: '' });
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Also for someone who opens this page while they are still logged in.
  useEffect(() => {
    if (!user) return;
    let left = false;
    void pathAfterLogin(user, next).then((path) => !left && router.replace(path));
    return () => {
      left = true;
    };
  }, [user, next, router]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const identifier = form.identifier.trim();
    if (!identifier) {
      setError(tr('Enter your email or phone number.'));
      return;
    }
    setLoading(true);
    try {
      const isPhone = /^\+?[\d\s().-]{7,}$/.test(identifier) && !identifier.includes('@');
      const payload = isPhone
        ? { phone: identifier, password: form.password }
        : { email: identifier.toLowerCase(), password: form.password };
      const tokens = await authApi.login(payload as any);
      const me = await adoptSession(tokens).catch(() => null);
      if (!me) {
        setError(t('login.failed'));
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('login.failed'));
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell
      title={t('login.title')}
      subtitle={tr('Welcome back. Use the email or phone number you signed up with.')}
      footer={
        <>
          {t('login.footer')}{' '}
          <Link href={next ? `/register?next=${encodeURIComponent(next)}` : '/register'} className="text-link">
            {t('login.footerAction')}
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} className="space-y-5">
        {justReset && (
          <div className="alert alert-success" role="status">
            {t('login.passwordUpdated')}
          </div>
        )}
        <div>
          <label htmlFor="identifier" className="auth-label">
            {tr('Email or phone number')}
          </label>
          <input
            id="identifier"
            required
            type="text"
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            placeholder={tr('you@example.com or 0788 123 456')}
            value={form.identifier}
            onChange={(e) => setForm({ ...form, identifier: e.target.value })}
            className="auth-input"
          />
        </div>
        <PasswordField
          id="password"
          required
          label={t('auth.password')}
          autoComplete="current-password"
          value={form.password}
          onChange={(e) => setForm({ ...form, password: e.target.value })}
          aside={
            <Link href="/forgot-password" className="text-link text-sm">
              {t('auth.forgotPassword')}
            </Link>
          }
        />
        <FormError>{error && tr(error)}</FormError>
        <SubmitButton busy={loading || Boolean(user)} busyLabel={t('login.submitting')}>
          {t('login.submit')}
        </SubmitButton>
      </form>
      <GoogleAuthButton mode="login" next={next} onError={setError} />
      <p className="mt-5 text-sm text-ink-600">{t('auth.staySignedIn')}</p>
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
