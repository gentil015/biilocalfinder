'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { getActiveWorkspaceId, workspacesApi, type WorkspaceMembershipSummary } from '@/lib/api';
import { useI18n } from '@/components/locale-provider';
import { WorkspaceFrame } from '@/components/workspace-frame';
import { LoadingBlock } from '@/components/ui/page';

/**
 * Loads the provider's workspace and wraps a page in it. Used by /provider/*
 * and by the shared pages (messages, bookings, notifications) so a provider
 * never loses their menu by opening one of them.
 */
export function ProviderShell({ children }: { children: React.ReactNode }) {
  const { translateMessage: tr } = useI18n();
  const [memberships, setMemberships] = useState<WorkspaceMembershipSummary[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    setFailed(false);
    workspacesApi
      .listMine()
      .then(setMemberships)
      .catch(() => setFailed(true));
  }, [attempt]);

  if (failed) {
    return (
      <main className="page-narrow py-10">
        <div className="alert alert-error" role="alert">
          <span className="flex-1">{tr("Couldn't load your workspace")}</span>
          <button type="button" className="btn-secondary btn-sm" onClick={() => setAttempt((n) => n + 1)}>
            {tr('Try again')}
          </button>
        </div>
      </main>
    );
  }

  if (!memberships) {
    return (
      <main className="page-narrow py-10">
        <LoadingBlock label={tr('Loading your workspace…')} />
      </main>
    );
  }

  const usable = memberships.filter((m) => m.status === 'ACTIVE');
  const chosenId = getActiveWorkspaceId();
  // Keep the workspace the person last switched to; only fall back when it is
  // no longer theirs.
  const active =
    usable.find((m) => m.workspace.id === chosenId) ?? usable.find((m) => m.workspace.provider) ?? usable[0];

  if (!active) {
    return (
      <main className="page-narrow py-16">
        <div className="empty-state">
          <p className="card-title">{tr('Finish setting up your business')}</p>
          <p className="mt-1.5 text-sm text-ink-500">{tr('It takes about 5 minutes. Then clients can find you.')}</p>
          <Link href="/provider/onboarding" className="btn-primary mt-5">
            {tr('Continue setup')}
          </Link>
        </div>
      </main>
    );
  }

  return (
    <WorkspaceFrame workspace={active.workspace} memberships={memberships}>
      {children}
    </WorkspaceFrame>
  );
}
