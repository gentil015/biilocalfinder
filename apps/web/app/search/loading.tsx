'use client';

import { useI18n } from '@/components/locale-provider';
import { ProviderCardSkeleton } from '@/components/provider-card-skeleton';

/** The same shape as the search page, so nothing jumps when it arrives. */
export default function SearchLoading() {
  const { translateMessage: tr } = useI18n();
  return (
    <main>
      <div className="border-b border-ink-200 bg-surface">
        <div className="page-shell py-5">
          <h1 className="page-title">{tr('Find a provider')}</h1>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
            {['Service or name', 'Where?'].map((label) => (
              <div key={label}>
                <p className="label">{tr(label)}</p>
                <div className="skeleton h-11 w-full" />
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="border-b border-ink-200 bg-surface">
        <div className="page-shell py-2">
          <div className="skeleton h-11 w-full" />
        </div>
      </div>
      <div className="page-shell lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,0.85fr)] lg:gap-6">
        <div className="py-5">
          <p className="mb-4 text-md text-ink-600" role="status">{tr('Searching…')}</p>
          <div className="grid gap-4 sm:grid-cols-2">
            {[0, 1, 2, 3].map((i) => (
              <ProviderCardSkeleton key={i} />
            ))}
          </div>
        </div>
      </div>
    </main>
  );
}
