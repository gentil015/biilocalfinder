'use client';

import type { LucideIcon } from 'lucide-react';
import { useI18n } from '@/components/locale-provider';
import { BackButton } from '@/components/back-button';

/** The top of every in-app screen: what this is, one line of help, the action. */
export function PageHeader({
  title,
  description,
  actions,
  back,
}: {
  /** Kept for callers; a page now has one title, not two. */
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: React.ReactNode;
  back?: { href: string; label: string };
}) {
  const { translateMessage: tr } = useI18n();
  return (
    <header className="mb-6 md:mb-8">
      {back && <BackButton variant="link" fallbackHref={back.href} label={tr(back.label)} className="mb-1" />}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="page-title">{tr(title)}</h1>
          {description && <p className="body-text mt-1.5 max-w-2xl">{tr(description)}</p>}
        </div>
        {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </header>
  );
}

export function StatCard({
  icon: Icon,
  label,
  value,
  sub,
  tone = 'neutral',
}: {
  icon?: LucideIcon;
  label: string;
  value: string;
  sub?: string;
  tone?: 'neutral' | 'brand' | 'success' | 'warning';
}) {
  const { translateMessage: tr } = useI18n();
  const valueTone = { neutral: '', brand: '!text-brand-700', success: '!text-success-700', warning: '!text-warning-700' }[tone];
  return (
    <div className="bg-surface px-4 py-3.5 sm:px-5">
      <p className="stat-label flex items-center gap-1.5">
        {Icon && <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
        {tr(label)}
      </p>
      <p className={`stat-value mt-1 ${valueTone}`}>{value}</p>
      {sub && <p className="meta-text mt-0.5">{tr(sub)}</p>}
    </div>
  );
}

export function Panel({
  title,
  description,
  actions,
  children,
  className = '',
  bodyClassName = 'p-4 sm:p-5',
}: {
  title?: string;
  description?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  const { translateMessage: tr } = useI18n();
  return (
    <section className={`surface-card ${className}`}>
      {(title || actions) && (
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-ink-200 px-4 py-3 sm:px-5">
          <div className="min-w-0">
            {title && <h2 className="card-title">{tr(title)}</h2>}
            {description && <p className="mt-0.5 text-sm text-ink-600">{tr(description)}</p>}
          </div>
          {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
        </div>
      )}
      <div className={bodyClassName}>{children}</div>
    </section>
  );
}

/**
 * Nothing here yet: say so, say why, offer the next step.
 */
export function EmptyState({
  title,
  body,
  action,
  className = '',
}: {
  icon?: LucideIcon;
  title: string;
  body?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  const { translateMessage: tr } = useI18n();
  return (
    <div className={`empty-state relative overflow-hidden ${className}`}>
      <span className="mb-3 block h-24 w-24 sm:absolute sm:right-6 sm:top-1/2 sm:mb-0 sm:h-32 sm:w-32 sm:-translate-y-1/2" aria-hidden="true">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/images/trades/other.webp" alt="" width={420} height={420} loading="lazy" className="h-full w-full object-contain" />
      </span>
      <p className="card-title sm:pr-36">{tr(title)}</p>
      {body && <p className="body-text mt-1.5 max-w-md sm:pr-24">{tr(body)}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

/** Something failed. Always names what, and always offers another try. */
export function ErrorState({ title, body, onRetry, className = '' }: { title: string; body?: string; onRetry?: () => void; className?: string }) {
  const { translateMessage: tr } = useI18n();
  return (
    <div className={`alert alert-error flex-col sm:flex-row sm:items-center ${className}`} role="alert">
      <div className="min-w-0 flex-1">
        <p className="font-semibold">{tr(title)}</p>
        {body && <p className="mt-0.5 text-sm">{tr(body)}</p>}
      </div>
      {onRetry && (
        <button type="button" onClick={onRetry} className="btn-secondary btn-sm shrink-0">
          {tr('Try again')}
        </button>
      )}
    </div>
  );
}

export function Skeleton({ className = '' }: { className?: string }) {
  return <div aria-hidden="true" className={`skeleton ${className}`} />;
}

/** A page still loading: the outline of a list, so content lands without a jump. */
export function LoadingBlock({ label = 'Loading…' }: { label?: string }) {
  const { translateMessage: tr } = useI18n();
  return (
    <div role="status" className="space-y-3 py-2">
      <span className="sr-only">{tr(label)}</span>
      {[0, 1, 2].map((row) => (
        <div key={row} aria-hidden="true" className="surface-card flex items-center gap-4 p-4">
          <div className="skeleton h-10 w-10 shrink-0" />
          <div className="flex-1 space-y-2">
            <div className="skeleton h-4 w-2/5" />
            <div className="skeleton h-3 w-3/5" />
          </div>
        </div>
      ))}
    </div>
  );
}
