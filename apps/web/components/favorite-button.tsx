'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check, Plus } from 'lucide-react';
import { favoritesApi, isLoggedIn } from '@/lib/api';
import { useI18n } from '@/components/locale-provider';
import { useAuth } from '@/components/auth-provider';

/** Following is the same as saving a provider; it also brings a message when they show new work. */
export function FavoriteButton({ providerId, className }: { providerId: string; className?: string }) {
  const router = useRouter();
  const { user, loading } = useAuth();
  const { translateMessage: tr } = useI18n();
  const [favorited, setFavorited] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!user || !isLoggedIn()) return;
    let cancelled = false;
    favoritesApi.list().then((rows: any[]) => {
      if (cancelled) return;
      setFavorited(rows.some((r: any) => r?.provider?.id === providerId || r?.providerId === providerId));
    }).catch(() => {});
    return () => { cancelled = true; };
  }, [user, providerId]);

  async function toggle() {
    if (loading) return;
    if (!user) {
      router.push(`/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`);
      return;
    }
    setBusy(true);
    try {
      if (favorited) {
        await favoritesApi.remove(providerId);
        setFavorited(false);
      } else {
        await favoritesApi.add(providerId);
        setFavorited(true);
      }
    } catch (err: any) {
      if (err?.status === 401 || err?.status === 403) {
        router.push(`/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`);
        return;
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      onClick={toggle}
      disabled={busy}
      aria-pressed={favorited}
      title={tr('You get a message when they show new work.')}
      className={className ?? 'btn-secondary w-full'}
    >
      {favorited ? <Check className="h-4 w-4" aria-hidden="true" /> : <Plus className="h-4 w-4" aria-hidden="true" />}
      {favorited ? tr('Following') : tr('Follow')}
    </button>
  );
}
