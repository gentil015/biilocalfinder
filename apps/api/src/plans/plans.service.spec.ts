import { BadRequestException, NotFoundException } from '@nestjs/common';
import { bestService } from './event-kinds';
import { PlansService } from './plans.service';

const item = (key: string, serviceRequest: unknown = null, done = false) => ({ id: key, key, name: null, done, serviceRequest });
const request = (status: string, quotes = 0, booking: unknown = null) => ({ id: 'r', status, _count: { quotes }, booking });
const booking = (status: string) => ({ id: 'b', status, agreedPrice: '150000', currency: 'RWF', provider: { businessName: 'Ineza' } });
const offer = (providerId: string, name: string, slug = 'events-photography') => ({ providerId, service: { id: name, name, category: { slug, name: 'Photography' } } });

describe('PlansService', () => {
  let prisma: any;
  let service: PlansService;
  const plan = (items: unknown[]) => ({ id: 'p', kind: 'WEDDING', date: new Date('2027-03-20'), guests: 150, place: 'Kigali', items });
  beforeEach(() => {
    prisma = {
      eventPlan: { findFirst: jest.fn(), create: jest.fn().mockResolvedValue({ id: 'p' }), count: jest.fn().mockResolvedValue(0), update: jest.fn() },
      eventPlanItem: { findFirst: jest.fn().mockResolvedValue({ planId: 'p' }), create: jest.fn(), update: jest.fn(), delete: jest.fn() },
      serviceOffering: { findMany: jest.fn().mockResolvedValue([]) },
      serviceRequest: { count: jest.fn().mockResolvedValue(1) },
    };
    service = new PlansService(prisma);
  });

  it('reads the progress from the request and the booking', async () => {
    prisma.eventPlan.findFirst.mockResolvedValue(
      plan([
        item('venue'),
        item('cake', null, true),
        item('photography', request('OPEN')),
        item('catering', request('QUOTED', 2)),
        item('decoration', request('BOOKED', 0, booking('CONFIRMED'))),
        item('dj', request('BOOKED', 0, booking('CANCELLED'))),
        item('mc', request('CANCELLED')),
      ]),
    );
    const shown = await service.one('me', 'p');
    expect(shown.items.map(({ state }) => state)).toEqual(['open', 'done', 'asked', 'prices', 'booked', 'open', 'open']);
    expect(shown).toMatchObject({ date: '2027-03-20', agreed: [{ currency: 'RWF', amount: 150000 }] });
    expect(shown.more).toEqual(['planner', 'car', 'clothes', 'invitations', 'cleaning']);
  });

  it('counts people, not services, and suggests a service for the event', async () => {
    prisma.eventPlan.findFirst.mockResolvedValue(plan([item('photography'), item('car')]));
    prisma.serviceOffering.findMany.mockResolvedValue([offer('a', 'Event photography'), offer('a', 'Wedding photography'), offer('b', 'Portrait photography')]);
    const [photos, car] = (await service.one('me', 'p')).items;
    expect(photos.category).toMatchObject({ providers: 2, service: { name: 'Wedding photography' } });
    expect(car.category).toBeNull();
    expect(bestService('BIRTHDAY', [{ name: 'Club DJ' }, { name: 'Party DJ' }])?.name).toBe('Party DJ');
    expect(bestService('MEETING', [{ name: 'Portrait photography' }])?.name).toBe('Portrait photography');
  });

  it('does not count a band as an MC', async () => {
    prisma.eventPlan.findFirst.mockResolvedValue(plan([item('mc')]));
    prisma.serviceOffering.findMany.mockResolvedValue([offer('a', 'Live band', 'events-mc-entertainment')]);
    expect((await service.one('me', 'p')).items[0].category).toBeNull();
    prisma.serviceOffering.findMany.mockResolvedValue([offer('a', 'Live band', 'events-mc-entertainment'), offer('b', 'Wedding MC', 'events-mc-entertainment')]);
    expect((await service.one('me', 'p')).items[0].category).toMatchObject({ providers: 1, service: { name: 'Wedding MC' } });
  });

  it('offers a cake and clothes, but not a buffet or curtains', async () => {
    prisma.eventPlan.findFirst.mockResolvedValue(plan([item('cake'), item('clothes')]));
    const asked = async (...offers: unknown[]) => {
      prisma.serviceOffering.findMany.mockResolvedValue(offers);
      return (await service.one('me', 'p')).items.map(({ category }) => category?.service.name ?? null);
    };
    expect(await asked(offer('a', 'Buffet service', 'events-catering'), offer('b', 'Curtain making', 'beauty-tailoring-and-clothes'))).toEqual([null, null]);
    expect(await asked(offer('a', 'Wedding cakes', 'events-catering'), offer('b', 'Wedding clothes hire', 'beauty-tailoring-and-clothes'))).toEqual(['Wedding cakes', 'Wedding clothes hire']);
  });

  it('offers a car for the event, but not driving lessons', async () => {
    prisma.eventPlan.findFirst.mockResolvedValue(plan([item('car')]));
    prisma.serviceOffering.findMany.mockResolvedValue([offer('a', 'Driving lessons', 'transport-drivers')]);
    expect((await service.one('me', 'p')).items[0].category).toBeNull();
    prisma.serviceOffering.findMany.mockResolvedValue([offer('a', 'Car with a driver', 'transport-drivers'), offer('b', 'Wedding car with a driver', 'transport-drivers')]);
    expect((await service.one('me', 'p')).items[0].category).toMatchObject({ providers: 2, service: { name: 'Wedding car with a driver' } });
  });

  it('starts with the usual things for the event', async () => {
    prisma.eventPlan.findFirst.mockResolvedValue(plan([]));
    await service.create('me', { kind: 'BIRTHDAY', date: '2027-03-20' });
    const { data } = prisma.eventPlan.create.mock.calls[0][0];
    expect(data.items.create[0]).toEqual({ key: 'cake', position: 0 });
    expect(data.date).toEqual(new Date('2027-03-20T00:00:00Z'));
    await expect(service.create('me', { kind: 'BIRTHDAY', date: '2027-02-31' })).rejects.toBeInstanceOf(BadRequestException);
  });

  it('links only a request of the same person', async () => {
    prisma.serviceRequest.count.mockResolvedValue(0);
    await expect(service.updateItem('me', 'i', { requestId: 'other' })).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.eventPlanItem.update).not.toHaveBeenCalled();
    prisma.eventPlanItem.findFirst.mockResolvedValue(null);
    await expect(service.removeItem('me', 'i')).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.eventPlanItem.delete).not.toHaveBeenCalled();
  });
});
