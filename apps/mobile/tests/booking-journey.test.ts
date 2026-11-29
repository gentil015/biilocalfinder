import { BOOKING_JOURNEY_STEPS, bookingJourneyStep } from '@/src/utils/booking-journey';

describe('booking journey', () => {
  it('uses six plain-language steps', () => {
    expect(BOOKING_JOURNEY_STEPS).toEqual([
      'journey.step.sent.label',
      'journey.step.reviewing.label',
      'journey.step.discussing.label',
      'journey.step.confirmed.label',
      'journey.step.inProgress.label',
      'journey.step.completed.label',
    ]);
  });

  it('maps agreement to discussion and confirmation to its own step', () => {
    expect(bookingJourneyStep('ACCEPTED')).toBe(2);
    expect(bookingJourneyStep('CONFIRMED')).toBe(3);
    expect(bookingJourneyStep('IN_PROGRESS')).toBe(4);
    expect(bookingJourneyStep('COMPLETED')).toBe(5);
  });

  it('falls back to the discussion step for unknown statuses', () => {
    expect(bookingJourneyStep('SOMETHING_NEW')).toBe(2);
  });
});
