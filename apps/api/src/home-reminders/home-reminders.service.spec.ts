import { NotFoundException } from '@nestjs/common';
import { HomeRemindersService, monthsLater } from './home-reminders.service';

const day = (value: string) => new Date(`${value}T00:00:00Z`);

describe('HomeRemindersService', () => {
  let prisma: any;
  const notifications: any = { notify: jest.fn() };
  let service: HomeRemindersService;
  beforeEach(() => {
    jest.clearAllMocks();
    prisma = {
      homeReminder: { count: jest.fn().mockResolvedValue(0), create: jest.fn().mockResolvedValue({ id: 'r' }), findMany: jest.fn(), updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
      booking: { findFirst: jest.fn().mockResolvedValue(null) },
      provider: { findMany: jest.fn().mockResolvedValue([{ id: 'here' }]) },
    };
    service = new HomeRemindersService(prisma, notifications, { register: jest.fn() } as any);
  });

  it('keeps the day of the month', () => {
    expect(monthsLater(day('2027-01-31'), 1)).toEqual(day('2027-02-28'));
    expect(monthsLater(day('2026-12-15'), 6)).toEqual(day('2027-06-15'));
  });

  it('uses only a job of the same person', async () => {
    await expect(service.create('me', { title: 'Tank', everyMonths: 6, bookingId: 'b' })).rejects.toBeInstanceOf(NotFoundException);
    prisma.booking.findFirst.mockResolvedValue({ providerId: 'p', completedAt: day('2020-01-01'), serviceRequest: { serviceId: 's' } });
    await service.create('me', { title: 'Tank', everyMonths: 6, bookingId: 'b' });
    const { data } = prisma.homeReminder.create.mock.calls[0][0];
    expect(data).toMatchObject({ providerId: 'p', serviceId: 's' });
    // An old job must not send a message tomorrow.
    expect(data.nextAt.getTime()).toBeGreaterThan(Date.now());
  });

  it('sends each reminder once and plans the next', async () => {
    const due = { userId: 'me', title: 'Clean the tank', everyMonths: 6, nextAt: day('2027-01-10'), serviceId: null };
    prisma.homeReminder.findMany.mockResolvedValue([{ ...due, id: '1', providerId: 'here' }, { ...due, id: '2', providerId: 'gone' }, { ...due, id: '3', providerId: null }]);
    prisma.homeReminder.updateMany.mockResolvedValueOnce({ count: 1 }).mockResolvedValueOnce({ count: 1 }).mockResolvedValue({ count: 0 });
    expect(await service.sendDue(new Date('2027-01-12T07:00:00Z'))).toBe(2);
    expect(prisma.homeReminder.updateMany.mock.calls[0][0]).toEqual({ where: { id: '1', nextAt: due.nextAt }, data: { nextAt: day('2027-07-12') } });
    expect(notifications.notify.mock.calls.map(([sent]: any) => sent.data.providerId)).toEqual(['here', undefined]);
  });
});
