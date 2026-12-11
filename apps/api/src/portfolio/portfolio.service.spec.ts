import { BadRequestException } from '@nestjs/common';
import { PortfolioService } from './portfolio.service';

describe('PortfolioService portfolio media limits', () => {
  let service: PortfolioService;
  let prisma: {
    portfolio: { findUnique: jest.Mock };
    portfolioImage: { count: jest.Mock; create: jest.Mock };
    $transaction: jest.Mock;
  };
  let providerContext: { resolveForUser: jest.Mock };
  let subscriptions: { assertCanAddPortfolioMedia: jest.Mock };

  beforeEach(() => {
    prisma = {
      portfolio: { findUnique: jest.fn().mockResolvedValue({ id: 'portfolio-1', providerId: 'provider-1' }) },
      portfolioImage: {
        count: jest.fn().mockResolvedValue(0),
        create: jest.fn().mockImplementation(({ data }) => data),
      },
      $transaction: jest.fn(),
    };
    prisma.$transaction.mockImplementation((callback: (tx: unknown) => unknown) => callback(prisma));
    providerContext = {
      resolveForUser: jest.fn().mockResolvedValue({ id: 'provider-1' }),
    };
    subscriptions = {
      assertCanAddPortfolioMedia: jest.fn().mockResolvedValue(undefined),
    };
    service = new PortfolioService(prisma as never, providerContext as never, subscriptions as never);
  });

  it('reserves one photo slot for an ordinary upload', async () => {
    await service.addImage('user-1', 'portfolio-1', {
      url: 'https://cdn/photo.jpg',
      storageKey: 'photo.jpg',
      mediaType: 'IMAGE',
    });

    expect(subscriptions.assertCanAddPortfolioMedia).toHaveBeenCalledWith('provider-1', 'IMAGE', 1, prisma);
    expect(prisma.portfolioImage.create).toHaveBeenCalled();
  });

  it('reserves both photo slots when starting a before/after pair', async () => {
    await service.addImage('user-1', 'portfolio-1', {
      url: 'https://cdn/before.jpg',
      storageKey: 'before.jpg',
      mediaType: 'IMAGE',
      beforeAfterRole: 'BEFORE',
      beforeAfterGroup: 'pair-1',
    });

    expect(subscriptions.assertCanAddPortfolioMedia).toHaveBeenCalledWith('provider-1', 'IMAGE', 2, prisma);
  });

  it('checks video limits for video uploads', async () => {
    await service.addImage('user-1', 'portfolio-1', {
      url: 'https://cdn/work.mp4',
      storageKey: 'work.mp4',
      mediaType: 'VIDEO',
    });

    expect(subscriptions.assertCanAddPortfolioMedia).toHaveBeenCalledWith('provider-1', 'VIDEO', 1, prisma);
  });

  it('does not save media when the plan check rejects it', async () => {
    subscriptions.assertCanAddPortfolioMedia.mockRejectedValue(
      new BadRequestException('Your FREE plan does not include portfolio videos.'),
    );

    await expect(
      service.addImage('user-1', 'portfolio-1', {
        url: 'https://cdn/work.mp4',
        storageKey: 'work.mp4',
        mediaType: 'VIDEO',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(prisma.portfolioImage.create).not.toHaveBeenCalled();
  });
});
