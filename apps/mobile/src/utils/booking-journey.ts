import type { TranslationKey } from '@/src/i18n';

export const BOOKING_JOURNEY_STEPS: TranslationKey[] = [
  'journey.step.sent.label',
  'journey.step.reviewing.label',
  'journey.step.discussing.label',
  'journey.step.confirmed.label',
  'journey.step.inProgress.label',
  'journey.step.completed.label',
];

const STEP_BY_STATUS: Record<string, number> = {
  REQUESTED: 2,
  QUOTED: 2,
  NEGOTIATING: 2,
  ACCEPTED: 2,
  CONFIRMED: 3,
  IN_PROGRESS: 4,
  COMPLETED: 5,
  CANCELLED: 2,
  DISPUTED: 2,
  EXPIRED: 2,
};

export function bookingJourneyStep(status: string): number {
  return STEP_BY_STATUS[status] ?? 2;
}
