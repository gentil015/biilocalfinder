import Link from 'next/link';
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Info,
} from 'lucide-react';
import { useI18n } from '@/components/locale-provider';
import { Panel } from '@/components/ui/page';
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

const TONE_ICONS = {
  info: Info,
  warning: Clock,
  success: CheckCircle2,
  danger: AlertCircle,
  neutral: Info,
} as const;

const TONE_CLASSES: Record<JourneyTone, string> = {
  info: 'alert-info',
  warning: 'alert-warning',
  success: 'alert-success',
  danger: 'alert-error',
  neutral: 'border-ink-200 bg-ink-50 text-ink-700',
};

export function RequestJourney({
  request,
  quotes = [],
  className = '',
}: {
  request: any;
  quotes?: any[];
  className?: string;
}) {
  const { t } = useI18n();
  const journey = requestJourney(request, quotes);
  const ToneIcon = TONE_ICONS[journey.tone];

  return (
    <Panel
      title={t('journey.title')}
      description={t('journey.description')}
      className={className}
    >
      <div className={`alert ${TONE_CLASSES[journey.tone]}`}>
        <ToneIcon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <p className="font-bold">{t(journey.headline, journey.headlineValues)}</p>
          <p className="mt-0.5 leading-relaxed opacity-90">{t(journey.next, journey.nextValues)}</p>
        </div>
        {journey.bookingId && (
          <Link
            href={`/bookings/${journey.bookingId}`}
            className="btn-secondary btn-sm shrink-0 self-center"
          >
            {t('journey.viewBooking')}
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        )}
      </div>

      <ol className="mt-5 space-y-0">
        {journey.steps.map((step, index) => {
          const done = step.state === 'done';
          const current = step.state === 'current';
          const circleClass = current
            ? 'bg-brand-700 text-white dark:text-home-night ring-4 ring-brand-100 dark:ring-brand-300'
            : done
              ? 'bg-brand-50 text-brand-700'
              : 'bg-ink-100 text-ink-400';

          return (
            <li key={step.key} className="flex gap-3">
              <div className="flex flex-col items-center">
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${circleClass}`}
                  aria-hidden="true"
                >
                  {done ? <Check className="h-3.5 w-3.5" /> : index + 1}
                </span>
                {index < journey.steps.length - 1 && (
                  <span
                    className={`my-1 w-px flex-1 ${done ? 'bg-brand-200' : 'bg-ink-200'}`}
                    aria-hidden="true"
                  />
                )}
              </div>
              <div className="min-w-0 flex-1 pb-4">
                <p
                  className={`text-sm font-bold ${
                    current ? 'text-brand-700' : done ? 'text-ink-900' : 'text-ink-400'
                  }`}
                >
                  {t(step.label)}
                  {current && (
                    <span className="ml-2 text-2xs font-bold uppercase tracking-wide text-brand-600">
                      {t('journey.youAreHere')}
                    </span>
                  )}
                </p>
                <p
                  className={`mt-0.5 text-xs leading-relaxed ${
                    current ? 'text-ink-600' : 'text-ink-400'
                  }`}
                >
                  {t(step.summary, step.summaryValues)}
                </p>
              </div>
            </li>
          );
        })}
      </ol>
    </Panel>
  );
}
