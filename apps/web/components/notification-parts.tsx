'use client';

import Link from '@/components/link';
import {
  BadgeCheck, Bell, BellRing, CalendarCheck, CreditCard, Images, Lightbulb, Lock, MessageCircle, PhoneCall, ReceiptText, Sparkles, Star, type LucideIcon,
} from 'lucide-react';
import { Avatar } from '@/components/ui/avatar';

export interface NotificationItem {
  id: string;
  type: string;
  title: string;
  body: string | null;
  data: Record<string, unknown> | null;
  actionUrl?: string | null;
  actionLabel?: string | null;
  actions?: { id: string; label: string; href: string }[];
  readAt: string | null;
  archivedAt?: string | null;
  createdAt: string;
}

const ICONS: [RegExp, LucideIcon][] = [
  [/^PROVIDER_TIP|^SERVICE_INFORMATION|^PROFILE_INCOMPLETE|^FIRST_REQUEST/, Lightbulb],
  [/MESSAGE/, MessageCircle],
  [/REVIEW/, Star],
  [/^BOOKING|^JOB_|^AGENCY|^DISPUTE/, CalendarCheck],
  [/QUOTE|OFFER|SERVICE_REQUEST|DEMAND/, ReceiptText],
  [/PAYMENT|REFUND|SUBSCRIPTION/, CreditCard],
  [/VERIF|LISTING/, BadgeCheck],
  [/PASSWORD|LOGIN|SECURITY|RESTRICT|FRAUD|TRUST/, Lock],
  [/FIND_SOMEONE/, PhoneCall],
  [/HOME_REMINDER/, BellRing],
  [/NEW_WORK/, Images],
  [/DISCOVERY|MATCH|FAVORITE|ENGAGEMENT|BOOK_AGAIN|PERFORMANCE/, Sparkles],
];
const iconFor = (type: string) => ICONS.find(([pattern]) => pattern.test(type))?.[1] ?? Bell;

const text = (item: NotificationItem, key: string) => (typeof item.data?.[key] === 'string' ? (item.data[key] as string) : undefined);

/** Who the message is about, with a small sign of what it is about. */
export function NotificationFace({ item, small = false }: { item: NotificationItem; small?: boolean }) {
  const Icon = iconFor(item.type);
  const name = text(item, 'avatarName');
  const size = small ? 'h-10 w-10 text-sm' : 'h-12 w-12 text-md';
  if (!name)
    return (
      <span className={`flex shrink-0 items-center justify-center rounded-full bg-ink-100 text-ink-900 ${size}`}>
        <Icon className="h-5 w-5" aria-hidden="true" />
      </span>
    );
  return (
    <span className="relative shrink-0 self-start">
      <Avatar src={text(item, 'avatarUrl')} name={name} className={size} />
      <span className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-sun text-home-night ring-2 ring-surface">
        <Icon className="h-3 w-3" aria-hidden="true" />
      </span>
    </span>
  );
}

export function NotificationPicture({ item }: { item: NotificationItem }) {
  const src = text(item, 'imageUrl');
  if (!src) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt=""
      loading="lazy"
      decoding="async"
      onError={(event) => event.currentTarget.remove()}
      className="mt-3 aspect-[16/9] w-full max-w-sm rounded-xl object-cover"
    />
  );
}

/** Pages of this website only; the API writes full addresses for emails. */
function pathOf(href: string) {
  try {
    const url = new URL(href, 'https://x');
    return url.pathname + url.search + url.hash;
  } catch {
    return '/notifications';
  }
}

export function NotificationButtons({ item, onOpen }: { item: NotificationItem; onOpen: () => void }) {
  if (!item.actions?.length) return null;
  return (
    <div className="mt-3 flex flex-wrap gap-2">
      {item.actions.map((action, index) => (
        <Link
          key={action.id}
          href={pathOf(action.href)}
          onClick={action.id === 'fewer' ? undefined : onOpen}
          className={`btn btn-sm !px-3.5 ${index === 0 && !item.readAt ? 'btn-primary' : 'btn-secondary'}`}
        >
          {action.label}
        </Link>
      ))}
    </div>
  );
}
