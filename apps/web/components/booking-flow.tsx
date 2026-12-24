'use client';

import { useI18n } from '@/components/locale-provider';
import {
  AlertCircle,
  CalendarClock,
  Check,
  CheckCircle2,
  Clock,
  Info,
  X,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { MessageKey } from '@/lib/locales';
import { Panel } from '@/components/ui/page';

export type BookingTone = 'brand' | 'success' | 'danger' | 'neutral';

export interface BookingStepMeta {
  status: string;
  label: MessageKey;
  summary: MessageKey;
  description: MessageKey;
  next?: MessageKey;
  icon: LucideIcon;
  tone: BookingTone;
}

export const BOOKING_STEPS: BookingStepMeta[] = [
  {
    status: 'ACCEPTED',
    label: 'booking.step.accepted.label',
    summary: 'booking.step.accepted.summary',
    description: 'booking.step.accepted.description',
    next: 'booking.step.accepted.next',
    icon: Check,
    tone: 'brand',
  },
  {
    status: 'CONFIRMED',
    label: 'booking.step.confirmed.label',
    summary: 'booking.step.confirmed.summary',
    description: 'booking.step.confirmed.description',
    next: 'booking.step.confirmed.next',
    icon: CalendarClock,
    tone: 'brand',
  },
  {
    status: 'IN_PROGRESS',
    label: 'booking.step.inProgress.label',
    summary: 'booking.step.inProgress.summary',
    description: 'booking.step.inProgress.description',
    next: 'booking.step.inProgress.next',
    icon: Clock,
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
  icon: X,
  tone: 'danger',
};

const FALLBACK_STEP: BookingStepMeta = {
  status: 'UNKNOWN',
  label: 'booking.step.unknown.label',
  summary: 'booking.step.unknown.summary',
  description: 'booking.step.unknown.description',
  icon: Info,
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

const ICON_TONES: Record<BookingTone, string> = {
  brand: 'bg-brand-50 text-brand-700',
  success: 'bg-success-50 text-success-600',
  danger: 'bg-danger-50 text-danger-700',
  neutral: 'bg-ink-100 text-ink-500',
};

/**
 * Between accepting an offer and confirming it, the fourth step is still to do;
 * calling it "Booking confirmed" told people it had already happened.
 */
const TO_CONFIRM = {
  label: 'pricing.confirmBooking' as MessageKey,
  summary: 'booking.step.accepted.summary' as MessageKey,
};

export function BookingProgress({
  status,
  history,
  className = '',
}: {
  status: string;
  history?: { toStatus: string }[];
  className?: string;
}) {
  const { t } = useI18n();
  const cancelled = status === 'CANCELLED';
  const currentIndex = journeyIndex(status);

  const reachedIndex = (() => {
    if (!cancelled) return currentIndex;
    if (!history?.length) return journeyIndex('ACCEPTED');
    return history.reduce((max, h) => Math.max(max, journeyIndex(h.toStatus)), 0);
  })();

  return (
    <Panel
      title={t('booking.progress.title')}
      description={t('booking.progress.description')}
      className={className}
    >
      {cancelled && (
        <div className="alert alert-error mb-5">
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          {t('booking.progress.cancelNotice')}
        </div>
      )}

      <ol className="space-y-0">
        {JOURNEY_STEPS.map((step, i) => {
          const done = cancelled ? i <= reachedIndex : i < currentIndex;
          const active = !cancelled && i === currentIndex;
          const text = active && status === 'ACCEPTED' ? TO_CONFIRM : step;
          const circleClass = active
            ? 'bg-brand-700 text-white dark:text-home-night ring-4 ring-brand-100 dark:ring-brand-300'
            : done
              ? 'bg-brand-50 text-brand-700'
              : 'bg-ink-100 text-ink-400';

          return (
            <li key={step.status} className="flex gap-3">
              <div className="flex flex-col items-center">
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${circleClass}`}
                  aria-hidden="true"
                >
                  {done ? <Check className="h-3.5 w-3.5" /> : i + 1}
                </span>
                {i < JOURNEY_STEPS.length - 1 && (
                  <span className={`my-1 w-px flex-1 ${done ? 'bg-brand-200' : 'bg-ink-200'}`} aria-hidden="true" />
                )}
              </div>
              <div className="min-w-0 flex-1 pb-5">
                <p
                  className={`text-sm font-bold ${
                    active ? 'text-brand-700' : done ? 'text-ink-900' : 'text-ink-400'
                  }`}
                >
                  {t(text.label)}
                  {active && <span className="ml-2 text-2xs font-bold uppercase tracking-wide text-brand-600">{t('booking.progress.current')}</span>}
                </p>
                <p className={`mt-0.5 text-xs leading-relaxed ${active ? 'text-ink-600' : 'text-ink-400'}`}>
                  {t(text.summary)}
                </p>
              </div>
            </li>
          );
        })}
      </ol>
    </Panel>
  );
}

export function BookingCurrentStep({
  status,
  viewerRole,
  busy,
  onTransition,
  className = '',
}: {
  status: string;
  viewerRole: string;
  busy: boolean;
  onTransition: (to: string) => void;
  className?: string;
}) {
  const { t } = useI18n();
  const meta = bookingStatusMeta(status);
  const Icon = meta.icon;
  const actions = bookingActions(status, viewerRole);

  return (
    <Panel className={className}>
      <div className="flex items-start gap-3">
        <span
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${ICON_TONES[meta.tone]}`}
        >
          <Icon className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <p className="eyebrow-muted">{t('booking.step.current')}</p>
          <h2 className="mt-1 font-display text-lg font-bold tracking-tight text-ink-950">{t(meta.label)}</h2>
          <p className="prose-copy mt-1.5">{t(meta.description)}</p>
          {meta.next && (
            <p className="mt-3 text-sm leading-relaxed text-ink-600">
              <span className="font-semibold text-ink-800">{t('booking.step.whatNext')} </span>
              {t(meta.next)}
            </p>
          )}
        </div>
      </div>

      {actions.length > 0 && (
        <div className="mt-5 grid gap-3 border-t border-ink-100 pt-5 sm:grid-cols-2">
          {actions.map((a) => (
            <div key={a.to} className="flex flex-col">
              <button
                disabled={busy}
                aria-busy={busy}
                onClick={() => onTransition(a.to)}
                className={a.destructive ? 'btn-secondary' : 'btn-primary'}
              >
                {t(a.label)}
              </button>
              <p className="mt-1.5 text-xs leading-relaxed text-ink-500">{t(a.description)}</p>
            </div>
          ))}
        </div>
      )}
    </Panel>
  );
}
