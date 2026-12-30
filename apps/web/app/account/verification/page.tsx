'use client';

import { useI18n } from '@/components/locale-provider';
import Link from '@/components/link';
import { ContactVerificationPanel } from '@/components/contact-verification-panel';
import { useAuth } from '@/components/auth-provider';
import { PageHeader } from '@/components/ui/page';

export default function AccountVerificationPage() {
  const { translateMessage: tr } = useI18n();
  const { user, refresh } = useAuth();

  return (
    <main className="page-narrow py-6 md:py-10">
      <PageHeader
        title="Email verification"
        description="Confirm that the email address on your account belongs to you. Your phone number is optional and is never verified."
        back={{ href: '/account', label: 'Account' }}
      />

      {user && !user.emailVerified ? (
        <div className="mb-4 rounded-lg border border-warning-200 bg-warning-50 p-4 text-sm text-warning-900">
          <p className="font-semibold">{tr('Verify your email address')}</p>
          <p className="mt-1 text-warning-800">
            {tr('A one-time code was sent to your inbox. Use the email row below to confirm it.')}
          </p>
          <a href="#contact-verification" className="btn-secondary btn-sm mt-3">
            {tr('Go to email verification')}
          </a>
        </div>
      ) : null}

      <div id="contact-verification">
        <ContactVerificationPanel
          description="We send a one-time code to your email address. Email verification helps protect your account and is used for trust badges. A phone number is optional and does not need to be verified."
          onChanged={() => void refresh()}
        />
      </div>
    </main>
  );
}
