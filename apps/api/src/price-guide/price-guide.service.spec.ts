import { BadRequestException, NotFoundException } from '@nestjs/common';
import { PriceGuideService, spread } from './price-guide.service';

describe('PriceGuideService', () => {
  const dto = { unit: 'JOB' as const, low: 10_000, high: 20_000, withoutParts: true, published: false };
  let prisma: any;
  let service: PriceGuideService;
  beforeEach(() => {
    prisma = {
      service: { count: jest.fn().mockResolvedValue(1), findMany: jest.fn().mockResolvedValue([{ id: 's', name: 'Tap', category: {}, price: null }]) },
      serviceOffering: { findMany: jest.fn().mockResolvedValue([{ serviceId: 's', basePrice: '5000' }, { serviceId: 's', basePrice: '9000' }]) },
      booking: { findMany: jest.fn().mockResolvedValue([]) },
      servicePrice: { upsert: jest.fn(), findMany: jest.fn().mockResolvedValue([]) },
    };
    service = new PriceGuideService(prisma, { log: jest.fn() } as any);
  });

  it('finds the lowest, middle and highest price', () => {
    expect(spread([])).toBeNull();
    expect(spread([9, 1, 5])).toEqual({ count: 3, low: 1, middle: 5, high: 9 });
    expect(spread([1, 5])).toEqual({ count: 2, low: 1, middle: 3, high: 5 });
  });

  it('shows an admin what providers ask', async () => {
    expect(await service.forAdmin()).toMatchObject([{ asked: { count: 2, low: 5000, middle: 7000, high: 9000 }, agreed: null }]);
  });

  it('shows visitors published prices only', async () => {
    await service.published();
    expect(prisma.servicePrice.findMany.mock.calls[0][0].where.published).toBe(true);
  });

  it('refuses a wrong range or service', async () => {
    await expect(service.save('s', 'a', { ...dto, low: 30_000 })).rejects.toBeInstanceOf(BadRequestException);
    prisma.service.count.mockResolvedValue(0);
    await expect(service.save('x', 'a', dto)).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.servicePrice.upsert).not.toHaveBeenCalled();
  });
});
