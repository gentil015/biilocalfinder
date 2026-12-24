'use client';

import { setActiveWorkspace, type Workspace, type WorkspaceMembershipSummary } from '@/lib/api';
import { WORKSPACE_MAIN_NAV, workspaceNav, type WorkspaceNavItem } from '@/lib/workspace-nav';
import { WorkspaceShell, WorkspaceSwitcher } from '@/components/workspace-switcher';
import { useI18n } from '@/components/locale-provider';

/** The provider workspace: one shell and one navigation on every provider page. */
export function WorkspaceFrame({
  workspace,
  memberships,
  children,
}: {
  workspace: Workspace;
  memberships: WorkspaceMembershipSummary[];
  children: React.ReactNode;
}) {
  const { translateMessage: tr } = useI18n();
  const role = memberships.find((m) => m.workspace.id === workspace.id)?.role ?? 'MEMBER';
  setActiveWorkspace(workspace.id, role);

  const toShellItem = (item: WorkspaceNavItem) => ({
    label: tr(item.label),
    href: item.href(workspace.id),
    icon: item.icon,
    match: item.match,
  });

  return (
    <WorkspaceShell
      navLabel={tr('Business menu')}
      groups={workspaceNav(workspace.type, role).map((group) => ({
        title: group.title && tr(group.title),
        items: group.items.map(toShellItem),
      }))}
      tabs={WORKSPACE_MAIN_NAV.map(toShellItem)}
      identity={<WorkspaceSwitcher memberships={memberships} activeWorkspaceId={workspace.id} />}
    >
      {children}
    </WorkspaceShell>
  );
}
