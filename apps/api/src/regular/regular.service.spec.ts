import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { RegularService } from './regular.service';

const DAY = 86400_000;
const soon = (days: number) => new Date(Date.now() + days * DAY);

function setup({ side = 'CLIENT', status = 'ASKED', booking = 'COMPLETED', offered = true, restricted = false, nextAt = soon(3) } = {}) {
  const row: any = {
    id: 'g1', clientId: 'cp1', providerId: 'p1', serviceId: 's1', firstBookingId: 'b1', every: 'WEEK', status, startAt: nextAt, nextAt,
    price: 15000, currency: 'RWF', createdAt: new Date(), answeredAt: null,
    service: { name: 'Cleaning' },
    client: { userId: 'client-user', user: { firstName: 'Aline' } },
    provider: { userId: 'provider-user', businessName: 'Keza Clean' },
    firstBooking: {
      expectedMinutes: 120, branchId: null, agreement: null, assignedMembership: null,
      quote: { includedItems: [], excludedItems: [], description: null, materials: null, estimatedDuration: null },
      serviceRequest: { title: 'Clean the house', description: 'Three rooms', locationNote: 'Remera', attributeSnapshots: [] },
    },
  };
  const create = (id: string) => jest.fn().mockResolvedValue({ id });
  const prisma: any = {
    service: { findMany: jest.fn().mockResolvedValue([]) },
    regularBooking: {
      create: jest.fn().mockResolvedValue({ id: 'g1' }),
      findUnique: jest.fn(async () => ({ ...row })),
      findMany: jest.fn(async () => [{ ...row }]),
      // Like the database: only a row in the asked-for state changes.
      updateMany: jest.fn(async ({ where, data }: any) => {
        const wanted = typeof where.status === 'string' ? [where.status] : where.status.in;
        if (!wanted.includes(row.status) || (where.nextAt && +where.nextAt !== +row.nextAt)) return { count: 0 };
        Object.assign(row, data);
        return { count: 1 };
      }),
    },
    booking: {
      findUnique: jest.fn().mockResolvedValue({ id: 'b1', clientId: 'cp1', providerId: 'p1', status: booking, agreedPrice: 15000, currency: 'RWF', serviceRequest: { serviceId: 's1' } }),
      findMany: jest.fn().mockResolvedValue([{ id: 'v1' }, { id: 'v2' }]),
      create: create('visit'),
    },
    serviceRequest: { create: create('r2') },
    quote: { create: create('q2') },
    priceAgreement: { create: create('a2') },
    provider: { findFirst: jest.fn().mockResolvedValue(offered ? { userId: 'provider-user' } : null) },
    clientProfile: { findFirst: jest.fn().mockResolvedValue({ userId: 'client-user' }) },
    accountRestriction: { findFirst: jest.fn().mockResolvedValue(restricted ? { id: 'x' } : null) },
  };
  prisma.$transaction = (run: any) => run(prisma);
  const bookings: any = { assertParticipant: jest.fn().mockResolvedValue({ role: side }), updateStatus: jest.fn().mockResolvedValue({}) };
  const notifications: any = { notify: jest.fn() };
  const regular = new RegularService(prisma, bookings, notifications, { getProviderIdsForUser: jest.fn().mockResolvedValue([]) } as any, { register: jest.fn() } as any);
  const told = () => notifications.notify.mock.calls.map(([item]: any) => [item.userId, item.type]);
  return { row, prisma, bookings, notifications, regular, told };
}
const wish = { bookingId: 'b1', every: 'WEEK' as const, startAt: soon(3).toISOString() };

