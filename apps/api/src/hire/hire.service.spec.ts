import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { assessReview } from '../reviews/review-integrity';
import { hireQuestion } from './hire-rules';
import { HireService } from './hire.service';

const today = new Date(Date.now() + 2 * 3600_000).toISOString().slice(0, 10);

function setup({ side = 'CLIENT', status = 'ASKED', request = 'OPEN' } = {}) {
  const chat = {
    id: 'c1',
    provider: { id: 'p1', userId: 'provider-user', businessName: 'Keza Paint' },
    serviceRequest: { id: 'r1', status: request, createdAt: new Date(Date.now() - 6 * 86400_000), client: { userId: 'client-user', user: { firstName: 'Aline' } } },
    hireCheck: { status, price: 20000, currency: 'RWF', doneOn: new Date() },
  };
  const prisma: any = {
    conversation: { findMany: jest.fn().mockResolvedValue([chat]), findUniqueOrThrow: jest.fn().mockResolvedValue(chat), findFirst: jest.fn().mockResolvedValue(chat) },
    hireCheck: {
      createMany: jest.fn().mockResolvedValue({ count: 1 }),
      // Like the database: only a row in the asked-for state changes.
      updateMany: jest.fn(async ({ where, data }: any) => {
        if (chat.hireCheck.status !== where.status) return { count: 0 };
        Object.assign(chat.hireCheck, data);
        return { count: 1 };
      }),
    },
    quote: { create: jest.fn().mockResolvedValue({ id: 'q1' }), deleteMany: jest.fn() },
    booking: { update: jest.fn(), findMany: jest.fn().mockResolvedValue([]) },
  };
  const messaging: any = { assertParticipant: jest.fn().mockResolvedValue(side === 'CLIENT' ? { clientId: 'cp1' } : { providerId: 'p1' }) };
  const quotes: any = { accept: jest.fn().mockResolvedValue({ id: 'b1', status: 'ACCEPTED' }) };
  const bookings: any = { updateStatus: jest.fn() };
  const notifications: any = { notify: jest.fn() };
  const hire = new HireService(prisma, messaging, quotes, bookings, notifications, { register: jest.fn() } as any);
  const told = () => notifications.notify.mock.calls.map(([item]: any) => [item.userId, item.type]);
  return { chat, prisma, quotes, bookings, notifications, hire, told };
}

