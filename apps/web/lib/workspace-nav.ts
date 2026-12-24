import {
  BarChart3,
  Building2,
  CalendarDays,
  Contact,
  FileText,
  Handshake,
  TrendingUp,
  CalendarCheck,
  Clock,
  CreditCard,
  Home,
  Image as ImageIcon,
  Inbox,
  MapPin,
  MessageSquare,
  Network,
  ShieldCheck,
  Star,
  UserCog,
  Users,
  Wrench,
  type LucideIcon,
} from 'lucide-react';
import type { WorkspaceMemberRole, WorkspaceType } from './api';

export interface WorkspaceNavItem {
  label: string;
  href: (workspaceId: string) => string;
  icon: LucideIcon;
  roles?: WorkspaceMemberRole[];
  /** Other paths that belong to this item, so it stays highlighted there. */
  match?: string[];
}

export interface WorkspaceNavGroup {
  title?: string;
  items: WorkspaceNavItem[];
}

const MANAGERS: WorkspaceMemberRole[] = ['OWNER', 'MANAGER'];

/** Daily work. These four are also the bottom tabs on a phone. */
export const WORKSPACE_MAIN_NAV: WorkspaceNavItem[] = [
  { label: 'Home', href: () => '/provider/dashboard', icon: Home, match: ['/dashboard'] },
  { label: 'Requests', href: () => '/provider/requests', icon: Inbox },
  { label: 'Bookings', href: () => '/bookings', icon: CalendarCheck },
  { label: 'Messages', href: () => '/messages', icon: MessageSquare },
];

const team: Partial<Record<WorkspaceType, WorkspaceNavItem[]>> = {
  TEAM: [{ label: 'Team', href: (id) => `/dashboard/${id}/members`, icon: Users }],
  BUSINESS: [
    { label: 'Staff', href: (id) => `/dashboard/${id}/members`, icon: Users },
    { label: 'Branches', href: (id) => `/dashboard/${id}/branches`, icon: Building2, roles: MANAGERS },
  ],
  AGENCY: [
    { label: 'Managed providers', href: (id) => `/dashboard/${id}/managed-providers`, icon: Network, roles: MANAGERS },
    { label: 'Team', href: (id) => `/dashboard/${id}/members`, icon: Users },
  ],
};

/**
 * One navigation for every kind of provider, in the order it is needed: daily
 * work, what clients see, then running the business. Only the team entries
 * differ by workspace type.
 */
export function workspaceNav(type: WorkspaceType, role: WorkspaceMemberRole): WorkspaceNavGroup[] {
  const groups: WorkspaceNavGroup[] = [
    { items: WORKSPACE_MAIN_NAV },
    {
      title: 'Organise the work',
      items: [
        { label: 'Calendar', href: (id) => `/dashboard/${id}/calendar`, icon: CalendarDays },
        { label: 'Customers', href: (id) => `/dashboard/${id}/customers`, icon: Contact, roles: MANAGERS },
        { label: 'Saved offers', href: (id) => `/dashboard/${id}/offers`, icon: FileText, roles: MANAGERS },
        ...(type === 'AGENCY'
          ? []
          : [{ label: 'Agency jobs', href: (id: string) => `/dashboard/${id}/agency-jobs`, icon: Handshake, roles: MANAGERS }]),
        { label: 'Monthly report', href: (id) => `/dashboard/${id}/report`, icon: TrendingUp, roles: MANAGERS },
      ],
    },
    {
      title: 'What clients see',
      items: [
        { label: 'Services & prices', href: () => '/provider/offerings', icon: Wrench, roles: MANAGERS },
        {
          label: 'Profile',
          href: () => '/provider/profile',
          icon: UserCog,
          roles: MANAGERS,
          match: ['/provider/experience', '/provider/education'],
        },
        { label: 'Photos of my work', href: () => '/provider/portfolio', icon: ImageIcon, roles: MANAGERS },
        { label: 'Reviews', href: () => '/provider/reviews', icon: Star, roles: MANAGERS },
        { label: 'Get verified', href: () => '/provider/verification', icon: ShieldCheck, roles: MANAGERS },
      ],
    },
    {
      title: 'My business',
      items: [
        { label: 'Working hours', href: () => '/provider/availability', icon: Clock, roles: MANAGERS },
        { label: 'Where I work', href: () => '/provider/service-areas', icon: MapPin, roles: MANAGERS },
        ...(team[type] ?? []),
        { label: 'Results', href: () => '/provider/analytics', icon: BarChart3, roles: MANAGERS },
        { label: 'Plan & billing', href: (id) => `/dashboard/${id}/billing`, icon: CreditCard, roles: ['OWNER'] },
      ],
    },
  ];
  return groups
    .map((group) => ({ ...group, items: group.items.filter((item) => !item.roles || item.roles.includes(role)) }))
    .filter((group) => group.items.length > 0);
}

export const WORKSPACE_TYPE_LABEL: Record<WorkspaceType, string> = {
  INDIVIDUAL: 'Individual',
  TEAM: 'Team',
  BUSINESS: 'Business',
  AGENCY: 'Agency',
};
