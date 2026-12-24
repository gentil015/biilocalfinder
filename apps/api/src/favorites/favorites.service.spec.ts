import { BadRequestException, NotFoundException } from '@nestjs/common';
import { FavoritesService } from './favorites.service';

describe('FavoritesService', () => {
  let service: FavoritesService;
  let prisma: any;
  let interactions: { record: jest.Mock };

  beforeEach(() => {
    prisma = {
      favorite: {
        findUnique: jest.fn(),
        findMany: jest.fn(),
        create: jest.fn(),
        delete: jest.fn(),
      },
      provider: { findUnique: jest.fn() },
    };
    interactions = { record: jest.fn().mockResolvedValue(undefined) };
    service = new FavoritesService(prisma, interactions as any);
  });

  it('lists only the current user\'s favorites, newest first, with provider details', async () => {
    await service.list('user-1');

    const query = prisma.favorite.findMany.mock.calls[0][0];
    expect(query).toMatchObject({ where: { userId: 'user-1' }, orderBy: { createdAt: 'desc' }, take: 100 });
    // Only card details: never the full row or the exact address.
    const { select } = query.include.provider;
    expect(select).toMatchObject({ id: true, businessName: true, location: { select: { city: true, country: true } } });
    expect(select).not.toHaveProperty('phone');
    expect(select).not.toHaveProperty('addressLine');
  });

  it('adds a favorite once and records the interaction for personalization', async () => {
    prisma.provider.findUnique.mockResolvedValue({ id: 'provider-1' });
    prisma.favorite.findUnique.mockResolvedValue(null);
    prisma.favorite.create.mockResolvedValue({ id: 'fav-1', userId: 'user-1', providerId: 'provider-1' });

    await expect(service.add('user-1', 'provider-1')).resolves.toMatchObject({ id: 'fav-1' });
    expect(interactions.record).toHaveBeenCalledWith('user-1', 'FAVORITE_PROVIDER', 'PROVIDER', 'provider-1');
  });

  it('does not duplicate an existing favorite', async () => {
    prisma.provider.findUnique.mockResolvedValue({ id: 'provider-1' });
    prisma.favorite.findUnique.mockResolvedValue({ id: 'fav-1' });

    await service.add('user-1', 'provider-1');

    expect(prisma.favorite.create).not.toHaveBeenCalled();
    expect(interactions.record).not.toHaveBeenCalled();
  });

  it('rejects adding a provider that does not exist', async () => {
    prisma.provider.findUnique.mockResolvedValue(null);

    await expect(service.add('user-1', 'missing')).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.favorite.create).not.toHaveBeenCalled();
  });

  it('removes a favorite and records the unfavorite interaction', async () => {
    prisma.favorite.findUnique.mockResolvedValue({ id: 'fav-1' });

    await expect(service.remove('user-1', 'provider-1')).resolves.toEqual({ success: true });
    expect(prisma.favorite.delete).toHaveBeenCalledWith({ where: { id: 'fav-1' } });
    expect(interactions.record).toHaveBeenCalledWith('user-1', 'UNFAVORITE_PROVIDER', 'PROVIDER', 'provider-1');
  });

  it('does not delete when the caller has not favorited the provider', async () => {
    prisma.favorite.findUnique.mockResolvedValue(null);

    await expect(service.remove('user-1', 'provider-1')).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.favorite.delete).not.toHaveBeenCalled();
  });
});
