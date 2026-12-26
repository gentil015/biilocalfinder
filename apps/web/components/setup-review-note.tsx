'use client';

import type { ProviderOnboardingState } from '@/lib/api';
import { useI18n } from '@/components/locale-provider';

/** Why we said no, shown where the provider can fix it. */
export function SetupReviewNote({ state }: { state: ProviderOnboardingState }) {
  const { translateMessage: tr } = useI18n();
  if (state.review?.status !== 'REJECTED') return null;
  return (
    <div className="alert alert-error mb-5" role="status">
      <div>
        <p className="font-semibold">{tr('We could not approve your profile yet')}</p>
        {state.review.note && <p className="mt-1">{state.review.note}</p>}
        <p className="mt-1">{tr('Fix this, then finish setup again.')}</p>
      </div>
    </div>
  );
}
