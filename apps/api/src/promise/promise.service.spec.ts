import { BadRequestException, NotFoundException } from '@nestjs/common';
import { promiseReasons } from './promise-rules';
import { PromiseService } from './promise.service';

const now = new Date('2027-01-10T12:00:00Z');
const day = (offset: number) => new Date(now.getTime() + offset * 24 * 60 * 60 * 1000);
const job = (values: Record<string, unknown>) =>
  ({ status: 'CONFIRMED', scheduledAt: null, completedAt: null, cancelledAt: null, serviceRequest: { preferredDate: null }, ...values }) as any;

describe('promiseReasons', () => {
  it('waits for the day of the job, then stays open for a week', () => {
    expect(promiseReasons(job({ scheduledAt: day(1) }), now)).toEqual([]);
    expect(promiseReasons(job({ scheduledAt: day(-1) }), now)).toEqual(['NO_SHOW']);
    expect(promiseReasons(job({ scheduledAt: day(-8) }), now)).toEqual([]);
    expect(promiseReasons(job({ status: 'ACCEPTED', serviceRequest: { preferredDate: day(1) } }), now)).toEqual([]);
  });

  it('covers bad work, a job wrongly called finished and a cancelled job', () => {
    expect(promiseReasons(job({ status: 'COMPLETED', completedAt: day(-2) }), now)).toEqual(['BAD_WORK', 'NO_SHOW']);
    expect(promiseReasons(job({ status: 'COMPLETED', completedAt: day(-8) }), now)).toEqual([]);
    expect(promiseReasons(job({ status: 'CANCELLED', cancelledAt: day(-1) }), now)).toEqual(['CANCELLED']);
  });

  it('does not cover a job that was only confirmed later', () => {
    expect(promiseReasons(job({ status: 'COMPLETED', completedAt: day(-1), confirmedLater: true }), now)).toEqual([]);
  });

  it('is only for a price that was accepted', () => {
    for (const status of ['REQUESTED', 'QUOTED', 'NEGOTIATING']) expect(promiseReasons(job({ status }), now)).toEqual([]);
  });
});

describe('PromiseService', () => {
  let prisma: any;
  let notifications: any;
  let service: PromiseService;
  const booking = (values = {}) => ({
    ...job({ status: 'IN_PROGRESS' }),
    provider: { userId: 'provider', businessName: 'Ada' },
    serviceRequest: { preferredDate: null, title: 'Tap', service: { name: 'Leak fixing' } },
    promise: null,
    ...values,
  });
  beforeEach(() => {
    prisma = {
      booking: { findFirst: jest.fn().mockResolvedValue(booking()) },
      promiseClaim: { create: jest.fn().mockResolvedValue({ id: 'c', reason: 'NO_SHOW', status: 'NEW', createdAt: now }), updateMany: jest.fn().mockResolvedValue({ count: 0 }) },
      user: { findMany: jest.fn().mockResolvedValue([{ id: 'admin' }]) },
    };
    notifications = { notifyMany: jest.fn() };
    service = new PromiseService(prisma, notifications, { log: jest.fn() } as any);
  });

  it('tells the admins and the provider', async () => {
    await service.ask('b', 'client', { reason: 'NO_SHOW', note: 'I waited all day' });
    const [sent] = notifications.notifyMany.mock.calls[0];
    expect(sent.map((item: any) => [item.userId, item.type])).toEqual([['admin', 'PROMISE_ASKED'], ['provider', 'PROMISE_ABOUT_YOU']]);
    expect(JSON.stringify(sent)).not.toContain('I waited all day');
    // An admin is not part of the booking, so the alert must not lead there.
    expect(sent[0].data.bookingId).toBeUndefined();
  });

  it('is one request for each booking', async () => {
    prisma.booking.findFirst.mockResolvedValue(booking({ promise: { reason: 'NO_SHOW', status: 'WORKING', createdAt: now } }));
    expect(await service.ask('b', 'client', { reason: 'NO_SHOW' })).toMatchObject({ reasons: [], claim: { status: 'WORKING' } });
    expect(prisma.promiseClaim.create).not.toHaveBeenCalled();
  });

  it('refuses a wrong reason and someone else’s booking', async () => {
    await expect(service.ask('b', 'client', { reason: 'CANCELLED' })).rejects.toBeInstanceOf(BadRequestException);
    prisma.booking.findFirst.mockResolvedValue(null);
    await expect(service.find('b', 'stranger')).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.booking.findFirst.mock.calls[0][0].where).toEqual({ id: 'b', client: { userId: 'client' } });
  });
});
