'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Heart } from 'lucide-react';
import { favoritesApi, type ProviderSearchItem } from '@/lib/api';
import { ProviderCard } from '@/components/provider-card';
import { ProviderCardSkeleton } from '@/components/provider-card-skeleton';
import { EmptyState, PageHeader } from '@/components/ui/page';
import { useI18n } from '@/components/locale-provider';
import { AuthLoading, SignInRequired, useAuthGate } from '@/components/sign-in-required';

type FavoriteRow = {
  provider: ProviderSearchItem & { user?: { avatarUrl?: string | null } };
};

export default function FavoritesPage() {
  const { t } = useI18n();
  const { user, loading: authLoading } = useAuthGate();
  const [rows, setRows] = useState<FavoriteRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  // Session state comes from AuthProvider, not localStorage: branching on a
  // local hint made the server and first client render disagree after login.
  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      setRows([]);
      return;
    }
    let cancelled = false;
    setRows(null);
    setError(null);
    favoritesApi
      .list()
      .then((data) => { if (!cancelled) setRows((data as FavoriteRow[]) ?? []); })
      .catch((e) => { if (!cancelled) setError(e?.message || 'Could not load favorites.'); });
    return () => { cancelled = true; };
  }, [user, authLoading, reloadKey]);

  const retry = useCallback(() => setReloadKey((key) => key + 1), []);

  if (!authLoading && !user) {
    return (
      <SignInRequired
        eyebrow={t('nav.favorites' as any) || 'Favorites'}
        title={t('favorites.title' as any) || 'Saved providers'}
        description={t('favorites.subtitle' as any) || 'Providers you saved for quick access.'}
      />
    );
  }

  return (
    <main className="page-shell py-6 md:py-8">
      <PageHeader
        eyebrow={t('nav.favorites' as any) || 'Favorites'}
        title={t('favorites.title' as any) || 'Saved providers'}
        description={t('favorites.subtitle' as any) || 'Providers you saved for quick access.'}
        actions={<Link href="/search" className="btn-secondary btn-sm">Find providers</Link>}
      />

      {error && (
        <div className="alert alert-error mb-4" role="alert">
          <span className="flex-1">{error}</span>
          <button type="button" onClick={retry} className="btn-secondary btn-sm">
            {t('common.tryAgain')}
          </button>
        </div>
      )}

      {authLoading || rows === null ? (
        authLoading ? <AuthLoading /> : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => <ProviderCardSkeleton key={i} />)}
          </div>
        )
      ) : rows.length === 0 ? (
        <EmptyState
          icon={Heart}
          title="No saved providers yet"
          body="When you save a provider, it will appear here."
          action={<Link href="/search" className="btn-primary btn-sm">Browse providers</Link>}
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {rows.map((row) => {
            const p = row.provider as any;
            const provider = {
              id: p.id,
              businessName: p.businessName,
              description: p.description,
              bio: null,
              avatarUrl: p.user?.avatarUrl ?? p.avatarUrl ?? null,
              providerType: p.providerType ?? 'INDIVIDUAL',
              verificationStatus: p.verificationStatus,
              verified: p.verificationStatus === 'VERIFIED',
              adminVerified: !!p.adminVerifiedAt,
              businessVerified: p.businessVerified ?? false,
              location: p.locationName ?? p.location?.addressLine ?? null,
              latitude: p.latitude,
              longitude: p.longitude,
              rating: Number(p.rating ?? 0),
              reviewCount: Number(p.reviewCount ?? 0),
              completedJobs: p.completedJobs ?? 0,
              availability: null,
              distanceKm: null,
              servesArea: false,
              categories: p.providerCategories?.map((pc: any) => ({ name: pc.category?.name ?? '', slug: pc.category?.slug ?? '' })) ?? [],
              startingPrice: null,
              priceCurrency: null,
              yearsOfExperience: p.yearsOfExperience ?? null,
              skills: p.skills ?? [],
            } as unknown as ProviderSearchItem;
            return <ProviderCard key={p.id} provider={provider} />;
          })}
        </div>
      )}
    </main>
  );
}
