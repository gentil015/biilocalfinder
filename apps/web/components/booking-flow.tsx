'use client';

import { useI18n } from '@/components/locale-provider';
import type { MessageKey } from '@/lib/locales';
import { JobTimeline } from '@/components/request-journey';

export type BookingTone = 'brand' | 'success' | 'danger' | 'neutral';

export interface BookingStepMeta {
  status: string;
  label: MessageKey;
  summary: MessageKey;
  description: MessageKey;
  next?: MessageKey;
  tone: BookingTone;
}

export const BOOKING_STEPS: BookingStepMeta[] = [
  {
    status: 'ACCEPTED',
    label: 'booking.step.accepted.label',
    summary: 'booking.step.accepted.summary',
    description: 'booking.step.accepted.description',
    next: 'booking.step.accepted.next',
      tone: 'brand',
  },
  {
    status: 'CONFIRMED',
    label: 'booking.step.confirmed.label',
    summary: 'booking.step.confirmed.summary',
    description: 'booking.step.confirmed.description',
    next: 'booking.step.confirmed.next',
      tone: 'brand',
  },
  {
    status: 'IN_PROGRESS',
    label: 'booking.step.inProgress.label',
    summary: 'booking.step.inProgress.summary',
    description: 'booking.step.inProgress.description',
    next: 'booking.step.inProgress.next',
      tone: 'brand',
  },
  {
    status: 'COMPLETED',
    label: 'booking.step.completed.label',
    summary: 'booking.step.completed.summary',
    description: 'booking.step.completed.description',
    next: 'booking.step.completed.next',
    icon: CheckCircle2,
    tone: 'success',
  },
];

export const CANCELLED_STEP: BookingStepMeta = {
  status: 'CANCELLED',
  label: 'booking.step.cancelled.label',
  summary: 'booking.step.cancelled.summary',
  description: 'booking.step.cancelled.description',
  next: 'booking.step.cancelled.next',
  tone: 'danger',
};

const FALLBACK_STEP: BookingStepMeta = {
  status: 'UNKNOWN',
  label: 'booking.step.unknown.label',
  summary: 'booking.step.unknown.summary',
  description: 'booking.step.unknown.description',
  tone: 'neutral',
};

const JOURNEY_STEPS: { status: string; label: MessageKey; summary: MessageKey }[] = [
  {
    status: 'REQUESTED',
    label: 'journey.step.sent.label',
    summary: 'journey.step.sent.summary',
  },
  {
    status: 'QUOTED',
    label: 'journey.step.reviewing.label',
    summary: 'journey.step.reviewing.summary',
  },
  {
    status: 'NEGOTIATING',
    label: 'journey.step.discussing.label',
    summary: 'journey.step.discussing.summary',
  },
  {
    status: 'ACCEPTED',
    label: 'journey.step.confirmed.label',
    summary: 'journey.step.confirmed.summary',
  },
  {
    status: 'IN_PROGRESS',
    label: 'journey.step.inProgress.label',
    summary: 'journey.step.inProgress.summary',
  },
  {
    status: 'COMPLETED',
    label: 'journey.step.completed.label',
    summary: 'journey.step.completed.summary',
  },
];

function journeyIndex(status: string): number {
  if (status === 'ACCEPTED' || status === 'CONFIRMED') return 3;
  if (status === 'COMPLETED') return JOURNEY_STEPS.length;
  const index = JOURNEY_STEPS.findIndex((step) => step.status === status);
  return index < 0 ? 0 : index;
}

const HISTORY_LABELS: Record<string, MessageKey> = {
  REQUESTED: 'booking.history.requested',
  QUOTED: 'booking.history.quoted',
  NEGOTIATING: 'booking.history.negotiating',
  ACCEPTED: 'booking.history.accepted',
  CONFIRMED: 'booking.history.confirmed',
  IN_PROGRESS: 'booking.history.inProgress',
  COMPLETED: 'booking.history.completed',
  CANCELLED: 'booking.history.cancelled',
};

export function bookingStatusLabel(status: string): MessageKey {
  return HISTORY_LABELS[status] ?? 'booking.history.unknown';
}

export function bookingStatusMeta(status: string): BookingStepMeta {
  if (status === 'CANCELLED') return CANCELLED_STEP;
  return BOOKING_STEPS.find((s) => s.status === status) ?? FALLBACK_STEP;
}