describe('did you hire this provider?', () => {
  it('asks the client after 5 days, once per chat', async () => {
    const { hire, prisma, told } = setup();
    const now = new Date('2027-02-10T10:00:00Z');
    expect(await hire.askDue(now)).toBe(1);
    expect(prisma.conversation.findMany.mock.calls[0][0].where).toMatchObject({
      hireCheck: null,
      serviceRequest: { booking: null },
      messages: { some: { createdAt: { lte: new Date('2027-02-05T10:00:00Z') } } },
    });
    prisma.hireCheck.createMany.mockResolvedValue({ count: 0 });
    expect(await hire.askDue(now)).toBe(0);
    expect(told()).toEqual([['client-user', 'HIRE_ASKED']]);
  });

  it('takes one yes from the client, and only for a day since the request', async () => {
    const { hire, chat, told } = setup();
    for (const doneOn of ['2020-01-01', '2999-01-01']) {
      await expect(hire.answer('c1', 'client-user', { hired: true, price: 20000, doneOn })).rejects.toThrow(BadRequestException);
    }
    await hire.answer('c1', 'client-user', { hired: true, price: 20000, doneOn: today });
    expect(chat.hireCheck.status).toBe('YES');
    await expect(hire.answer('c1', 'client-user', { hired: false })).rejects.toThrow('already answered');
    expect(told()).toEqual([['provider-user', 'HIRE_CLAIMED']]);
  });

  it('a no tells nobody', async () => {
    const { hire, told } = setup();
    await hire.answer('c1', 'client-user', { hired: false });
    expect(told()).toEqual([]);
  });

  it('nobody can answer for the other side', async () => {
    await expect(setup({ side: 'PROVIDER' }).hire.answer('c1', 'x', { hired: true, price: 1, doneOn: today })).rejects.toThrow(ForbiddenException);
    await expect(setup({ status: 'YES' }).hire.confirm('c1', 'x', true)).rejects.toThrow(ForbiddenException);
    // No booking from the provider alone.
    const { hire, quotes } = setup({ side: 'PROVIDER' });
    await expect(hire.confirm('c1', 'provider-user', true)).rejects.toThrow('already answered');
    expect(quotes.accept).not.toHaveBeenCalled();
  });

  it('two times yes makes one completed booking through the normal steps', async () => {
    const { hire, quotes, bookings, told } = setup({ side: 'PROVIDER', status: 'YES' });
    const both = await Promise.allSettled([hire.confirm('c1', 'provider-user', true), hire.confirm('c1', 'provider-user', true)]);
    expect(both.map(({ status }) => status).sort()).toEqual(['fulfilled', 'rejected']);
    expect(quotes.accept.mock.calls).toEqual([['q1', 'client-user', {}, { confirmedLater: true }]]);
    expect(bookings.updateStatus.mock.calls.map((call: any) => [call[2].status, call[3].quiet])).toEqual([['CONFIRMED', true], ['IN_PROGRESS', true], ['COMPLETED', true]]);
    expect(told()).toEqual([['client-user', 'HIRE_CONFIRMED']]);
  });

  it('a no of the provider makes no booking', async () => {
    const { hire, quotes, told } = setup({ side: 'PROVIDER', status: 'YES' });
    await hire.confirm('c1', 'provider-user', false);
    expect(quotes.accept).not.toHaveBeenCalled();
    expect(told()).toEqual([['client-user', 'HIRE_DENIED']]);
  });

  it('can be tried again when booking fails, and leaves no price behind', async () => {
    const { hire, chat, prisma, quotes, told } = setup({ side: 'PROVIDER', status: 'YES' });
    quotes.accept.mockRejectedValueOnce(new Error('restricted'));
    await expect(hire.confirm('c1', 'provider-user', true)).rejects.toThrow('restricted');
    expect(chat.hireCheck.status).toBe('YES');
    expect(prisma.quote.deleteMany).toHaveBeenCalledWith({ where: { id: 'q1', status: 'PENDING' } });
    expect(told()).toEqual([]);
  });

  it('finishes a booking that stopped halfway', async () => {
    const { hire, prisma, bookings, told } = setup();
    prisma.booking.findMany.mockResolvedValue([{ id: 'b1', status: 'CONFIRMED', serviceRequestId: 'r1', providerId: 'p1' }]);
    await hire.finishLeft();
    expect(bookings.updateStatus.mock.calls.map((call: any) => call[2].status)).toEqual(['IN_PROGRESS', 'COMPLETED']);
    expect(told()).toEqual([['client-user', 'HIRE_CONFIRMED']]);
  });

  it('shows each side only what they can do now', () => {
    const check = (status: any) => ({ status, price: null, currency: 'RWF', doneOn: null });
    const step = (status: any, side: any, request: any = 'OPEN') => hireQuestion(check(status), request, side)?.step;
    expect([step('ASKED', 'CLIENT'), step('ASKED', 'PROVIDER')]).toEqual(['ASK', undefined]);
    expect([step('YES', 'CLIENT'), step('YES', 'PROVIDER')]).toEqual(['WAIT', 'CONFIRM']);
    expect([step('ASKED', 'CLIENT', 'BOOKED'), step('CLOSED', 'CLIENT'), step('DENIED', 'CLIENT')]).toEqual([undefined, undefined, undefined]);
  });

  it('marks the review for our team, without the verified mark', () => {
    const now = new Date();
    const old = new Date(now.getTime() - 90 * 86400_000);
    const review = { bookingCompleted: true, reviewerCreatedAt: old, emailVerified: true, bookingCreatedAt: now, bookingCompletedAt: now, now };
    expect(assessReview({ ...review, confirmedLater: true })).toEqual({ verifiedBooking: false, flags: ['CONFIRMED_LATER'] });
    expect(assessReview(review)).toEqual({ verifiedBooking: true, flags: ['FAST_COMPLETION'] });
  });
});
