import { BadRequestException } from '@nestjs/common';
import { PortfolioService } from './portfolio.service';

describe('PortfolioService portfolio media limits', () => {
  let service: PortfolioService;
  let prisma: {
    portfolio: { findUnique: jest.Mock };
    portfolioImage: { count: jest.Mock; create: jest.Mock; findFirst: jest.Mock; aggregate: jest.Mock };
    $transaction: jest.Mock;
  };
  let providerContext: { resolveForUser: jest.Mock };
  let subscriptions: { assertCanAddPortfolioMedia: jest.Mock };

  beforeEach(() => {
    prisma = {
      portfolio: { findUnique: jest.fn().mockResolvedValue({ id: 'portfolio-1', providerId: 'provider-1' }) },
      portfolioImage: {
        count: jest.fn().mockResolvedValue(0),
        findFirst: jest.fn().mockResolvedValue(null),
        aggregate: jest.fn().mockResolvedValue({ _max: { position: 4 } }),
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
    const storage = {
      statObject: jest.fn().mockResolvedValue({ sizeBytes: 1, mimeType: 'image/jpeg' }),
      getUrl: jest.fn((key: string) => `https://cdn/${key}`),
    };
    service = new PortfolioService(prisma as never, providerContext as never, subscriptions as never, storage as never);
  });

  it('reserves one photo slot for an ordinary upload', async () => {
    await service.addImage('user-1', 'portfolio-1', {
      url: 'https://cdn/photo.jpg',
      storageKey: 'uploads/user-1/photo.jpg',
      mediaType: 'IMAGE',
    });

    expect(subscriptions.assertCanAddPortfolioMedia).toHaveBeenCalledWith('provider-1', 'IMAGE', 1, prisma);
    expect(prisma.portfolioImage.create).toHaveBeenCalled();
  });

  it('stores its own URL and refuses files the caller did not upload', async () => {
    const image = { url: 'https://evil.example/x.jpg', mediaType: 'IMAGE' as const };
    for (const storageKey of ['uploads/user-2/a.jpg', 'verification/user-2/id.pdf', 'uploads/user-1/../user-2/a.jpg']) {
      await expect(service.addImage('user-1', 'portfolio-1', { ...image, storageKey })).rejects.toThrow('Invalid media reference');
    }
    await service.addImage('user-1', 'portfolio-1', { ...image, storageKey: 'uploads/user-1/a.jpg' });
    expect(prisma.portfolioImage.create).toHaveBeenCalledTimes(1);
    expect(prisma.portfolioImage.create.mock.calls[0][0].data.url).toBe('https://cdn/uploads/user-1/a.jpg');
  });

  const photo = { url: 'x', storageKey: 'uploads/user-1/a.jpg' };

  it('puts a new photo last, also after others were removed', async () => {
    await service.addImage('user-1', 'portfolio-1', photo);
    expect(prisma.portfolioImage.create.mock.calls[0][0].data.position).toBe(5);
  });

  it('does not add the same file twice when it is sent again', async () => {
    prisma.portfolioImage.findFirst.mockResolvedValue({ id: 'image-1' });
    await expect(service.addImage('user-1', 'portfolio-1', photo)).resolves.toEqual({ id: 'image-1' });
    expect(prisma.portfolioImage.create).not.toHaveBeenCalled();
  });

  it('tries again when two photos are saved at the same moment', async () => {
    prisma.portfolioImage.create.mockRejectedValueOnce(Object.assign(new Error('conflict'), { code: 'P2034' }));
    await service.addImage('user-1', 'portfolio-1', photo);
    expect(prisma.portfolioImage.create).toHaveBeenCalledTimes(2);
  });

  it('needs one slot when the other half of the pair is already there', async () => {
    prisma.portfolioImage.count.mockResolvedValue(1);
    await service.addImage('user-1', 'portfolio-1', {
      url: 'x',
      storageKey: 'uploads/user-1/before.jpg',
      beforeAfterRole: 'BEFORE',
      beforeAfterGroup: 'g',
    });
    expect(subscriptions.assertCanAddPortfolioMedia).toHaveBeenCalledWith('provider-1', 'IMAGE', 1, prisma);
  });

  it('reserves both photo slots when starting a before/after pair', async () => {
    await service.addImage('user-1', 'portfolio-1', {
      url: 'https://cdn/before.jpg',
      storageKey: 'uploads/user-1/before.jpg',
      mediaType: 'IMAGE',
      beforeAfterRole: 'BEFORE',
      beforeAfterGroup: 'pair-1',
    });

    expect(subscriptions.assertCanAddPortfolioMedia).toHaveBeenCalledWith('provider-1', 'IMAGE', 2, prisma);
  });

  it('checks video limits for video uploads', async () => {
    await service.addImage('user-1', 'portfolio-1', {
      url: 'https://cdn/work.mp4',
      storageKey: 'uploads/user-1/work.mp4',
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
        storageKey: 'uploads/user-1/work.mp4',
        mediaType: 'VIDEO',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(prisma.portfolioImage.create).not.toHaveBeenCalled();
  });
});
