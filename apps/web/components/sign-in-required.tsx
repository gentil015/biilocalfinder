'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Lock } from 'lucide-react';
import { useAuth } from '@/components/auth-provider';
import { useI18n } from '@/components/locale-provider';
import { EmptyState, LoadingBlock, PageHeader } from '@/components/ui/page';

/**
 * Personal pages share one guest experience: while the session resolves we
 * show a shape-accurate loader, and signed-out visitors get an in-page sign-in
 * prompt instead of a 401-driven redirect (or a flash of protected UI).
 */
export function useAuthGate() {
  const { user, loading } = useAuth();
  return { user, loading, allowed: !loading && !!user };
}

export function SignInRequired({
  eyebrow,
  title,
  description,
  next: nextOverride,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  /** Defaults to the current path; pass a full path+query to keep prefill state. */
  next?: string;
}) {
  const { t } = useI18n();
  const pathname = usePathname();
  const next = encodeURIComponent(nextOverride ?? pathname);

  return (
    <main className="page-narrow py-6 md:py-8">
      <PageHeader eyebrow={eyebrow} title={title} description={description} />
      <EmptyState
        icon={Lock}
        title={t('authGate.title')}
        body={t('authGate.body')}
        action={
          <div className="flex flex-wrap justify-center gap-2">
            <Link href={`/login?next=${next}`} className="btn-primary btn-sm">
              {t('authGate.signIn')}
            </Link>
            <Link href="/search" className="btn-secondary btn-sm">
              {t('authGate.browse')}
            </Link>
          </div>
        }
      />
    </main>
  );
}

export function AuthLoading() {
  const { t } = useI18n();
  return <LoadingBlock label={t('common.loading')} />;
}
