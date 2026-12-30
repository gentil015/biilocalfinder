'use client';

import Link from '@/components/link';
import { useId, type ReactNode } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { useI18n } from '@/components/locale-provider';
import type { MessageKey } from '@/lib/locales';

export type JourneyTone = 'info' | 'warning' | 'success' | 'danger' | 'neutral';
export type JourneyStepState = 'done' | 'current' | 'upcoming';
export type JourneyValues = Record<string, string | number>;

export interface JourneyStep {
  key: string;
  label: MessageKey;
  summary: MessageKey;
  summaryValues?: JourneyValues;
  state: JourneyStepState;
}

export interface RequestJourneyView {
  steps: JourneyStep[];
  headline: MessageKey;
  headlineValues?: JourneyValues;
  next: MessageKey;
  nextValues?: JourneyValues;
  tone: JourneyTone;
  bookingId?: string | null;
}

export function requestJourney(request: any, quotes: any[] = []): RequestJourneyView {
  const booking = request?.booking ?? null;
  const providerName = request?.provider?.businessName;
  const pendingQuotes = quotes.filter((q) => q.status === 'PENDING');
  const cancelled = request?.status === 'CANCELLED' || booking?.status === 'CANCELLED';
  const completed = booking?.status === 'COMPLETED';
  const confirmed = !!booking && ['CONFIRMED', 'IN_PROGRESS', 'COMPLETED'].includes(booking.status);
  const inProgress = !!booking && ['IN_PROGRESS', 'COMPLETED'].includes(booking.status);
  const chosen = !!booking || quotes.some((q) => q.status === 'ACCEPTED');
  const responded = quotes.length > 0 || !!booking;

  const reached =
    completed || cancelled
      ? inProgress || completed
        ? 6
        : confirmed || chosen
          ? 3
          : responded
            ? 2
            : 1
      : inProgress
        ? 4
        : confirmed || chosen
          ? 3
          : responded
            ? 2
            : 1;

  const baseSteps: JourneyStep[] = [
    {
      key: 'sent',
      label: 'journey.step.sent.label',
      summary: providerName ? 'journey.step.sent.summary' : 'journey.step.sent.summaryOpen',
      summaryValues: providerName ? { providerName } : undefined,
      state: 'upcoming',
    },
    {
      key: 'reviewing',
      label: 'journey.step.reviewing.label',
      summary: 'journey.step.reviewing.summary',
      state: 'upcoming',
    },
    {
      key: 'discussing',
      label: 'journey.step.discussing.label',
      summary: 'journey.step.discussing.summary',
      state: 'upcoming',
    },
    {
      key: 'confirmed',
      label: 'journey.step.confirmed.label',
      summary: 'journey.step.confirmed.summary',
      state: 'upcoming',
    },
    {
      key: 'inProgress',
      label: 'journey.step.inProgress.label',
      summary: 'journey.step.inProgress.summary',
      state: 'upcoming',
    },
    {
      key: 'completed',
      label: 'journey.step.completed.label',
      summary: 'journey.step.completed.summary',
      state: 'upcoming',
    },
  ];

  const steps = baseSteps.map((step, index) => {
    if (index < reached) return { ...step, state: 'done' as const };
    if (!cancelled && !completed && index === reached) return { ...step, state: 'current' as const };
    return step;
  });

  const bookingId = booking?.id ?? null;

  if (cancelled) {
    return {
      steps,
      headline: 'journey.headline.cancelled',
      next: 'journey.next.cancelled',
      tone: 'danger',
      bookingId,
    };
  }

  if (completed) {
    return {
      steps,
      headline: 'journey.headline.completed',
      next: 'journey.next.completed',
      tone: 'success',
      bookingId,
    };
  }

  if (booking?.status === 'IN_PROGRESS') {
    return {
      steps,
      headline: 'journey.headline.inProgress',
      next: 'journey.next.inProgress',
      tone: 'info',
      bookingId,
    };
  }

  if (booking?.status === 'CONFIRMED') {
    return {
      steps,
      headline: 'journey.headline.confirmed',
      next: 'journey.next.confirmed',
      tone: 'success',
      bookingId,
    };
  }

  if (booking) {
    return {
      steps,
      headline: 'journey.headline.bookingCreated',
      next: 'journey.next.bookingCreated',
      tone: 'warning',
      bookingId,
    };
  }

  if (request?.status === 'NEGOTIATING') {
    return {
      steps,
      headline: 'journey.headline.negotiating',
      next: 'journey.next.negotiating',
      tone: 'warning',
      bookingId,
    };
  }

  if (pendingQuotes.length > 0) {
    return {
      steps,
      headline: pendingQuotes.length === 1 ? 'journey.headline.oneQuote' : 'journey.headline.quotesReady',
      headlineValues: pendingQuotes.length === 1 ? undefined : { count: pendingQuotes.length },
      next: 'journey.next.quotesReady',
      tone: 'warning',
      bookingId,
    };
  }

  if (quotes.length > 0) {
    return {
      steps,
      headline: 'journey.headline.noOpenQuotes',
      next: 'journey.next.noOpenQuotes',
      tone: 'neutral',
      bookingId,
    };
  }

  return {
    steps,
    headline: 'journey.headline.waiting',
    next: providerName ? 'journey.next.waitingDirect' : 'journey.next.waitingOpen',
    nextValues: providerName ? { providerName } : undefined,
    tone: 'info',
    bookingId,
  };
}