describe('asking for regular work', () => {
  it('takes the agreed price of the finished job and tells the provider', async () => {
    const { regular, prisma, told } = setup();
    await regular.ask('client-user', wish);
    expect(prisma.regularBooking.create.mock.calls[0][0].data).toMatchObject({ price: 15000, serviceId: 's1', firstBookingId: 'b1' });
    expect(told()).toEqual([['provider-user', 'BOOKING_REGULAR_ASKED']]);
    expect(prisma.booking.create).not.toHaveBeenCalled();
  });

  it('is refused for a provider, before one finished job, for a wrong day, or when one may not work here', async () => {
    await expect(setup({ side: 'PROVIDER' }).regular.ask('u', wish)).rejects.toThrow(ForbiddenException);
    await expect(setup({ booking: 'CONFIRMED' }).regular.ask('u', wish)).rejects.toThrow('Finish one job first');
    for (const days of [-1, 200]) await expect(setup().regular.ask('u', { ...wish, startAt: soon(days).toISOString() })).rejects.toThrow('Choose a first day');
    for (const problem of [{ offered: false }, { restricted: true }]) await expect(setup(problem).regular.ask('u', wish)).rejects.toThrow('cannot take this work');
  });

  it('says so when there is one already', async () => {
    const { regular, prisma, told } = setup();
    prisma.regularBooking.create.mockRejectedValue(Object.assign(new Error(), { code: 'P2002' }));
    await expect(regular.ask('client-user', wish)).rejects.toThrow('already have');
    expect(told()).toEqual([]);
  });
});

describe('the answer', () => {
  it('yes books the first visit once, as an ordinary confirmed booking', async () => {
    const { regular, prisma, row, told } = setup({ side: 'PROVIDER' });
    const first = row.nextAt;
    await regular.answer('provider-user', 'g1', true);
    expect(prisma.booking.create.mock.calls[0][0].data).toMatchObject({ status: 'CONFIRMED', regularId: 'g1', agreedPrice: 15000, scheduledAt: first });
    expect(row).toMatchObject({ status: 'ACTIVE', nextAt: new Date(+first + 7 * DAY) });
    expect(told()).toEqual([['client-user', 'BOOKING_REGULAR_YES']]);
    await expect(regular.answer('provider-user', 'g1', true)).rejects.toThrow(BadRequestException);
    expect(prisma.booking.create).toHaveBeenCalledTimes(1);
  });

  it('no books nothing; the client cannot answer', async () => {
    const { regular, prisma, row, told } = setup({ side: 'PROVIDER' });
    await regular.answer('provider-user', 'g1', false);
    expect(row.status).toBe('DECLINED');
    expect(told()).toEqual([['client-user', 'BOOKING_REGULAR_NO']]);
    expect(prisma.booking.create).not.toHaveBeenCalled();
    await expect(setup().regular.answer('client-user', 'g1', true)).rejects.toThrow(ForbiddenException);
  });
});

describe('the visits', () => {
  it('books a visit once when two copies of the server run', async () => {
    const { regular, prisma, notifications } = setup({ status: 'ACTIVE' });
    await Promise.all([regular.bookDue(), regular.bookDue()]);
    expect(prisma.booking.create).toHaveBeenCalledTimes(1);
    expect(notifications.notify).toHaveBeenCalledTimes(2);
  });

  it('does not book a day that is past', async () => {
    const past = soon(-10);
    const { regular, prisma } = setup({ status: 'ACTIVE', nextAt: past });
    await regular.bookDue();
    expect(prisma.booking.create.mock.calls[0][0].data.scheduledAt).toEqual(new Date(+past + 14 * DAY));
  });

  it('ends, and tells both, when the provider no longer offers the work', async () => {
    const { regular, row, prisma, told } = setup({ status: 'ACTIVE', offered: false });
    await regular.bookDue();
    expect(row.status).toBe('ENDED');
    expect(told()).toEqual([['client-user', 'BOOKING_REGULAR_STOPPED'], ['provider-user', 'BOOKING_REGULAR_STOPPED']]);
    expect(prisma.booking.create).not.toHaveBeenCalled();
  });
});

describe('stopping', () => {
  it('cancels every planned visit with one message, also when one of them fails', async () => {
    const { regular, bookings, told } = setup({ status: 'ACTIVE' });
    bookings.updateStatus.mockRejectedValueOnce(new Error('started'));
    await regular.stop('client-user', 'g1');
    expect(bookings.updateStatus.mock.calls.map((call: any) => [call[0], call[3]])).toEqual([['v1', { quiet: true }], ['v2', { quiet: true }]]);
    expect(told()).toEqual([['provider-user', 'BOOKING_REGULAR_STOPPED']]);
  });

  it('takes back a wish without a message', async () => {
    const { regular, told } = setup();
    await regular.stop('client-user', 'g1');
    expect(told()).toEqual([]);
  });
});
