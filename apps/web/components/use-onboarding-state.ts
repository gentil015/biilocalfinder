'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { providerOnboardingApi, type ProviderOnboardingState } from '@/lib/api';

/** Saved setup answers. Someone who already finished goes to their home instead. */
export function useOnboardingState() {
  const router = useRouter();
  const [state, setState] = useState<ProviderOnboardingState | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(() => {
    setFailed(false);
    providerOnboardingApi
      .getState()
      .then((saved) => {
        if (saved.onboardingStep === 'COMPLETED') router.replace('/provider/dashboard');
        else setState(saved);
      })
      .catch(() => setFailed(true));
  }, [router]);
  useEffect(() => load(), [load]);

  return { state, failed, retry: load };
}
