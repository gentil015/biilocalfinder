'use client';

import { useState } from 'react';
import Link from '@/components/link';
import { accountContact } from '@/lib/account-contact';
import { authApi, ApiError } from '@/lib/api';
import { SUPPORT_PHONE } from '@/lib/seo';
import { AuthShell } from '@/components/auth-shell';
import { FormError, SubmitButton } from '@/components/auth-fields';
import { useI18n } from '@/components/locale-provider';

const RESET_CONTACT_KEY = 'bii.reset.contact';

export default function ForgotPasswordPage() {
  const { t, translateMessage: tr } = useI18n();
  const [contact, setContact] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<'email' | 'phone' | 'noSms' | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const account = accountContact(contact);
      const { sms } = await authApi.requestPasswordReset(account);
      // Carried to the next step without putting it in the URL.
      try { sessionStorage.setItem(RESET_CONTACT_KEY, contact.trim()); } catch {}
      setSent('email' in account ? 'email' : sms ? 'phone' : 'noSms');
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
          {sent === 'noSms' ? (
            <div className="alert alert-warning" role="status">
              <span>
                {t('forgot.noSms', { phone: '\n' }).split('\n')[0]}
                <a href={`tel:${SUPPORT_PHONE.replace(/\s/g, '')}`} className="whitespace-nowrap font-semibold underline underline-offset-4">{SUPPORT_PHONE}</a>
                {t('forgot.noSms', { phone: '\n' }).split('\n')[1]}
              </span>
            </div>
          ) : (
            <div className="alert alert-success" role="status">
              {t(sent === 'phone' ? 'forgot.sentPhone' : 'forgot.sentCode')}
            </div>
          )}
          <Link href="/reset-password" className="auth-submit">
            {t('forgot.enterCode')}
          </Link>
          <p className="text-md text-ink-600">
            {t('forgot.nothing')}{' '}
            <button type="button" className="text-link" onClick={() => setSent(null)} disabled={loading}>
              {t('forgot.tryDifferent')}
            </button>
          </p>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="space-y-5">
          <div>
            <label htmlFor="contact" className="auth-label">{tr('Email or phone number')}</label>
            <input
              id="contact"
              required
              type="text"
              autoComplete="username"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              placeholder={tr('you@example.com or 0788 123 456')}
              value={contact}
              onChange={(e) => setContact(e.target.value)}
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
