'use client';

import { useI18n } from '@/components/locale-provider';
import type { MessageKey } from '@/lib/locales';

/**
 * One status, one tone, everywhere. Amber: someone has to act. Green: done
 * well. Red: stopped. Grey: over and quiet. The word always carries the
 * meaning; colour only helps.
 */
const STYLES: Record<string, string> = {
  // New, awaiting a first response.
  OPEN: 'bg-info-50 text-info-700',
  // A quote is on the table and the ball is in the other court.
  QUOTED: 'bg-warning-50 text-warning-800',
  NEGOTIATING: 'bg-warning-50 text-warning-800',
  PENDING: 'bg-warning-50 text-warning-800',
  // Committed and active.
  ACCEPTED: 'bg-brand-50 text-brand-700',
  BOOKED: 'bg-brand-50 text-brand-700',
  CONFIRMED: 'bg-brand-50 text-brand-700',
  IN_PROGRESS: 'bg-brand-100 text-brand-900',
  // Finished successfully.
  COMPLETED: 'bg-success-50 text-success-700',
  SUCCEEDED: 'bg-success-50 text-success-700',
  // Terminal negatives.
  CANCELLED: 'bg-danger-50 text-danger-700',
  FAILED: 'bg-danger-50 text-danger-700',
  REJECTED: 'bg-danger-50 text-danger-700',
  DISPUTED: 'bg-danger-50 text-danger-700',
  // Quiet / historical.
  EXPIRED: 'bg-ink-100 text-ink-600',
  SUPERSEDED: 'bg-ink-100 text-ink-600',
  DRAFT: 'bg-ink-100 text-ink-600',
  ARCHIVED: 'bg-ink-100 text-ink-600',
  // Admin review states.
  APPROVED: 'bg-success-50 text-success-700',
  FLAGGED: 'bg-danger-50 text-danger-700',
  // Moderation queues (verification, dispute, report). These live in tables
  // where a dozen rows share the screen, so they can't fall through to the
  // neutral default — a "verified" row that reads grey reads as unreviewed.
  UNVERIFIED: 'bg-ink-100 text-ink-600',
  VERIFIED: 'bg-success-50 text-success-700',
  SUSPENDED: 'bg-danger-50 text-danger-700',
  RESPONDED: 'bg-info-50 text-info-700',
  UNDER_REVIEW: 'bg-brand-50 text-brand-700',
  DISMISSED: 'bg-ink-100 text-ink-600',
  // Workspace membership / subscription lifecycle.
  ACTIVE: 'bg-success-50 text-success-700',
  INVITED: 'bg-warning-50 text-warning-800',
  REMOVED: 'bg-ink-100 text-ink-600',
  PAST_DUE: 'bg-danger-50 text-danger-700',
  TRIALING: 'bg-info-50 text-info-700',
};

// Enum → catalog key. Statuses share a meaning across models, so one label
// map serves requests, bookings, verifications, disputes and reports.
const LABELS: Record<string, MessageKey> = {
  OPEN: 'status.open',
  QUOTED: 'status.quoted',
  NEGOTIATING: 'status.negotiating',
  PENDING: 'status.pending',
  ACCEPTED: 'status.accepted',
  BOOKED: 'status.booked',
  CONFIRMED: 'status.confirmed',
  IN_PROGRESS: 'status.inProgress',
  COMPLETED: 'status.completed',
  CANCELLED: 'status.cancelled',
  REJECTED: 'status.rejected',
  DISPUTED: 'status.disputed',
  EXPIRED: 'status.expired',
  SUPERSEDED: 'status.superseded',
  DRAFT: 'status.draft',
  ARCHIVED: 'status.archived',
  APPROVED: 'status.approved',
  FLAGGED: 'status.flagged',
  UNVERIFIED: 'status.unverified',
  VERIFIED: 'status.verified',
  SUSPENDED: 'status.suspended',
  RESPONDED: 'status.responded',
  UNDER_REVIEW: 'status.underReview',
  DISMISSED: 'status.dismissed',
  ACTIVE: 'status.active',
  INVITED: 'status.invited',
  REMOVED: 'status.removed',
  PAST_DUE: 'status.pastDue',
  TRIALING: 'status.trialing',
};

export function StatusBadge({ status: raw }: { status: string }) {
  // Payment statuses arrive in lower case; everything else in upper.
  const status = raw.toUpperCase();
  const { t } = useI18n();
  const style = STYLES[status] ?? 'bg-ink-100 text-ink-600';
  const labelKey = LABELS[status];
  const label = labelKey ? t(labelKey) : status.charAt(0) + status.slice(1).replace(/_/g, ' ').toLowerCase();
  return (
    <span className={`badge ${style}`}>
      {label}
    </span>
  );
}
