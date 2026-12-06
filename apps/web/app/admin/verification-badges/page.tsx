'use client';

import { useEffect, useState } from 'react';
import {
  BadgeCheck,
  Building2,
  Search,
  ShieldCheck,
  ShieldOff,
  UserRound,
  Users,
} from 'lucide-react';
import {
  adminApi,
  type AdminBadge,
  type AdminBadgeSearchPage,
  type AdminBadgeUser,
} from '@/lib/api';
import { EmptyState, LoadingBlock, PageHeader, Panel } from '@/components/ui/page';

const PAGE_SIZE = 20;

type BadgeTarget = {
  key: string;
  targetType: 'USER' | 'PROVIDER';
  targetId: string;
  targetName: string;
  mode: 'grant' | 'revoke';
};

function badgeKey(targetType: 'USER' | 'PROVIDER', id: string) {
  return `${targetType}:${id}`;
}

function BadgeState({ badge }: { badge: AdminBadge | null }) {
  if (!badge) {
    return (
      <span className="badge badge-neutral">
        <ShieldOff className="h-3 w-3" aria-hidden="true" />
        No admin badge
      </span>
    );
  }
  if (badge.status === 'ACTIVE') {
    return (
      <span className="badge badge-warning">
        <BadgeCheck className="h-3 w-3" aria-hidden="true" />
        Admin badge active
      </span>
    );
  }
  return (
    <span className="badge badge-neutral">
      <ShieldOff className="h-3 w-3" aria-hidden="true" />
      Revoked
    </span>
  );
}

