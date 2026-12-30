import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { isNow } from '../common/kigali-day';
import { translateNotification } from '../notifications/notification-templates';
import { ServiceRequestsService } from '../service-requests/service-requests.service';
import { BookingsService } from './bookings.service';

describe('On the way', () => {
  const build = (booking: object = {}, side: 'CLIENT' | 'PROVIDER' = 'PROVIDER') => {
    const prisma: any = {
      booking: {
        findUnique: jest.fn().mockResolvedValue({ id: 'b', clientId: 'c', providerId: 'p', status: 'CONFIRMED', arrivedAt: null, provider: { businessName: 'Eric' }, client: { userId: 'aline' }, ...booking }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      clientProfile: { findUnique: jest.fn().mockResolvedValue(side === 'CLIENT' ? { id: 'c' } : null) },
    };
    const notifications: any = { notify: jest.fn() };
    const access: any = { userHasAccessToProvider: jest.fn().mockResolvedValue(true) };
    return { service: new BookingsService(prisma, {} as any, notifications, {} as any, {} as any, access), prisma, notifications };
  };

  it('tells the client the time', async () => {
    const { service, notifications } = build();
    const { onTheWayAt, arriveBy } = await service.onTheWay('b', 'eric', 20);
    expect(arriveBy.getTime() - onTheWayAt.getTime()).toBe(20 * 60_000);
    expect(notifications.notify.mock.calls[0][0]).toMatchObject({ userId: 'aline', type: 'BOOKING_ON_THE_WAY', data: { arriveTime: expect.stringMatching(/^\d\d:\d\d$/) } });
  });

  it('sends nothing twice, for the client, or for another state', async () => {
    const twice = build();
    twice.prisma.booking.updateMany.mockResolvedValue({ count: 0 });
    await expect(twice.service.onTheWay('b', 'eric', 20)).rejects.toBeInstanceOf(BadRequestException);
    await twice.service.arrived('b', 'eric');
    expect(twice.notifications.notify).not.toHaveBeenCalled();
    await expect(build({}, 'CLIENT').service.arrived('b', 'aline')).rejects.toBeInstanceOf(ForbiddenException);
    await expect(build({ status: 'IN_PROGRESS' }).service.onTheWay('b', 'eric', 20)).rejects.toBeInstanceOf(BadRequestException);
    await expect(build({ arrivedAt: new Date() }).service.onTheWay('b', 'eric', 20)).rejects.toBeInstanceOf(BadRequestException);
  });
});

describe('Someone now', () => {
  it('is "now" for one day', () => {
    const at = (hours: number) => new Date(Date.now() - hours * 3_600_000);
    expect([isNow({ urgent: true, createdAt: at(1) }), isNow({ urgent: true, createdAt: at(25) }), isNow({ urgent: false, createdAt: at(1) })]).toEqual([true, false, false]);
  });

  it('says it in the message', () => {
    const copy = (data: object) => translateNotification({ type: 'NEW_SERVICE_REQUEST', title: 'x', locale: 'rw', data: { serviceName: 'Plumbing', clientName: 'Aline', ...data } } as any).title;
    expect(copy({ urgent: true })).toBe('Barakeneye Plumbing nonaha');
    expect(copy({})).toBe('Icyifuzo gishya');
  });

  it('stops a client who asks for everybody at once', async () => {
    const prisma: any = {
      clientProfile: { findUnique: jest.fn().mockResolvedValue({ id: 'c' }) },
      service: { findUnique: jest.fn().mockResolvedValue({ id: 's', name: 'Plumbing', isActive: true, categoryId: 'k', category: { isActive: true, slug: 'home-services-plumbing' } }) },
      serviceRequest: { count: jest.fn().mockResolvedValue(3), create: jest.fn() },
    };
    const service = new ServiceRequestsService(prisma, {} as any, {} as any, {} as any, {} as any, {} as any);
    await expect(service.create('u', { serviceId: 's', urgent: true, preferredDate: '2027-01-13' })).rejects.toThrow(/already asked for someone now/);
    expect(prisma.serviceRequest.create).not.toHaveBeenCalled();
  });
});
