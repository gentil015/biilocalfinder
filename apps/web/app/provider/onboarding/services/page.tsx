'use client';

import { useI18n } from '@/components/locale-provider';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ApiError, providerOnboardingApi } from '@/lib/api';
import { AlertCircle } from 'lucide-react';
import { EmptyState, LoadingBlock } from '@/components/ui/page';

export default function ProviderOnboardingServicesPage() {
  const { translateMessage: tr } = useI18n();
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    providerOnboardingApi
      .getState()
      .then((s) => {
        if (!s.providerType) {
          router.replace('/provider/onboarding');
          return;
        }
        // Skip to creating first service
        router.replace('/provider/offerings/new?onboarding=1');
      })
      .catch((err) => {
        if (err instanceof ApiError && err.status === 401) {
          router.replace('/login');
          return;
        }
        setLoadError(true);
      })
      .finally(() => setLoading(false));
  }, [router]);

  if (loading) {
    return (
      <main className="page-narrow py-6 md:py-8">
        <LoadingBlock label={tr("Redirecting to create your service…")} />
      </main>
    );
  }

  if (loadError) {
    return (
      <main className="page-narrow py-6 md:py-8">
        <EmptyState
          icon={AlertCircle}
          title={tr("We couldn’t continue setting up your service")}
          body={tr("Check your connection and try again from the onboarding step.")}
          action={
            <a href="/provider/onboarding" className="btn-primary btn-sm">
              {tr("Back to onboarding")}
            </a>
          }
        />
      </main>
    );
  }

  return null;
}
