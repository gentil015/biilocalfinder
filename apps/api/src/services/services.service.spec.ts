import { ServicesService } from './services.service';

function buildService(id: string, name: string) {
  return {
    id,
    name,
    slug: name.toLowerCase().replace(/\s+/g, '-'),
    description: null,
    isActive: true,
    categoryId: 'cat-1',
    createdAt: new Date('2026-01-01'),
    category: { id: 'cat-1', name: 'Plumbing', slug: 'home-services-plumbing', isActive: true, parent: { id: 'p1', name: 'Home Services', slug: 'home-services' } },
  };
}

describe('ServicesService', () => {
  let service: ServicesService;
  let prisma: any;

  beforeEach(() => {
    prisma = {
      service: { findMany: jest.fn(), findUnique: jest.fn(), count: jest.fn() },
      serviceOffering: { groupBy: jest.fn() },
      $queryRaw: jest.fn().mockResolvedValue([]),
    };
    service = new ServicesService(prisma);
  });

  it('finds the services of a job by the name of the person who does it', async () => {
    prisma.service.findMany.mockResolvedValue([]);
    await service.search({ q: 'umufotozi' } as any);
    expect(prisma.service.findMany.mock.calls[0][0].where.OR).toContainEqual({ category: { slug: 'events-photography' } });
  });

  it('puts cakes before buffets for the word of the client', async () => {
    const catering = { id: 'cat-2', name: 'Catering', slug: 'events-catering', isActive: true };
    prisma.service.findMany.mockResolvedValue(['Buffet catering', 'Wedding cakes'].map((name) => ({ ...buildService(name, name), category: catering })));
    prisma.serviceOffering.groupBy.mockResolvedValue([]);
    const { items } = await service.search({ q: 'gato' } as any);
    expect(items.map(({ name }) => name)).toEqual(['Wedding cakes', 'Buffet catering']);
  });

  it('enriches search results with provider counts and a starting price', async () => {
    prisma.service.findMany.mockResolvedValue([
      buildService('s1', 'Plumbing repair'),
      buildService('s2', 'Plumbing installation'),
    ]);
    prisma.service.count.mockResolvedValue(2);
    prisma.$queryRaw.mockResolvedValue([{ id: 's1', providers: 3 }, { id: 's2', providers: 1 }]);
    prisma.serviceOffering.groupBy
      .mockResolvedValueOnce([
        { serviceId: 's1', currency: 'RWF', _count: { _all: 3 }, _min: { basePrice: 20000 } },
        { serviceId: 's1', currency: 'USD', _count: { _all: 1 }, _min: { basePrice: 15 } },
        { serviceId: 's2', currency: 'RWF', _count: { _all: 1 }, _min: { basePrice: null } },
      ]);

    const result = await service.search({ q: 'plumbing', limit: 10 } as any);

    expect(result.total).toBe(2);
    expect(result.items[0]).toMatchObject({ id: 's1', providerCount: 3, startingPrice: 20000, currency: 'RWF' });
    expect(result.items[1]).toMatchObject({ id: 's2', providerCount: 1, startingPrice: null, currency: null });
    expect(prisma.service.findMany).toHaveBeenCalledWith(expect.objectContaining({ take: 40 }));
  });

  it('ranks exact and prefix name matches above other matches', async () => {
    prisma.service.findMany.mockResolvedValue([
      buildService('s3', 'Drain cleaning'),
      buildService('s2', 'Plumbing repair'),
      buildService('s1', 'Plumbing'),
    ]);
    prisma.service.count.mockResolvedValue(3);
    prisma.serviceOffering.groupBy.mockResolvedValue([]);

    const result = await service.search({ q: 'plumbing', limit: 10 } as any);

    expect(result.total).toBe(3);
    expect(result.items.map((item) => item.id)).toEqual(['s1', 's2', 's3']);
  });

  it('returns zeroed stats when no offerings exist', async () => {
    prisma.service.findUnique.mockResolvedValue(buildService('s1', 'Plumbing'));
    prisma.serviceOffering.groupBy.mockResolvedValue([]);

    const result = await service.findOne('s1');

    expect(result).toMatchObject({ id: 's1', providerCount: 0, startingPrice: null, currency: null });
  });
});
