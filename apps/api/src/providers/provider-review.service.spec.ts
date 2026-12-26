import { ConflictException } from '@nestjs/common';
import { needsReview, ProviderReviewService } from './provider-review.service';

const ELECTRICAL = 'home-services-electrical';

describe('needsReview', () => {
  it('remembers an approval for the same type and the same work only', () => {
    expect(needsReview('BUSINESS', [], [{ providerType: 'BUSINESS', categories: [] }])).toBe(false);
    expect(needsReview('AGENCY', [], [{ providerType: 'BUSINESS', categories: [] }])).toBe(true);
    // An approved cleaning business that adds electrical work is asked again.
    expect(needsReview('BUSINESS', [ELECTRICAL], [{ providerType: 'BUSINESS', categories: ['home-services-cleaning'] }])).toBe(true);
    expect(needsReview('INDIVIDUAL', [ELECTRICAL], [{ providerType: 'INDIVIDUAL', categories: [ELECTRICAL] }])).toBe(false);
  });
});

describe('ProviderReviewService.request', () => {
  const provider: any = { id: 'p-2', userId: 'u-1', providerType: 'BUSINESS', businessName: 'B' };
  const build = (waiting: unknown) => {
    const providerApplication = { findFirst: jest.fn().mockResolvedValue(waiting), create: jest.fn(() => ({ id: 'a-1' })), update: jest.fn() };
    return { providerApplication, service: new ProviderReviewService({ providerApplication } as any, { log: jest.fn() } as any) };
  };

  it('refreshes the entry already waiting instead of adding a second', async () => {
    const { service, providerApplication } = build({ id: 'a-0', providerId: 'p-2' });
    await service.request(provider, []);
    expect(providerApplication.update).toHaveBeenCalled();
    expect(providerApplication.create).not.toHaveBeenCalled();
  });

  it('says so when another business of the same person is waiting', async () => {
    await expect(build({ id: 'a-0', providerId: 'p-1' }).service.request(provider, [])).rejects.toBeInstanceOf(ConflictException);
  });
});
