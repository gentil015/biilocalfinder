'use client';

import Link from 'next/link';
import { ContactVerificationPanel } from '@/components/contact-verification-panel';
import { useAuth } from '@/components/auth-provider';
import { PageHeader } from '@/components/ui/page';

export default function AccountVerificationPage() {
  const { user, refresh } = useAuth();

  return (
    <main className="page-narrow py-6 md:py-8">
      <PageHeader
        eyebrow="Account"
        title="Email verification"
        description="Confirm that the email address on your account belongs to you. Your phone number is optional and is never verified."
        actions={
          <Link href="/account" className="btn-secondary btn-sm">
            Back to account
          </Link>
        }
      />

      {user && !user.emailVerified ? (
        <div className="mb-4 rounded-xl border border-warning-200 bg-warning-50 p-4 text-sm text-warning-900">
          <p className="font-semibold">Verify your email address</p>
          <p className="mt-1 text-warning-800">
            A one-time code was sent to your inbox. Use the email row below to confirm it.
          </p>
          <a href="#contact-verification" className="btn-secondary btn-sm mt-3">
            Go to email verification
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