export default function AdminVerificationBadgesPage() {
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<AdminBadgeSearchPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [refresh, setRefresh] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [action, setAction] = useState<BadgeTarget | null>(null);
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setPage(1);
      setSearch(searchInput.trim());
    }, 300);
    return () => window.clearTimeout(timeout);
  }, [searchInput]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    adminApi
      .searchVerificationBadges({ search, page })
      .then((result) => {
        if (!cancelled) setData(result);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Could not load verification badges');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [search, page, refresh]);

  function openAction(target: BadgeTarget) {
    setAction(target);
    setReason('');
    setError(null);
    setNotice(null);
  }

  async function submitAction() {
    if (!action) return;
    const trimmed = reason.trim();
    if (trimmed.length < 3) {
      setError('Add an internal reason of at least 3 characters.');
      return;
    }

    setSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      if (action.targetType === 'USER') {
        if (action.mode === 'grant') {
          await adminApi.grantUserBadge(action.targetId, trimmed);
        } else {
          await adminApi.revokeUserBadge(action.targetId, trimmed);
        }
      } else if (action.mode === 'grant') {
        await adminApi.grantProviderBadge(action.targetId, trimmed);
      } else {
        await adminApi.revokeProviderBadge(action.targetId, trimmed);
      }
      setNotice(
        `${action.mode === 'grant' ? 'Granted' : 'Revoked'} the admin badge for ${action.targetName}.`,
      );
      setAction(null);
      setReason('');
      setRefresh((current) => current + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update this badge');
    } finally {
      setSubmitting(false);
    }
  }

  const totalPages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1;

  return (
    <main className="page-workspace py-6 md:py-8">
      <PageHeader
        eyebrow="Admin · Trust"
        title="Verification management"
        description="Grant or revoke the admin-granted verification badge for a user or provider. Provider owners must verify their phone before a provider badge can be granted."
      />

      {error && (
        <div className="alert alert-error mb-4" role="alert">
          {error}
        </div>
      )}
      {notice && (
        <div className="alert alert-success mb-4" role="status">
          {notice}
        </div>
      )}

      <Panel className="mb-5" bodyClassName="p-4">
        <label className="relative block md:max-w-lg">
          <span className="sr-only">Search by name, email, phone, or business name</span>
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="Search name, email, phone, or business name"
            className="w-full pl-9"
          />
        </label>
      </Panel>

      <div className="mb-4 rounded-xl border border-warning-200 bg-warning-50 px-4 py-3 text-sm text-warning-800">
        <p className="font-semibold">Independent from normal verification</p>
        <p className="mt-0.5 text-warning-700">
          Revoking this badge leaves email, phone, identity, and document verification exactly as
          they are. Every grant and revocation is recorded in the audit log with the reason.
        </p>
      </div>

      {loading && <LoadingBlock label="Loading accounts…" />}

      {!loading && data?.items.length === 0 && (
        <EmptyState
          icon={Users}
          title="No accounts found"
          body="Try a different search term. You can search by user name, email, phone, or provider business name."
        />
      )}

      {!loading && data && data.items.length > 0 && (
        <Panel
          title={`${data.total.toLocaleString()} ${data.total === 1 ? 'account' : 'accounts'}`}
          description={`Page ${data.page} of ${totalPages}`}
          bodyClassName="p-0"
        >
          <ul className="divide-y divide-ink-200">
            {data.items.map((user) => (
              <UserBadgeRow key={user.id} user={user} onAction={openAction} />
            ))}
          </ul>
          {totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-ink-200 px-4 py-3">
              <button
                type="button"
                onClick={() => setPage((current) => Math.max(1, current - 1))}
                disabled={page <= 1}
                className="btn-secondary btn-sm"
              >
                Previous
              </button>
              <span className="text-sm tabular text-ink-500">
                {data.total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1}–
                {Math.min(page * PAGE_SIZE, data.total)} of {data.total}
              </span>
              <button
                type="button"
                onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
                disabled={page >= totalPages}
                className="btn-secondary btn-sm"
              >
                Next
              </button>
            </div>
          )}
        </Panel>
      )}

      {action && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink-950/50 p-4 sm:items-center">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="badge-action-title"
            className="surface-card w-full max-w-md p-5 sm:p-6"
          >
            <h2 id="badge-action-title" className="card-title">
              {action.mode === 'grant' ? 'Grant' : 'Revoke'} admin badge
            </h2>
            <p className="body-text mt-1">
              {action.targetName}
              <span className="ml-1 text-ink-400">
                · {action.targetType === 'USER' ? 'User' : 'Provider'}
              </span>
            </p>
            <label className="mt-4 block">
              <span className="mb-1.5 block text-sm font-semibold text-ink-800">
                Internal reason
              </span>
              <textarea
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                rows={4}
                maxLength={500}
                placeholder={
                  action.mode === 'grant'
                    ? 'Why does this account deserve the badge?'
                    : 'Why is the badge being removed?'
                }
                className="w-full"
              />
              <span className="mt-1 block text-xs text-ink-400">
                Stored in the audit log. Never shown on the public profile.
              </span>
            </label>
            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setAction(null)}
                disabled={submitting}
                className="btn-secondary btn-sm"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void submitAction()}
                disabled={submitting}
                className={action.mode === 'grant' ? 'btn-primary btn-sm' : 'btn-danger btn-sm'}
              >
                {submitting
                  ? 'Saving…'
                  : action.mode === 'grant'
                    ? 'Grant badge'
                    : 'Revoke badge'}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

function UserBadgeRow({
  user,
  onAction,
}: {
  user: AdminBadgeUser;
  onAction: (target: BadgeTarget) => void;
}) {
  const displayName = `${user.firstName} ${user.lastName}`.trim() || user.email;

  return (
    <li className="px-4 py-4 sm:px-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 font-semibold text-ink-900">
            <UserRound className="h-4 w-4 shrink-0 text-ink-400" aria-hidden="true" />
            <span className="truncate">{displayName}</span>
            <span className="badge badge-neutral capitalize">{user.role.toLowerCase()}</span>
          </p>
          <p className="mt-0.5 truncate text-xs text-ink-500">{user.email}</p>
          {user.phone && <p className="truncate text-xs text-ink-400">{user.phone}</p>}
          <p className="mt-2 flex flex-wrap items-center gap-1.5">
            <span className="text-2xs font-semibold uppercase tracking-wide text-ink-400">
              User badge
            </span>
            <BadgeState badge={user.adminBadge} />
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {user.adminBadge?.status === 'ACTIVE' ? (
            <button
              type="button"
              onClick={() =>
                onAction({
                  key: badgeKey('USER', user.id),
                  targetType: 'USER',
                  targetId: user.id,
                  targetName: displayName,
                  mode: 'revoke',
                })
              }
              className="btn-secondary btn-sm"
            >
              Revoke user badge
            </button>
          ) : (
            <button
              type="button"
              onClick={() =>
                onAction({
                  key: badgeKey('USER', user.id),
                  targetType: 'USER',
                  targetId: user.id,
                  targetName: displayName,
                  mode: 'grant',
                })
              }
              className="btn-primary btn-sm"
            >
              Grant user badge
            </button>
          )}
        </div>
      </div>

      {user.providers.length > 0 && (
        <ul className="mt-3 space-y-2 border-t border-ink-100 pt-3">
          {user.providers.map((provider) => (
            <li
              key={provider.id}
              className="flex flex-col gap-2 rounded-lg bg-ink-50/60 px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0">
                <p className="flex items-center gap-1.5 text-sm font-medium text-ink-800">
                  <Building2 className="h-3.5 w-3.5 shrink-0 text-ink-400" aria-hidden="true" />
                  <span className="truncate">{provider.businessName}</span>
                </p>
                <p className="mt-1 flex flex-wrap items-center gap-1.5">
                  <span className="text-2xs font-semibold uppercase tracking-wide text-ink-400">
                    Provider badge
                  </span>
                  <BadgeState badge={provider.adminBadge} />
                  <span className="text-2xs text-ink-400">
                    Normal verification: {provider.verificationStatus.toLowerCase().replace(/_/g, ' ')}
                  </span>
                  {!user.phoneVerified && (
                    <span className="badge badge-warning">Owner phone not verified</span>
                  )}
                </p>
              </div>
              <div className="flex shrink-0 items-center">
                {provider.adminBadge?.status === 'ACTIVE' ? (
                  <button
                    type="button"
                    onClick={() =>
                      onAction({
                        key: badgeKey('PROVIDER', provider.id),
                        targetType: 'PROVIDER',
                        targetId: provider.id,
                        targetName: provider.businessName,
                        mode: 'revoke',
                      })
                    }
                    className="btn-secondary btn-sm"
                  >
                    <ShieldOff className="h-3.5 w-3.5" aria-hidden="true" />
                    Revoke
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() =>
                      onAction({
                        key: badgeKey('PROVIDER', provider.id),
                        targetType: 'PROVIDER',
                        targetId: provider.id,
                        targetName: provider.businessName,
                        mode: 'grant',
                      })
                    }
                    disabled={!user.phoneVerified}
                    title={!user.phoneVerified ? 'The provider owner must verify their phone first' : undefined}
                    className="btn-primary btn-sm disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    Grant
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}
