'use client';

import { useEffect } from 'react';
import Link from '@/components/link';
import { useRouter } from 'next/navigation';
import { Clock } from 'lucide-react';
import { onboardingStepPath } from '@/lib/onboarding';
import { useI18n } from '@/components/locale-provider';
import { useOnboardingState } from '@/components/use-onboarding-state';
import { ErrorState, LoadingBlock } from '@/components/ui/page';

/** Setup is finished; a person on our side has to look at it first. */
export default function ProviderSetupReviewPage() {
  const { translateMessage: tr, formats } = useI18n();
  const router = useRouter();
  const { state, failed, retry } = useOnboardingState();
  const elsewhere = state && state.onboardingStep !== 'VERIFICATION';
  useEffect(() => {
    if (elsewhere) router.replace(onboardingStepPath(state.onboardingStep));
  }, [elsewhere, state, router]);

  if (failed) return <ErrorState title="We could not load your details." onRetry={retry} />;
  if (!state || elsewhere) return <LoadingBlock label={tr('Loading…')} />;

  return (
    <div className="surface-card p-5 sm:p-6">
      <Clock className="h-8 w-8 text-brand-700" aria-hidden="true" />
      <h1 className="page-title mt-3">{tr('We are checking your profile')}</h1>
      <p className="mt-2 text-ink-700">
        {tr('We check businesses, agencies and electrical work before clients see them. We will tell you when there is a decision.')}
      </p>
      <p className="mt-4 font-semibold text-ink-950">
        {state.businessName}
        {state.review?.sentAt && <span className="font-normal text-ink-600">, {tr('sent')} {formats.date(state.review.sentAt)}</span>}
      </p>
      <div className="mt-6 grid gap-2 sm:grid-cols-2">
        <button type="button" onClick={retry} className="btn-primary min-h-12">{tr('Check again')}</button>
        <Link href="/provider/onboarding" className="btn-secondary min-h-12">{tr('Change my details')}</Link>
      </div>
    </div>
  );
}
