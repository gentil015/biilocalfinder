'use client';

import { useI18n } from '@/components/locale-provider';
import Link from '@/components/link';
import { use, useEffect, useState } from 'react';
import { UserPlus } from 'lucide-react';
import {
  ApiError,
  workspacesApi,
  type WorkspaceInvitation,
  type WorkspaceMember,
  type WorkspaceMemberRole,
} from '@/lib/api';
import { businessApi, type Branch } from '@/lib/business-api';
import { LimitLine, useBusinessRules } from '@/components/business/use-business';
import { DataTable } from '@/components/ui/data-table';
import { StatusBadge } from '@/components/status-badge';
import { LoadingBlock, PageHeader, Panel } from '@/components/ui/page';
import { useConfirm } from '@/components/ui/confirm-dialog';

export default function WorkspaceMembersPage({ params }: { params: Promise<{ workspaceId: string }> }) {
  const { translateMessage: tr, formats } = useI18n();
  const { workspaceId } = use(params);
  const { confirm, dialog } = useConfirm();
  const [members, setMembers] = useState<WorkspaceMember[] | null>(null);
  const [invitations, setInvitations] = useState<WorkspaceInvitation[]>([]);
  const [role, setRole] = useState<WorkspaceMemberRole>('MEMBER');
  const [email, setEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<'MANAGER' | 'MEMBER'>('MEMBER');
  const [inviting, setInviting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const rules = useBusinessRules(workspaceId);
  const [branches, setBranches] = useState<Branch[]>([]);
  const canManage = role === 'OWNER' || role === 'MANAGER';
  const hasBranches = canManage && rules.data?.type === 'BUSINESS';
  useEffect(() => {
    if (hasBranches) businessApi.branches(workspaceId).then(setBranches).catch(() => setBranches([]));
  }, [hasBranches, workspaceId]);

  async function moveToBranch(membershipId: string, branchId: string) {
    setBusyId(membershipId);
    setError(null);
    try {
      await businessApi.setMemberBranch(workspaceId, membershipId, branchId || null);
      setMembers((prev) => prev!.map((m) => (m.id === membershipId ? { ...m, branchId: branchId || null } : m)));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not change the branch');
    } finally {
      setBusyId(null);
    }
  }
  const isOwner = role === 'OWNER';

  useEffect(() => {
    let cancelled = false;

    async function load() {
      const memberships = await workspacesApi.listMine();
      const active = memberships.find((m) => m.workspace.id === workspaceId);
      const nextRole = active?.role ?? 'MEMBER';
      const [memberList, invitationList] = await Promise.all([
        workspacesApi.listMembers(workspaceId),
        nextRole === 'MEMBER'
          ? Promise.resolve([] as WorkspaceInvitation[])
          : workspacesApi.listInvitations(workspaceId).catch(() => [] as WorkspaceInvitation[]),
      ]);
      if (cancelled) return;
      setRole(nextRole);
      setMembers(memberList);
      setInvitations(invitationList);
    }

    load().catch(() => {
      if (!cancelled) {
        setMembers([]);
        setError('Could not load this workspace’s members. Reload the page to try again.');
      }
    });

    return () => {
      cancelled = true;
    };
  }, [workspaceId]);

  async function reloadLists() {
    const [memberList, invitationList] = await Promise.all([
      workspacesApi.listMembers(workspaceId),
      canManage
        ? workspacesApi.listInvitations(workspaceId).catch(() => [] as WorkspaceInvitation[])
        : Promise.resolve([] as WorkspaceInvitation[]),
    ]);
    setMembers(memberList);
    setInvitations(invitationList);
    void rules.reload();
  }

  async function invite(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setInviting(true);
    try {
      await workspacesApi.inviteMember(workspaceId, { email, role: inviteRole });
      setEmail('');
      await reloadLists();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not send the invite');
    } finally {
      setInviting(false);
    }
  }

  async function changeRole(membershipId: string, newRole: 'MANAGER' | 'MEMBER') {
    setBusyId(membershipId);
    setError(null);
    try {
      const updated = await workspacesApi.updateMemberRole(workspaceId, membershipId, newRole);
      setMembers((prev) => prev!.map((m) => (m.id === membershipId ? { ...m, role: updated.role } : m)));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not update the role');
    } finally {
      setBusyId(null);
    }
  }

  async function remove(membershipId: string) {
    setBusyId(membershipId);
    setError(null);
    try {
      await workspacesApi.removeMember(workspaceId, membershipId);
      // Removing a pending member also revokes their invitation server-side;
      // reload both lists so a now-revoked invite can't linger in the
      // "pending email invitations" panel.
      await reloadLists();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not remove this member');
    } finally {
      setBusyId(null);
    }
  }

  async function revokeInvitation(invitationId: string) {
    setBusyId(invitationId);
    setError(null);
    try {
      await workspacesApi.revokeInvitation(workspaceId, invitationId);
      await reloadLists();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not revoke this invitation');
    } finally {
      setBusyId(null);
    }
  }

  async function transfer(membershipId: string, name: string) {
    const ok = await confirm({
      title: `Make ${name} the owner?`,
      body: 'You will become a manager and lose owner-only controls. This can only be undone by the new owner.',
      confirmLabel: 'Transfer ownership',
      destructive: true,
    });
    if (!ok) return;
    setBusyId(membershipId);
    setError(null);
    try {
      await workspacesApi.transferOwnership(workspaceId, membershipId);
      setMembers((prev) =>
        prev!.map((m) =>
          m.id === membershipId
            ? { ...m, role: 'OWNER' }
            : m.role === 'OWNER'
              ? { ...m, role: 'MANAGER' }
              : m,
        ),
      );
      setRole('MANAGER');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not transfer ownership');
    } finally {
      setBusyId(null);
    }
  }

  if (!members) return <LoadingBlock label="Loading your roster…" />;

  const memberEmails = new Set(
    members.filter((m) => m.status === 'INVITED').map((m) => (m.invitedEmail ?? m.user.email).toLowerCase()),
  );
  const pendingEmailInvites = invitations.filter((i) => !memberEmails.has(i.email.toLowerCase()));

  return (
    <>
      <PageHeader
        title="Team"
        description="People who can use this dashboard. Only the owner can change roles."
        actions={
          <Link href={`/dashboard/${workspaceId}/audit`} className="btn-secondary btn-sm">
            {tr('Activity history')}
          </Link>
        }
      />

      {error && (
        <p className="error-text mb-4" role="alert">
          {error}
        </p>
      )}

      {canManage && (
        <Panel title="Invite someone" className="mb-6">
          <form onSubmit={invite} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_11rem_auto] sm:items-end">
              <div className="field">
                <label className="label" htmlFor="invite-email">
                  {tr('Their email')}
                </label>
                <input
                  id="invite-email"
                  type="email"
                  required
                  placeholder="name@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              <div className="field">
                <label className="label" htmlFor="invite-role">
                  {tr('Role')}
                </label>
                <select
                  id="invite-role"
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value as 'MANAGER' | 'MEMBER')}
                >
                  <option value="MEMBER">{tr('Member')}</option>
                  <option value="MANAGER">{tr('Manager')}</option>
                </select>
              </div>
              <button type="submit" disabled={inviting || rules.full('max_team_members')} className="btn-primary">
                <UserPlus className="h-4 w-4" aria-hidden="true" />
                {inviting ? tr('Inviting…') : tr('Send invite')}
              </button>
            </div>
            <LimitLine workspaceId={workspaceId} rules={rules} feature="max_team_members" />
            <p className="hint">
              {tr('They’ll get an email with a secure link. If they don’t have an account yet, they can create one with this email address and the invite will still work.')}
            </p>
          </form>
        </Panel>
      )}

      {canManage && pendingEmailInvites.length > 0 && (
        <Panel title="Pending email invitations" className="mb-6" bodyClassName="p-0">
          <ul className="divide-y divide-ink-200">
            {pendingEmailInvites.map((invitation) => (
              <li key={invitation.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
                
                <div className="min-w-0 flex-1">
                  <p className="wrap-anywhere font-semibold text-ink-950">{invitation.email}</p>
                  <p className="mt-0.5 text-sm text-ink-600">
                    {tr('Invited as')}{' '}{invitation.role.toLowerCase()}{' '}{tr('· expires')}{' '}
                    {formats.date(invitation.expiresAt)}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busyId === invitation.id}
                  onClick={() => void revokeInvitation(invitation.id)}
                  className="btn-secondary btn-sm shrink-0"
                >
                  {tr('Revoke')}
                </button>
              </li>
            ))}
          </ul>
        </Panel>
      )}

      <DataTable
        label="Team"
        rows={members}
        rowKey={(m) => m.id}
        empty={{ title: 'Nobody else here yet', body: 'Invite someone to help you answer requests and bookings.' }}
        columns={[
          {
            header: 'Person',
            primary: true,
            cell: (m) => (
              <>
                <span className="block font-semibold text-ink-950">{m.user.firstName} {m.user.lastName}</span>
                <span className="wrap-anywhere block text-sm font-normal text-ink-600">{m.user.email}</span>
              </>
            ),
          },
          {
            header: 'Role',
            cell: (m) =>
              m.role === 'OWNER' || !isOwner ? (
                tr(m.role.charAt(0) + m.role.slice(1).toLowerCase())
              ) : (
                <select
                  value={m.role}
                  disabled={busyId === m.id}
                  onChange={(e) => changeRole(m.id, e.target.value as 'MANAGER' | 'MEMBER')}
                  aria-label={`${tr('Role')}: ${m.user.firstName} ${m.user.lastName}`}
                  className="!w-auto"
                >
                  <option value="MEMBER">{tr('Member')}</option>
                  <option value="MANAGER">{tr('Manager')}</option>
                </select>
              ),
          },
          ...(branches.length > 0
            ? [
                {
                  header: 'Branch',
                  cell: (m: WorkspaceMember) =>
                    m.status !== 'ACTIVE' ? null : (
                      <select value={m.branchId ?? ''} disabled={busyId === m.id} onChange={(e) => void moveToBranch(m.id, e.target.value)} aria-label={`${tr('Branch')}: ${m.user.firstName} ${m.user.lastName}`} className="!w-auto">
                        <option value="">{tr('No branch')}</option>
                        {branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}
                      </select>
                    ),
                },
              ]
            : []),
          { header: 'Status', cell: (m) => <StatusBadge status={m.status} /> },
          {
            header: 'Actions',
            actions: true,
            cell: (m) =>
              m.role === 'OWNER' || !(canManage || isOwner) ? null : (
                <>
                  {isOwner && m.status === 'ACTIVE' && (
                    <button type="button" disabled={busyId === m.id} onClick={() => void transfer(m.id, `${m.user.firstName} ${m.user.lastName}`.trim())} className="btn-secondary btn-sm">
                      {tr('Make owner')}
                    </button>
                  )}
                  {canManage && (
                    <button type="button" disabled={busyId === m.id} onClick={() => remove(m.id)} aria-label={`${tr('Remove')} ${m.user.firstName} ${m.user.lastName}`} className="btn-ghost btn-sm !text-danger-700">
                      {tr('Remove')}
                    </button>
                  )}
                </>
              ),
          },
        ]}
      />
      {dialog}
    </>
  );
}
