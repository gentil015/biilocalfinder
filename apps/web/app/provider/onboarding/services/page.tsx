'use client';

import Link from '@/components/link';
import { OnboardingProgress } from '@/components/onboarding-progress';
import { SetupReviewNote } from '@/components/setup-review-note';
import { ServiceForm } from '@/components/service-form';
import { useI18n } from '@/components/locale-provider';
import { useOnboardingState } from '@/components/use-onboarding-state';
import { LoadingBlock, ErrorState } from '@/components/ui/page';

export default function ProviderSetupServicePage() {
  const { translateMessage: tr } = useI18n();
  const { state, failed, retry } = useOnboardingState();

  if (failed) {
    return (
      <ErrorState title="We could not load your details." onRetry={retry} />
    );
  }
  if (!state) return <LoadingBlock label={tr('Loading…')} />;

  return (
    <>
      <OnboardingProgress step={2} total={2} />
      <h1 className="page-title">{tr(state.hasActiveOffering ? 'Where do you work?' : 'Your work')}</h1>
      <p className="mb-5 mt-1.5 text-ink-600">{tr(state.hasActiveOffering ? 'Then clients can find you. You can add more services later.' : 'Tap your work and say where you are. You can choose exact services later.')}</p>
      <SetupReviewNote state={state} />
      <ServiceForm setup={state} />
      <p className="mt-4 text-center text-sm">
        <Link href="/provider/onboarding" className="text-link min-w-11 justify-center">{tr('Back')}</Link>
      </p>
    </>
  );
}
