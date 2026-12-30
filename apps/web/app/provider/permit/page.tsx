'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from '@/components/link';
import { ShieldCheck } from 'lucide-react';
import { licencesApi, type ProviderLicence } from '@/lib/api';
import { PermitForm, PermitStatus } from '@/components/permit-form';
import { useI18n } from '@/components/locale-provider';
import { EmptyState, ErrorState, LoadingBlock, PageHeader } from '@/components/ui/page';

/** The permit of a provider who is already live. */
export default function ProviderPermitPage() {
  const { translateMessage: tr } = useI18n();
  const [licences, setLicences] = useState<ProviderLicence[] | null>(null);
  const [failed, setFailed] = useState(false);
  const load = useCallback(async () => {
    setFailed(false);
    await licencesApi.mine().then(setLicences).catch(() => setFailed(true));
  }, []);
  useEffect(() => void load(), [load]);

  return (
    <main className="page-narrow py-6 md:py-10">
      <PageHeader title={tr('Permit for electrical work')} />
      {failed && <ErrorState title="We could not load your details." onRetry={() => void load()} />}
      {!failed && !licences && <LoadingBlock label={tr('Loading…')} />}
      {licences?.length === 0 && (
        <EmptyState
          icon={ShieldCheck}
          title={tr('You do not need a permit here')}
          body={tr('We ask for one only when you offer electrical work.')}
          action={<Link href="/provider/offerings" className="btn-primary">{tr('Services & prices')}</Link>}
        />
      )}
      {licences?.map((licence) => (
        <div key={licence.category} className="space-y-5">
          <PermitStatus licence={licence} />
          {licence.canSend && licence.status !== 'WAITING' && <PermitForm licence={licence} onSent={load} />}
        </div>
      ))}
    </main>
  );
}
