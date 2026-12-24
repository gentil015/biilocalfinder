'use client';

import { useI18n } from '@/components/locale-provider';
import { use, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { providerOnboardingApi, workspacesApi, type Workspace, type WorkspaceMembershipSummary } from '@/lib/api';
import { onboardingStepPath } from '@/lib/onboarding';
import { WorkspaceFrame } from '@/components/workspace-frame';
import { LoadingBlock } from '@/components/ui/page';

// The shared dashboard foundation (spec §6): one shell, type-specific nav
// swapped in underneath it — never four separate apps. Every workspace
// page under /dashboard/[workspaceId] renders inside this.
export default function WorkspaceDashboardLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ workspaceId: string }>;
}) {
  const { translateMessage: tr } = useI18n();
  const { workspaceId } = use(params);
  const router = useRouter();
  const [memberships, setMemberships] = useState<WorkspaceMembershipSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  // 'checking' → 'complete' once the active workspace's owner has finished
  // onboarding; a provider mid-setup is bounced to the right step of the
  // wizard before any dashboard surface renders (same rule as
  // /provider/dashboard) — a workspace whose owner never finished setup
  // would otherwise let the provider browse half-broken pages forever.
  const [onboardingCheck, setOnboardingCheck] = useState<'checking' | 'complete'>('checking');

  useEffect(() => {
    setError(null);
    workspacesApi
      .listMine()
      .then(setMemberships)
      .catch(() => setError("Couldn't load your workspaces"));
  }, [workspaceId]);

  // Gate the whole workspace on completion of onboarding. The provider row is
  // the single source of truth (the workspace's own onboardingStep is a
  // mirrored copy), so this reads the same endpoint the wizard itself uses.
  // Non-provider members (MANAGER/MEMBER) have no provider row of their own —
  // getState() throws for them and the catch lets them through.
  useEffect(() => {
    if (!memberships) return;
    const active = memberships.find((m) => m.workspace.id === workspaceId && m.status === 'ACTIVE');
    if (!active) {
      setOnboardingCheck('complete');
      return;
    }
    providerOnboardingApi
      .getState()
      .then((state) => {
        if (state.onboardingStep !== 'COMPLETED') {
          router.replace(onboardingStepPath(state.onboardingStep));
          return;
        }
        setOnboardingCheck('complete');
      })
      .catch(() => setOnboardingCheck('complete'));
  }, [memberships, workspaceId, router]);

  if (error) {
    return (
      <main className="page-narrow py-10">
        <div className="alert alert-error">{error}</div>
      </main>
    );
  }

  if (!memberships) {
    return (
      <main className="page-narrow py-10">
        <LoadingBlock label="Loading your workspaces…" />
      </main>
    );
  }

  if (onboardingCheck !== 'complete') {
    return (
      <main className="page-narrow py-10">
        <LoadingBlock label="Checking your setup progress…" />
      </main>
    );
  }

  const active = memberships.find((m) => m.workspace.id === workspaceId && m.status === 'ACTIVE');

  if (!active) {
    // Not an ACTIVE member of this workspace (or it doesn't exist, or
    // their invite is still pending) — never trust the URL; the backend
    // re-checks this on every API call regardless
    // (WorkspaceMembershipGuard), this just avoids rendering a dead shell.
    const firstActive = memberships.find((m) => m.status === 'ACTIVE');
    return (
      <main className="page-narrow py-16">
        <div className="empty-state">
          <p className="text-sm font-semibold text-ink-900">{tr('You don’t have access to that workspace')}</p>
          <p className="mt-1.5 text-sm text-ink-600">
            {tr('You may not be an active member, or the invite is still pending.')}
          </p>
          {firstActive && (
            <button
              type="button"
              className="btn-primary btn-sm mt-5"
              onClick={() => router.replace(`/dashboard/${firstActive.workspace.id}`)}
            >
              {tr('Go to')}{' '}{firstActive.workspace.name}
            </button>
          )}
        </div>
      </main>
    );
  }

  const workspace: Workspace = active.workspace;

  return (
    <WorkspaceFrame workspace={workspace} memberships={memberships}>
      {children}
    </WorkspaceFrame>
  );
}
