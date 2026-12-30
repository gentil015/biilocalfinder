'use client';

import { useI18n } from '@/components/locale-provider';
import { useEffect, useState } from 'react';
import Link from '@/components/link';
import { Plus, Scale } from 'lucide-react';
import { disputesApi, ApiError } from '@/lib/api';
import { JobRow } from '@/components/jobs-tabs';
import { PageHeader, EmptyState, LoadingBlock, ErrorState } from '@/components/ui/page';

// Disputes carry their own lifecycle (see apps/api/src/disputes/dispute-status.ts)
// that doesn't line up 1:1 with the marketplace status map, so the tones live
// here rather than growing the shared badge.

export default function MyDisputesPage() {
  const { translateMessage: tr, formats } = useI18n();
  const sentence = (value: string) => tr(value.charAt(0) + value.slice(1).toLowerCase().replace(/_/g, ' '));
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    setLoading(true);
    setError(null);
    disputesApi
      .mine()
      .then(setItems)
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Could not load your disputes'))
      .finally(() => setLoading(false));
  }, [reloadKey]);


  return (
    <main className="page-narrow py-6 md:py-10">
      <PageHeader
        title="Reported problems"
        description="Problems on your bookings, reported by you or about you."
        actions={
          <Link href="/disputes/new" className="btn-secondary">
            <Plus className="h-4 w-4" aria-hidden="true" />{' '}{tr('Report a problem')}
          </Link>
        }
      />

      {loading && <LoadingBlock label="Loading your disputes…" />}

      {error && <ErrorState title={error} onRetry={() => setReloadKey((key) => key + 1)} />}

      {!loading && !error && items.length === 0 && (
        <EmptyState
          icon={Scale}
          title="No problems reported"
          body="If a job goes wrong, open the booking and choose Report a problem. You can both explain what happened."
        />
      )}

      {!loading && !error && items.length > 0 && (
        <ul className="surface-card divide-y divide-ink-200 overflow-hidden">
          {items.map((d) => (
            <JobRow
              key={d.id}
              href={`/disputes/${d.id}`}
              title={d.reason}
              state={sentence(d.status)}
              waiting={!['RESOLVED', 'CLOSED'].includes(d.status)}
              detail={`${sentence(d.category)} · ${formats.date(d.createdAt)}`}
            />
          ))}
        </ul>
      )}
    </main>
  );
}
