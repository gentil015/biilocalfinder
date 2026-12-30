'use client';

import Link from '@/components/link';
import { usePathname, useRouter } from 'next/navigation';
import { Check, ChevronDown, LogOut, Menu, HelpCircle, Loader2, Mail, Settings, Store, type LucideIcon } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  ApiError,
  setActiveWorkspace,
  workspacesApi,
  type WorkspaceMembershipSummary,
} from '@/lib/api';
import { WORKSPACE_TYPE_LABEL } from '@/lib/workspace-nav';
import { BrandMark } from '@/components/brand-mark';
import { useAuth } from '@/components/auth-provider';
import { NotificationBell } from '@/components/notification-bell';
import { ThemeToggle } from '@/components/theme-toggle';
import { useI18n } from '@/components/locale-provider';
import { Avatar } from '@/components/ui/avatar';
import { Sheet } from '@/components/ui/sheet';

// spec §1: "A user may own or belong to multiple workspaces and switch
// between them without creating multiple login accounts." Today that's
// usually a list of one (see docs/WORKSPACES.md — owning a second,
// independent workspace is Phase 3), but this renders correctly the
// moment a user has more, and already handles being a MEMBER/MANAGER of
// a workspace they don't own.
export function WorkspaceSwitcher({
  memberships,
  activeWorkspaceId,
  inverted = false,
}: {
  memberships: WorkspaceMembershipSummary[];
  activeWorkspaceId: string;
  inverted?: boolean;
}) {
  const { translateMessage: tr, t } = useI18n();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [acceptingId, setAcceptingId] = useState<string | null>(null);
  const [inviteError, setInviteError] = useState<string | null>(null);
  const active = memberships.find((m) => m.workspace.id === activeWorkspaceId);
  const switchable = memberships.filter((m) => m.status === 'ACTIVE');
  // A user who already belongs to a workspace still needs somewhere to see
  // and accept an invitation to another one — the dashboard entry page
  // redirects straight into their active workspace, so without this the
  // invitation would only ever be discoverable from the email.
  const pending = memberships.filter((m) => m.status === 'INVITED');

  async function accept(m: WorkspaceMembershipSummary) {
    setAcceptingId(m.membershipId);
    setInviteError(null);
    try {
      await workspacesApi.acceptInvite(m.workspace.id, m.membershipId);
      setActiveWorkspace(m.workspace.id, m.role);
      setOpen(false);
      router.push(`/dashboard/${m.workspace.id}`);
      router.refresh();
    } catch (err) {
      setInviteError(err instanceof ApiError ? err.message : 'Could not accept this invitation');
    } finally {
      setAcceptingId(null);
    }
  }

  // Close on outside click / Escape so the menu behaves like a menu.
  useEffect(() => {
    if (!open) return;
    const close = () => setOpen(false);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    window.addEventListener('click', close);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('click', close);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (!active) return null;

  const identity = (
    <>
      <WorkspaceAvatar name={active.workspace.name} />
      <div className="min-w-0 flex-1 text-left">
        <p className={`truncate text-sm font-semibold ${inverted ? 'text-white' : 'text-ink-950'}`}>
          {active.workspace.name}
        </p>
        <p className={`truncate text-xs font-medium ${inverted ? 'text-white/45' : 'text-ink-600'}`}>
          {tr(WORKSPACE_TYPE_LABEL[active.workspace.type])}
        </p>
      </div>
    </>
  );

  if (switchable.length <= 1 && pending.length === 0) {
    return <div className="flex min-w-0 items-center gap-2.5">{identity}</div>;
  }

  return (
    <div className="relative" onClick={(e) => e.stopPropagation()}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="listbox"
        className={`flex min-w-0 items-center gap-2.5 rounded-lg px-1.5 py-1.5 ${
          inverted ? 'hover:bg-white/10' : 'hover:bg-ink-100'
        }`}
      >
        {identity}
        {pending.length > 0 && (
          <span
            className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-warning-100 px-1.5 text-xs font-semibold text-warning-800"
            aria-label={t('workspace.pendingInvitations', { count: pending.length })}
          >
            {pending.length}
          </span>
        )}
        <ChevronDown
          className={`h-4 w-4 shrink-0 ${inverted ? 'text-white/40' : 'text-ink-400'}`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label={tr('Switch workspace')}
          className="animate-scale-in absolute left-0 z-50 mt-1.5 w-72 origin-top-left overflow-hidden rounded-lg border border-ink-200 bg-surface p-1.5 shadow-xl"
        >
          <p className="label px-2.5 py-2 flex items-center gap-1.5">
            {tr('Switch workspace')}
            <HelpCircle className="h-3.5 w-3.5" aria-label={tr('Switch between workspaces you own or belong to')} />
          </p>
          {switchable.map((m) => (
            <button
              key={m.workspace.id}
              type="button"
              role="option"
              aria-selected={m.workspace.id === activeWorkspaceId}
              onClick={() => {
                setOpen(false);
                setActiveWorkspace(m.workspace.id, m.role);
                router.push(`/dashboard/${m.workspace.id}`);
              }}
              className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left hover:bg-ink-50 ${
                m.workspace.id === activeWorkspaceId ? 'bg-brand-50' : ''
              }`}
            >
              <WorkspaceAvatar name={m.workspace.name} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-ink-900">{m.workspace.name}</p>
                <p className="text-xs text-ink-600">
                  {tr(WORKSPACE_TYPE_LABEL[m.workspace.type])} · {tr(m.role.toLowerCase())}
                </p>
              </div>
              {m.workspace.id === activeWorkspaceId && (
                <Check className="h-4 w-4 shrink-0 text-brand-600" aria-hidden="true" />
              )}
            </button>
          ))}

          {pending.length > 0 && (
            <>
              <p className="label mt-1.5 border-t border-ink-200 px-2.5 pb-1 pt-3">
                {tr('Pending invitations')}
              </p>
              {inviteError && (
                <p className="mx-2.5 mb-1 rounded-lg bg-danger-50 px-2 py-1.5 text-xs font-semibold text-danger-700" role="alert">
                  {tr(inviteError)}
                </p>
              )}
              {pending.map((m) => (
                <div
                  key={m.membershipId}
                  className="flex items-center gap-2.5 rounded-lg px-2.5 py-2"
                >
                  <WorkspaceAvatar name={m.workspace.name} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-ink-900">{m.workspace.name}</p>
                    <p className="text-xs text-ink-600">
                      {tr(WORKSPACE_TYPE_LABEL[m.workspace.type])} ·{' '}
                      {t('workspace.invitedAs', { role: tr(m.role.toLowerCase()) })}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void accept(m)}
                    disabled={acceptingId === m.membershipId}
                    className="btn-primary btn-sm shrink-0"
                  >
                    {acceptingId === m.membershipId ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    {acceptingId === m.membershipId ? tr('Joining…') : tr('Accept')}
                  </button>
                </div>
              ))}
            </>
          )}
        </div>
      )}
    </div>
  );
}

function WorkspaceAvatar({ name }: { name: string }) {
  return <Avatar name={name} className="h-9 w-9 text-sm" />;
}

export interface ShellNavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  /** Other path prefixes that belong to this item. */
  match?: string[];
}

export interface ShellNavGroup {
  title?: string;
  items: ShellNavItem[];
}

function isActive(pathname: string, item: ShellNavItem) {
  return [item.href, ...(item.match ?? [])].some((path) => pathname === path || pathname.startsWith(`${path}/`));
}

/**
 * The frame around every provider and admin page: a grouped sidebar on large
 * screens; on phones a slim top bar, bottom tabs for daily work and a menu
 * sheet for everything else.
 */
export function WorkspaceShell({
  groups,
  tabs,
  navLabel,
  identity,
  children,
}: {
  groups: ShellNavGroup[];
  /** Up to four destinations for the phone tab bar; "Menu" is added last. */
  tabs?: ShellNavItem[];
  navLabel: string;
  identity: React.ReactNode;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const { logout } = useAuth();
  const { translateMessage: tr } = useI18n();
  const [navOpen, setNavOpen] = useState(false);

  // The most specific match wins, so /admin/users/1 highlights Users, not Home.
  const activeHref = groups
    .flatMap((group) => group.items)
    .filter((item) => isActive(pathname, item))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;

  useEffect(() => {
    setNavOpen(false);
  }, [pathname]);

  const rowClass =
    'flex min-h-11 w-full items-center gap-3 rounded-full px-3.5 text-md font-medium transition-colors lg:min-h-9 lg:text-sm';

  // The open page is one of those behind the Menu tab.
  const inMenu = !!activeHref && !tabs?.some((tab) => tab.href === activeHref);

  const navList = (
    <nav aria-label={navLabel} className="space-y-4">
      {groups.map((group, index) => (
        <div key={group.title ?? index}>
          {group.title && <p className="mb-1 px-3 text-sm font-medium text-ink-600">{group.title}</p>}
          <ul className="space-y-0.5">
            {group.items.map((item) => {
              const active = item.href === activeHref;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={active ? 'page' : undefined}
                    className={`${rowClass} ${
                      active
                        ? 'bg-brand-700 font-semibold text-white dark:text-home-night'
                        : 'text-ink-700 hover:bg-ink-100 hover:text-ink-950'
                    }`}
                  >
                    <item.icon
                      className={`h-4 w-4 shrink-0 ${active ? '' : 'text-ink-400'}`}
                      aria-hidden="true"
                    />
                    <span className="truncate">{item.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );

  const quietRow = `${rowClass} text-ink-700 hover:bg-ink-100 hover:text-ink-950`;
  const shellFooter = (
    <div className="space-y-0.5 border-t border-ink-200 pt-3">
      <Link href="/account" className={quietRow}>
        <Settings className="h-4 w-4 text-ink-400" aria-hidden="true" />
        {tr('Account & settings')}
      </Link>
      <Link href="/assistant" className={quietRow}>
        <HelpCircle className="h-4 w-4 text-ink-400" aria-hidden="true" />
        {tr('Help')}
      </Link>
      <Link href="/" className={quietRow}>
        <Store className="h-4 w-4 text-ink-400" aria-hidden="true" />
        {tr('View marketplace')}
      </Link>
      <div className="flex items-center gap-1">
        <button type="button" onClick={() => void logout()} className={quietRow}>
          <LogOut className="h-4 w-4 text-ink-400" aria-hidden="true" />
          {tr('Log out')}
        </button>
        <ThemeToggle className="shrink-0" />
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-canvas lg:flex">
      <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-ink-200 bg-surface pl-4 pr-2 lg:hidden">
        <div className="min-w-0 flex-1">{identity}</div>
        <NotificationBell />
        {!tabs && (
          <button
            type="button"
            onClick={() => setNavOpen(true)}
            aria-label={tr('Open menu')}
            aria-expanded={navOpen}
            className="icon-btn"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>
        )}
      </header>

      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-ink-200 bg-surface p-3 lg:flex">
        <div className="mb-3 flex items-center justify-between gap-1 pl-1">
          <BrandMark />
          <NotificationBell align="left" />
        </div>
        <div className="mb-4 min-w-0 border-b border-ink-200 pb-4">{identity}</div>
        <div className="min-h-0 flex-1 overflow-y-auto pb-3">{navList}</div>
        {shellFooter}
      </aside>

      <div className={`min-w-0 flex-1 ${tabs ? 'pb-[calc(4.5rem+env(safe-area-inset-bottom))] lg:pb-0' : ''}`}>
        {children}
      </div>

      {tabs && (
        <nav
          aria-label={tr('Main')}
          className="fixed inset-x-0 bottom-0 z-30 flex border-t border-ink-200 bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden"
        >
          {tabs.map((tab) => (
            <TabLink key={tab.href} href={tab.href} label={tab.label} icon={tab.icon} active={tab.href === activeHref} />
          ))}
          <button
            type="button"
            onClick={() => setNavOpen(true)}
            aria-expanded={navOpen}
            className={tabClass(inMenu)}
          >
            <span className={tabIconClass(inMenu)}>
              <Menu className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
            </span>
            <TabWords>{tr('Menu')}</TabWords>
          </button>
        </nav>
      )}

      {navOpen && (
        <Sheet title={tr('Menu')} onClose={() => setNavOpen(false)} className="lg:hidden">
          <div className="-mx-2 -mt-2">
            {navList}
            <div className="mt-4">{shellFooter}</div>
          </div>
        </Sheet>
      )}
    </div>
  );
}

export function tabClass(active: boolean) {
  return `relative flex min-h-[3.75rem] min-w-0 flex-1 flex-col items-center justify-center gap-0.5 px-1 text-2xs font-medium transition-colors ${
    active ? 'font-semibold text-ink-950' : 'text-ink-600'
  }`;
}

const tabIconClass = (active: boolean) =>
  `flex h-7 w-12 items-center justify-center rounded-full transition-colors ${active ? 'bg-brand-700 text-white dark:text-home-night' : ''}`;

/** Two short lines when needed, so no word of the menu is cut. */
function TabWords({ children }: { children: string }) {
  return <span className="line-clamp-2 max-w-full text-center leading-[0.8rem]">{children}</span>;
}

export function TabLink({
  href,
  label,
  icon: Icon,
  active,
}: {
  href: string;
  label: string;
  icon: LucideIcon;
  active: boolean;
}) {
  return (
    <Link href={href} aria-current={active ? 'page' : undefined} className={tabClass(active)}>
      <span className={tabIconClass(active)}>
        <Icon className="h-5 w-5" strokeWidth={active ? 2.25 : 1.75} aria-hidden="true" />
      </span>
      <TabWords>{label}</TabWords>
    </Link>
  );
}
