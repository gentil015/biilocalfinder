'use client';

import { useEffect } from 'react';
import Link from '@/components/link';
import { useRouter } from 'next/navigation';
import { providerOnboardingApi } from '@/lib/api';
import { PermitForm, PermitStatus } from '@/components/permit-form';
import { useI18n } from '@/components/locale-provider';
import { useOnboardingState } from '@/components/use-onboarding-state';
import { ErrorState, LoadingBlock } from '@/components/ui/page';

/** Last step of setup for work that needs a permit. */
export default function ProviderSetupPermitPage() {
  const { translateMessage: tr } = useI18n();
  const router = useRouter();
  const { state, failed, retry } = useOnboardingState();
  const licence = state?.licences.find((item) => !item.allowed && item.canSend);
  const elsewhere = !!state && !licence;
  useEffect(() => {
    if (elsewhere) router.replace('/provider/onboarding/services');
  }, [elsewhere, router]);

  if (failed) return <ErrorState title="We could not load your details." onRetry={retry} />;
  if (!licence) return <LoadingBlock label={tr('Loading…')} />;

  return (
    <>
      <h1 className="page-title mb-4">{tr('Permit for electrical work')}</h1>
      <div className="space-y-5">
        <PermitStatus licence={licence} />
        <PermitForm
          licence={licence}
          onSent={async () => {
            await providerOnboardingApi.complete();
            router.push('/provider/onboarding/review');
          }}
        />
      </div>
      <p className="mt-4 text-center text-sm">
        <Link href="/provider/onboarding/services" className="text-link min-w-11 justify-center">{tr('Back')}</Link>
      </p>
    </>
  );
}
