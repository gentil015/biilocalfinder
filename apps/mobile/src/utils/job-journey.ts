import type { BookingItem, QuoteItem, ServiceRequestItem } from '@/src/types/api';

/** Where a client's job stands, from the first question to the last star. */
export type JobStage = 'waiting' | 'choose' | 'asked' | 'agreed' | 'ready' | 'working' | 'done' | 'closed';

export interface JobState {
  stage: JobStage;
  /** How many of the four steps are finished. */
  finished: number;
  /** The client can move the job forward now. */
  yourTurn: boolean;
  /** Prices that can still be accepted. */
  prices: number;
}

export const JOB_STEPS = ['core.stepAsk', 'core.stepPrice', 'core.stepBooked', 'core.stepDone'] as const;

const FINISHED: Record<JobStage, number> = { waiting: 1, choose: 1, asked: 1, agreed: 2, ready: 3, working: 3, done: 4, closed: 0 };

const BOOKING_STAGE: Partial<Record<BookingItem['status'], JobStage>> = {
  ACCEPTED: 'agreed',
  CONFIRMED: 'ready',
  IN_PROGRESS: 'working',
  COMPLETED: 'done',
  CANCELLED: 'closed',
};

type Quote = Pick<QuoteItem, 'status' | 'expiresAt' | 'revisions'>;

export const isOpenPrice = (quote: Quote) =>
  quote.status === 'PENDING' && (!quote.expiresAt || new Date(quote.expiresAt).getTime() > Date.now());

/** The newest price that one side suggested and the other has not answered. */
export const openSuggestion = (quote: Pick<QuoteItem, 'revisions'>) => quote.revisions?.find((item) => item.status === 'PENDING');

export function jobState(
  request: { status: ServiceRequestItem['status']; quotes?: Quote[] },
  bookingStatus?: BookingItem['status'],
): JobState {
  const open = (request.quotes ?? []).filter(isOpenPrice);
  // A price that the client asked for is the provider's turn.
  const answerable = open.filter((quote) => openSuggestion(quote)?.proposedBy !== 'CLIENT');
  const stage: JobStage =
    (bookingStatus && BOOKING_STAGE[bookingStatus]) ??
    (['CANCELLED', 'EXPIRED'].includes(request.status)
      ? 'closed'
      : ['ACCEPTED', 'BOOKED'].includes(request.status)
        ? 'agreed'
        : answerable.length
          ? 'choose'
          : open.length
            ? 'asked'
            : 'waiting');
  return { stage, finished: FINISHED[stage], yourTurn: stage === 'choose' || stage === 'agreed', prices: answerable.length };
}

/** Groups for "My jobs": what needs an answer comes first. */
export type JobGroup = 'turn' | 'waiting' | 'booked' | 'past';

export function jobGroup({ stage, yourTurn }: JobState): JobGroup {
  if (yourTurn) return 'turn';
  if (stage === 'waiting' || stage === 'asked') return 'waiting';
  return stage === 'done' || stage === 'closed' ? 'past' : 'booked';
}
