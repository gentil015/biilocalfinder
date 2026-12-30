'use client';

import { useI18n } from '@/components/locale-provider';
import { useEffect, useState } from 'react';
import Link from '@/components/link';
import { Bookmark, Search, Trash2 } from 'lucide-react';
import { savedSearchesApi, ApiError } from '@/lib/api';
import { PageHeader, EmptyState, LoadingBlock, ErrorState } from '@/components/ui/page';

export default function SavedSearchesPage() {
  const { translateMessage: tr } = useI18n();
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = () => {
    setLoading(true);
    setError(null);
    return savedSearchesApi
      .list()
      .then(setItems)
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Could not load your saved searches'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    void load();
  }, []);

  async function remove(id: string) {
    try {
      await savedSearchesApi.remove(id);
      setItems((prev) => prev.filter((s) => s.id !== id));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not remove that search');
    }
  }

  return (
    <main className="page-narrow py-6 md:py-10">
      <PageHeader
        title="Saved searches"
        description="We'll notify you when a new provider matches. Save one from the search page and it turns up here."
        actions={
          <Link href="/search" className="btn-secondary">
            <Search className="h-4 w-4" aria-hidden="true" />{' '}{tr('Browse providers')}
          </Link>
        }
      />

      {loading && <LoadingBlock label="Loading your saved searches…" />}

      {error && <ErrorState title={error} onRetry={() => void load()} />}

      {!loading && !error && items.length === 0 && (
        <EmptyState
          icon={Bookmark}
          title="No saved searches yet"
          body="Run a search, then save it — you'll get a message the next time a new provider matches what you were looking for."
          action={
            <Link href="/search" className="btn-primary btn-sm">
              <Search className="h-4 w-4" aria-hidden="true" />{' '}{tr('Browse providers')}
            </Link>
          }
        />
      )}

      {items.length > 0 && <ul className="surface-card divide-y divide-ink-200">
        {items.map((s) => {
          const facets = [s.category?.name, s.service?.name, s.city, s.verifiedOnly ? 'Verified only' : null].filter(Boolean);
          // Re-run every facet we saved, not just one word: the search screen
          // reads serviceId/categoryId/location/verifiedOnly/maxPrice from the
          // URL, so restoring them keeps the rerun as narrow as the original.
          const rerunParams = new URLSearchParams();
          const rerunText = s.service?.name ?? s.city ?? s.category?.name;
          if (rerunText) rerunParams.set('q', rerunText);
          if (s.serviceId) rerunParams.set('serviceId', s.serviceId);
          if (s.categoryId) rerunParams.set('categoryId', s.categoryId);
          if (s.city) rerunParams.set('location', s.city);
          if (s.verifiedOnly) rerunParams.set('verifiedOnly', '1');
          if (s.maxPrice) rerunParams.set('maxPrice', String(s.maxPrice));
          const rerun = rerunParams.toString() ? `/search?${rerunParams.toString()}` : null;

          return (
            <li key={s.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 px-5 py-4">
              <div className="min-w-0">
                <p className="card-title">{s.name}</p>
                <p className="mt-0.5 text-md text-ink-600">{facets.join(' · ')}</p>
              </div>
              <div className="flex items-center gap-1">
                {rerun && (
                  <Link
                    href={rerun}
                    className="btn-secondary"
                    aria-label={`${tr('Search again')}: ${s.name}`}
                  >
                    {tr('Search again')}
                  </Link>
                )}
                <button
                  type="button"
                  onClick={() => remove(s.id)}
                  className="icon-btn hover:bg-danger-50 hover:text-danger-600"
                  aria-label={`${tr('Delete')}: ${s.name}`}
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </li>
          );
        })}
      </ul>}
    </main>
  );
}