const TONE_EDGE: Record<JourneyTone, string> = {
  info: 'bg-info-500',
  warning: 'bg-sun',
  success: 'bg-success-500',
  danger: 'bg-danger-500',
  neutral: 'bg-ink-300',
};

export interface TimelineStep {
  key: string;
  label: string;
  summary: string;
  state: 'done' | 'current' | 'upcoming';
}

/**
 * Where a job stands. It opens with what is happening and what to do next; the
 * steps are the map underneath, not the message.
 */
export function JobTimeline({
  tone,
  headline,
  next,
  steps,
  action,
  children,
  className = '',
}: {
  tone: JourneyTone;
  headline: string;
  next: ReactNode;
  steps: TimelineStep[];
  /** The one thing to do now, beside the message. */
  action?: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  const { translateMessage: tr } = useI18n();
  const headingId = useId();
  const done = steps.filter((step) => step.state === 'done').length;
  const shown = steps.find((step) => step.state === 'current') ?? steps[Math.max(done - 1, 0)];

  return (
    <section className={`surface-card relative overflow-hidden ${className}`} aria-labelledby={headingId}>
      <span className={`absolute inset-y-0 left-0 w-1 ${TONE_EDGE[tone]}`} aria-hidden="true" />
      <div className="p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <h2 id={headingId} className="section-title">
              {headline}
            </h2>
            <div className="body-text mt-1">{next}</div>
          </div>
          {action}
        </div>
        {children}
      </div>

      <details className="group border-t border-ink-200">
        <summary className="flex min-h-14 cursor-pointer list-none items-center gap-4 px-5 py-3 [&::-webkit-details-marker]:hidden">
          <span className="flex flex-1 gap-1" aria-hidden="true">
            {steps.map((step) => (
              <span
                key={step.key}
                className={`h-1.5 flex-1 rounded-sm ${
                  step.state === 'done' ? 'bg-brand-700' : step.state === 'current' ? 'bg-sun' : 'bg-ink-200'
                }`}
              />
            ))}
          </span>
          <span className="flex shrink-0 items-center gap-1 text-sm font-medium text-ink-700">
            {shown.label}
            <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" aria-hidden="true" />
          </span>
        </summary>
        <ol aria-label={tr('All steps')} className="px-5 pb-3">
          {steps.map((step, index) => (
            <li key={step.key} aria-current={step.state === 'current' ? 'step' : undefined} className="relative flex gap-3 pb-4">
              {index < steps.length - 1 && (
                <span className={`absolute bottom-0 left-[9px] top-6 w-px ${step.state === 'done' ? 'bg-brand-700' : 'bg-ink-200'}`} aria-hidden="true" />
              )}
              <span
                className={`mt-0.5 flex h-[19px] w-[19px] shrink-0 items-center justify-center rounded-full ${
                  step.state === 'done'
                    ? 'bg-brand-700 text-white dark:text-home-night'
                    : step.state === 'current'
                      ? 'border-[5px] border-sun bg-surface'
                      : 'border-2 border-ink-300 bg-surface'
                }`}
                aria-hidden="true"
              >
                {step.state === 'done' && <Check className="h-3 w-3" strokeWidth={3} />}
              </span>
              <div className="min-w-0">
                <p className={`text-md font-semibold ${step.state === 'upcoming' ? 'text-ink-500' : 'text-ink-950'}`}>
                  {step.label}
                  {step.state === 'done' && <span className="sr-only"> ({tr('done')})</span>}
                </p>
                <p className="text-sm text-ink-600">{step.summary}</p>
              </div>
            </li>
          ))}
        </ol>
      </details>
    </section>
  );
}

export function RequestJourney({ request, quotes = [], className = '' }: { request: any; quotes?: any[]; className?: string }) {
  const { t } = useI18n();
  const journey = requestJourney(request, quotes);
  return (
    <JobTimeline
      className={className}
      tone={journey.tone}
      headline={t(journey.headline, journey.headlineValues)}
      next={t(journey.next, journey.nextValues)}
      steps={journey.steps.map((step) => ({
        key: step.key,
        label: t(step.label),
        summary: t(step.summary, step.summaryValues),
        state: step.state as TimelineStep['state'],
      }))}
      action={
        journey.bookingId && (
          <Link href={`/bookings/${journey.bookingId}`} className="btn-primary shrink-0">
            {t('journey.viewBooking')}
          </Link>
        )
      }
    />
  );
}
