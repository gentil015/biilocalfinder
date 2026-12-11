import { BadRequestException } from '@nestjs/common';
import { SubscriptionsService } from './subscriptions.service';

describe('SubscriptionsService portfolio media limits', () => {
  let service: SubscriptionsService;
  let prisma: {
    subscriptionPlan: { findUnique: jest.Mock };
    serviceOffering: { count: jest.Mock };
    portfolioImage: { count: jest.Mock };
  };

  const plan = (overrides: Record<string, unknown>) => ({
    id: 'plan-1',
    name: 'FREE',
    maxPortfolioImages: 3,
    maxPortfolioVideos: 0,
    entitlements: [],
    ...overrides,
  });

  beforeEach(() => {
    prisma = {
      subscriptionPlan: { findUnique: jest.fn() },
      serviceOffering: { count: jest.fn().mockResolvedValue(0) },
      portfolioImage: { count: jest.fn().mockResolvedValue(0) },
    };
    service = new SubscriptionsService(
      prisma as never,
      {} as never,
      {} as never,
      {} as never,
    );
    jest.spyOn(service, 'ensureFreeSubscription').mockResolvedValue({ planId: 'plan-1' } as never);
  });

  it('blocks a before/after pair when only one photo slot remains', async () => {
    prisma.subscriptionPlan.findUnique.mockResolvedValue(plan({}));
    prisma.portfolioImage.count.mockResolvedValue(2);

    await expect(service.assertCanAddPortfolioMedia('provider-1', 'IMAGE', 2)).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('allows an ordinary photo while a slot remains', async () => {
    prisma.subscriptionPlan.findUnique.mockResolvedValue(plan({}));
    prisma.portfolioImage.count.mockResolvedValue(2);

    await expect(service.assertCanAddPortfolioMedia('provider-1', 'IMAGE', 1)).resolves.toBeDefined();
  });

  it('blocks every video on a plan with a zero video allowance', async () => {
    prisma.subscriptionPlan.findUnique.mockResolvedValue(plan({ name: 'FREE' }));

    await expect(service.assertCanAddPortfolioMedia('provider-1', 'VIDEO', 1)).rejects.toThrow(
      /does not include portfolio video/i,
    );
  });

  it('uses the entitlement value over the plan column', async () => {
    prisma.subscriptionPlan.findUnique.mockResolvedValue(
      plan({
        name: 'STANDARD',
        maxPortfolioVideos: 0,
        entitlements: [{ featureKey: 'max_portfolio_videos', numericValue: 3 }],
      }),
    );
    prisma.portfolioImage.count.mockResolvedValue(2);

    await expect(service.assertCanAddPortfolioMedia('provider-1', 'VIDEO', 1)).resolves.toBeDefined();
  });

  it('treats a missing limit as unlimited', async () => {
    prisma.subscriptionPlan.findUnique.mockResolvedValue(
      plan({ name: 'AGENCY', maxPortfolioImages: null, entitlements: [] }),
    );
    prisma.portfolioImage.count.mockResolvedValue(500);

    await expect(service.assertCanAddPortfolioMedia('provider-1', 'IMAGE', 1)).resolves.toBeDefined();
  });

  it('reports photo and video usage in the subscription usage payload', async () => {
    (service as unknown as { providerContext: unknown }).providerContext = {
      resolveForUser: jest.fn().mockResolvedValue({ id: 'provider-1' }),
    };
    prisma.subscriptionPlan.findUnique.mockResolvedValue(plan({}));
    prisma.serviceOffering.count.mockResolvedValue(1);
    prisma.portfolioImage.count.mockImplementation(({ where }: { where: { mediaType: string } }) =>
      Promise.resolve(where.mediaType === 'IMAGE' ? 2 : 0),
    );

    const usage = await service.usage('user-1');

    expect(usage).toMatchObject({
      publishedServices: 1,
      portfolioImages: 2,
      maxPortfolioImages: 3,
      remainingPortfolioImageSlots: 1,
      portfolioVideos: 0,
      maxPortfolioVideos: 0,
      remainingPortfolioVideoSlots: 0,
    });
  });
});
