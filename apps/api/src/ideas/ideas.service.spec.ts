import { NotFoundException } from '@nestjs/common';
import { IdeasService, takeTurns } from './ideas.service';

const photography = { slug: 'events-photography', name: 'Photography' };
const painting = { slug: 'home-services-painting', name: 'Painting' };
const row = (id: string, owner: string, { tag = null as typeof painting | null, offers = [photography], serviceId = null as string | null } = {}) => ({
  id,
  url: `https://files/${id}.jpg`,
  caption: null,
  beforeAfterGroup: null,
  portfolio: {
    id: `job-${owner}`,
    title: `Job of ${owner}`,
    serviceId,
    service: tag && { category: tag },
    provider: {
      id: owner, businessName: owner, logoUrl: null, rating: '4.50', reviewCount: 2, verificationStatus: 'VERIFIED',
      user: { avatarUrl: 'me.jpg' }, location: { city: 'Kigali' },
      services: offers.map((category, index) => ({ serviceId: `s${index}`, service: { category } })),
    },
  },
});

describe('IdeasService', () => {
  let prisma: any;
  let service: IdeasService;
  beforeEach(() => {
    prisma = {
      portfolioImage: { findMany: jest.fn().mockResolvedValue([]), findFirst: jest.fn() },
      portfolio: { findUniqueOrThrow: jest.fn().mockResolvedValue({ description: 'Nice', details: null, link: null, service: null }) },
      savedIdea: { findMany: jest.fn().mockResolvedValue([]), upsert: jest.fn(), deleteMany: jest.fn() },
    };
    service = new IdeasService(prisma);
  });

  it('gives every provider a turn', () => {
    expect(takeTurns(['a1', 'a2', 'a3', 'b1', 'c1', 'c2'], (item) => item[0])).toEqual(['a1', 'b1', 'c1', 'a2', 'c2', 'a3']);
    expect(takeTurns([], String)).toEqual([]);
  });

  it('shows only finished work by providers clients may see', async () => {
    await service.list({});
    const { where } = prisma.portfolioImage.findMany.mock.calls[0][0];
    expect(where).toMatchObject({
      mediaType: 'IMAGE',
      OR: [{ beforeAfterRole: null }, { beforeAfterRole: 'AFTER' }],
      portfolio: { provider: { onboardingStep: 'COMPLETED', services: { some: { isActive: true, service: { isActive: true, category: { isActive: true } } } }, user: { status: { notIn: ['SUSPENDED', 'DEACTIVATED'] } } } },
    });
  });

  it('counts and filters by trade, also for work without a service', async () => {
    prisma.portfolioImage.findMany.mockResolvedValue([
      row('1', 'ann'),
      row('2', 'ann'),
      row('3', 'bob', { tag: painting }),
      row('4', 'cat', { offers: [photography, painting] }),
    ]);
    const all = await service.list({ limit: 2 });
    expect(all.items.map((item) => item.id)).toEqual(['1', '3']);
    expect(all.total).toBe(4);
    // Ann has one trade; Cat has two, so her photo is not guessed.
    expect(all.categories).toEqual([{ ...photography, count: 2 }, { ...painting, count: 1 }]);
    expect(all.items[0].provider).toMatchObject({ rating: 4.5, verified: true, city: 'Kigali', avatarUrl: 'me.jpg' });
    expect(prisma.savedIdea.findMany).not.toHaveBeenCalled();

    prisma.savedIdea.findMany.mockResolvedValue([{ imageId: '2' }]);
    const photos = await service.list({ category: photography.slug }, 'user');
    expect(photos.items.map(({ id, saved }) => [id, saved])).toEqual([['1', false], ['2', true]]);
  });

  it('asks only for a service the provider still offers', async () => {
    prisma.portfolioImage.findFirst.mockResolvedValue(row('1', 'cat', { offers: [photography, painting], serviceId: 'gone' }));
    expect((await service.one('1')).serviceId).toBeNull();
    prisma.portfolioImage.findFirst.mockResolvedValue(row('1', 'cat', { offers: [photography, painting], serviceId: 's1' }));
    expect((await service.one('1')).serviceId).toBe('s1');
    prisma.portfolioImage.findFirst.mockResolvedValue(row('1', 'ann'));
    expect((await service.one('1')).serviceId).toBe('s0');
  });

  it('keeps only a photo that clients can see', async () => {
    prisma.portfolioImage.findFirst.mockResolvedValue(null);
    await expect(service.save('user', 'hidden')).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.savedIdea.upsert).not.toHaveBeenCalled();
    prisma.portfolioImage.findFirst.mockResolvedValue(row('1', 'ann'));
    await expect(service.save('user', '1')).resolves.toEqual({ saved: true });
    await service.forget('user', '1');
    expect(prisma.savedIdea.deleteMany).toHaveBeenCalledWith({ where: { userId: 'user', imageId: '1' } });
  });
});