export interface BookingAction {
  to: string;
  label: MessageKey;
  actor: 'CLIENT' | 'PROVIDER' | 'BOTH';
  description: MessageKey;
  destructive?: boolean;
}

const ACTIONS: Record<string, BookingAction[]> = {
  ACCEPTED: [
    {
      to: 'CANCELLED',
      label: 'booking.action.cancelBooking',
      actor: 'BOTH',
      destructive: true,
      description: 'booking.action.cancelAcceptedDescription',
    },
  ],
  CONFIRMED: [
    {
      to: 'IN_PROGRESS',
      label: 'booking.action.startJob',
      actor: 'PROVIDER',
      description: 'booking.action.startDescription',
    },
    {
      to: 'CANCELLED',
      label: 'booking.action.cancelBooking',
      actor: 'BOTH',
      destructive: true,
      description: 'booking.action.cancelConfirmedDescription',
    },
  ],
  IN_PROGRESS: [
    {
      to: 'COMPLETED',
      label: 'booking.action.markCompleted',
      actor: 'PROVIDER',
      description: 'booking.action.completeDescription',
    },
  ],
};

export function bookingActions(status: string, viewerRole: string): BookingAction[] {
  return (ACTIONS[status] ?? []).filter((a) => a.actor === 'BOTH' || a.actor === viewerRole);
}

/**
 * Between accepting an offer and confirming it, the fourth step is still to do;
 * calling it "Booking confirmed" told people it had already happened.
 */
const TO_CONFIRM = {
  label: 'pricing.confirmBooking' as MessageKey,
  summary: 'booking.step.accepted.summary' as MessageKey,
};

const EDGE: Record<BookingTone, 'info' | 'success' | 'danger' | 'neutral'> = {
  brand: 'info',
  success: 'success',
  danger: 'danger',
  neutral: 'neutral',
};

/** What is happening with this booking, what each side can do now, and the steps. */
export function BookingTimeline({
  status,
  history,
  viewerRole,
  busy,
  onTransition,
}: {
  status: string;
  history?: { toStatus: string }[];
  viewerRole: string;
  busy: boolean;
  onTransition: (to: string) => void;
}) {
  const { t } = useI18n();
  const meta = bookingStatusMeta(status);
  const cancelled = status === 'CANCELLED';
  const current = journeyIndex(status);
  const reached = !cancelled
    ? current
    : history?.length
      ? history.reduce((max, entry) => Math.max(max, journeyIndex(entry.toStatus)), 0)
      : journeyIndex('ACCEPTED');
  const actions = bookingActions(status, viewerRole);
  const forward = actions.filter((action) => !action.destructive);
  const cancel = actions.find((action) => action.destructive);
  const canConfirm = status === 'ACCEPTED';

  return (
    <JobTimeline
      tone={EDGE[meta.tone]}
      headline={t(meta.label)}
      next={
        <>
          <p>{t(meta.description)}</p>
          {meta.next && <p className="mt-2 font-medium text-ink-900">{t(meta.next)}</p>}
        </>
      }
      steps={JOURNEY_STEPS.map((step, index) => {
        const active = !cancelled && index === current;
        const text = active && canConfirm ? TO_CONFIRM : step;
        return {
          key: step.status,
          label: t(text.label),
          summary: t(text.summary),
          state: (cancelled ? index <= reached : index < current) ? 'done' : active ? 'current' : 'upcoming',
        };
      })}
    >
      {(canConfirm || actions.length > 0) && (
        <div className="mt-5 flex flex-col gap-2 sm:flex-row">
          {canConfirm && (
            <button type="button" disabled={busy} aria-busy={busy} onClick={() => onTransition('CONFIRMED')} className="btn-primary">
              {t('pricing.confirmBooking')}
            </button>
          )}
          {forward.map((action) => (
            <button key={action.to} type="button" disabled={busy} aria-busy={busy} onClick={() => onTransition(action.to)} className="btn-primary">
              {t(action.label)}
            </button>
          ))}
          {cancel && (
            <button type="button" disabled={busy} onClick={() => onTransition(cancel.to)} className="btn-ghost !text-danger-700">
              {t(cancel.label)}
            </button>
          )}
        </div>
      )}
      {forward.map((action) => (
        <p key={action.to} className="mt-2 text-sm text-ink-600">
          {t(action.description)}
        </p>
      ))}
    </JobTimeline>
  );
}
