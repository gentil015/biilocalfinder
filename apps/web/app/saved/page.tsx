'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { Heart } from 'lucide-react';
import { favoritesApi, type ProviderSearchItem } from '@/lib/api';
import { ProviderCard } from '@/components/provider-card';
import { useI18n } from '@/components/locale-provider';
import { EmptyState, LoadingBlock, PageHeader } from '@/components/ui/page';

function toCard(provider: any): ProviderSearchItem {
  const prices = (provider.services ?? []).filter((s: any) => s.basePrice != null);
  const cheapest = prices.sort((a: any, b: any) => Number(a.basePrice) - Number(b.basePrice))[0];
  return {
    ...provider,
    avatarUrl: provider.logoUrl ?? provider.user?.avatarUrl ?? null,
    rating: Number(provider.rating ?? 0),
    serviceNames: (provider.services ?? []).map((s: any) => s.service?.name).filter(Boolean).slice(0, 3),
    startingPrice: cheapest ? Number(cheapest.basePrice) : null,
    currency: cheapest?.currency ?? 'RWF',
    distanceKm: null,
    latitude: null,
    longitude: null,
  };
}

export default function SavedProvidersPage() {
  const { translateMessage: tr } = useI18n();
  const [providers, setProviders] = useState<ProviderSearchItem[] | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(() => {
    setFailed(false);
    favoritesApi
      .list()
      .then((rows) => setProviders(rows.map((row) => toCard(row.provider))))
      .catch(() => setFailed(true));
  }, []);
  useEffect(() => load(), [load]);

  return (
    <main className="page-narrow py-6 md:py-8">
      <PageHeader title={tr('Saved providers')} />
      {failed && (
        <div className="alert alert-error" role="alert">
          <span className="flex-1">{tr('We could not load providers')}</span>
          <button type="button" className="btn-secondary btn-sm" onClick={load}>{tr('Try again')}</button>
        </div>
      )}
      {!providers && !failed && <LoadingBlock label={tr('Loading…')} />}
      {providers?.length === 0 && (
        <EmptyState
          icon={Heart}
          title={tr('Nothing saved yet')}
          body={tr('Tap the heart on a provider to find them here later.')}
          action={<Link href="/search" className="btn-primary">{tr('Find a provider')}</Link>}
        />
      )}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {providers?.map((provider) => <ProviderCard key={provider.id} provider={provider} />)}
      </div>
    </main>
  );
}
