'use client';

import {
  BadgeCheck,
  BarChart3,
  BellRing,
  Bot,
  Banknote,
  Bug,
  Cable,
  CreditCard,
  Flag,
  FolderTree,
  Globe,
  HandHeart,
  History,
  Home,
  MessageSquareQuote,
  PhoneCall,
  Scale,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  UserCog,
  Tag,
  Users,
} from 'lucide-react';
import { RequireAdmin } from '@/components/require-admin';
import { WorkspaceShell, type ShellNavGroup } from '@/components/workspace-switcher';

/** Everything an administrator can do, grouped by the job it belongs to. */
const ADMIN_NAV: ShellNavGroup[] = [
  { items: [{ label: 'Overview', href: '/admin', icon: Home }] },
  {
    title: 'To review',
    items: [
      { label: 'Verifications', href: '/admin/verifications', icon: ShieldCheck },
      { label: 'Provider applications', href: '/admin/provider-applications', icon: UserCog },
      { label: 'Reports', href: '/admin/reports', icon: Flag },
      { label: 'Disputes', href: '/admin/disputes', icon: Scale },
      { label: 'Past clients', href: '/admin/past-clients', icon: MessageSquareQuote },
      { label: 'Trust & safety', href: '/admin/trust-safety', icon: ShieldAlert },
    ],
  },
  {
    title: 'People',
    items: [
      { label: 'BII Promise', href: '/admin/promises', icon: HandHeart },
      { label: 'People to find', href: '/admin/find-someone', icon: PhoneCall },
      { label: 'Users & providers', href: '/admin/users', icon: Users },
      { label: 'Badges', href: '/admin/verification-badges', icon: BadgeCheck },
      { label: 'Send notification', href: '/admin/notifications', icon: BellRing },
    ],
  },
  {
    title: 'Marketplace',
    items: [
      { label: 'Categories & services', href: '/admin/categories', icon: FolderTree },
      { label: 'Price guide', href: '/admin/price-guide', icon: Banknote },
      { label: 'Plans & prices', href: '/admin/plans', icon: Tag },
      { label: 'Subscriptions & payments', href: '/admin/subscriptions', icon: CreditCard },
      { label: 'Business results', href: '/admin/business', icon: BarChart3 },
      { label: 'Countries & growth', href: '/admin/growth', icon: Globe },
    ],
  },
  {
    title: 'System',
    items: [
      { label: 'Search ranking', href: '/admin/personalization', icon: SlidersHorizontal },
      { label: 'AI', href: '/admin/ai', icon: Bot },
      { label: 'AI assistants', href: '/admin/assistants', icon: Cable },
      { label: 'Faults', href: '/admin/faults', icon: Bug },
      { label: 'Activity history', href: '/admin/audit-logs', icon: History },
    ],
  },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <RequireAdmin>
      <WorkspaceShell
        navLabel="Admin menu"
        groups={ADMIN_NAV}
        identity={<p className="truncate text-sm font-semibold text-ink-950">BII LocalFinder Admin</p>}
      >
        {children}
      </WorkspaceShell>
    </RequireAdmin>
  );
}
