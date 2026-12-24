'use client';

import Link from 'next/link';
import { OnboardingProgress } from '@/components/onboarding-progress';
import { ServiceForm } from '@/components/service-form';
import { useI18n } from '@/components/locale-provider';
import { useOnboardingState } from '@/components/use-onboarding-state';
import { LoadingBlock } from '@/components/ui/page';

export default function ProviderSetupServicePage() {
  const { translateMessage: tr } = useI18n();
  const { state, failed, retry } = useOnboardingState();

  if (failed) {
    return (
      <div className="alert alert-error" role="alert">
        <span className="flex-1">{tr('We could not load your details.')}</span>
        <button type="button" onClick={retry} className="btn-secondary btn-sm">{tr('Try again')}</button>
      </div>
    );
  }
  if (!state) return <LoadingBlock label={tr('Loading…')} />;

  return (
    <>
      <OnboardingProgress step={2} total={2} />
      <h1 className="page-title">{tr(state.hasActiveOffering ? 'Where do you work?' : 'Your first service')}</h1>
      <p className="mb-5 mt-1.5 text-ink-600">{tr('Then clients can find you. You can add more services later.')}</p>
      <ServiceForm setup={state} />
      <p className="mt-4 text-center text-sm">
        <Link href="/provider/onboarding" className="text-link">{tr('Back')}</Link>
      </p>
    </>
  );
}
