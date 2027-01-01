import { goalLine } from './goal-words';
import { WeeklyGoalService, missingForTop } from './weekly-goal.service';

describe('WeeklyGoalService', () => {
  const ready = {
    logoUrl: 'logo', locationId: 'l', user: { avatarUrl: null },
    services: [{ basePrice: 5000, _count: { images: 0 } }],
    _count: { availabilities: 1, portfolios: 1, serviceAreas: 0 },
  };
  const build = ({ waiting = 0, provider = ready, added = 0, room = null as number | null } = {}) =>
    new WeeklyGoalService(
      {
        serviceRequest: { count: jest.fn().mockResolvedValue(waiting) },
        provider: { findUniqueOrThrow: jest.fn().mockResolvedValue(provider) },
        portfolioImage: { count: jest.fn().mockResolvedValue(added) },
      } as any,
      {} as any,
      { portfolioPhotoRoom: jest.fn().mockResolvedValue(room) } as any,
    ).goal('p');

  it('puts waiting people first, then the profile, then photos', async () => {
    expect(await build({ waiting: 2 })).toEqual({ step: 'reply', left: 2, total: 2 });
    expect(await build({ provider: { ...ready, services: [{ basePrice: null as any, _count: { images: 0 } }] } })).toMatchObject({ step: 'price' });
    expect(await build({ added: 1 })).toEqual({ step: 'photos', left: 2, total: 3 });
    expect(await build({ added: 3 })).toBeNull();
  });

  it('never asks for photos the plan does not allow', async () => {
    expect(await build({ added: 1, room: 1 })).toEqual({ step: 'photos', left: 1, total: 2 });
    expect(await build({ room: 0 })).toBeNull();
  });

  it('says it in the language of the reader', () => {
    expect(goalLine({ step: 'photos', left: 2 }, 'rw')).toContain('2');
    expect(goalLine({ step: 'reply', left: 1 }, 'de')).toContain('1');
  });
});

describe('missingForTop', () => {
  const ready: any = {
    logoUrl: 'x',
    locationId: 'l',
    user: { avatarUrl: null },
    services: [{ basePrice: 1, _count: { images: 1 } }],
    _count: { availabilities: 1, portfolios: 1, serviceAreas: 1 },
    availabilityStatus: 'AVAILABLE',
    verificationStatus: 'VERIFIED',
    yearsOfExperience: 2,
    reviewCount: 1,
  };

  it('has nothing to say to a provider who did it all', () => {
    expect(missingForTop(ready)).toEqual([]);
    expect(missingForTop({ ...ready, verificationStatus: 'PENDING' })).toEqual([]);
  });

  it('names what search counts as well as what clients look at', () => {
    const fresh = { ...ready, availabilityStatus: 'BUSY', verificationStatus: 'UNVERIFIED', yearsOfExperience: 0, reviewCount: 0 };
    expect(missingForTop(fresh)).toEqual(['available', 'verify', 'experience', 'review']);
    expect(missingForTop({ ...fresh, _count: { ...ready._count, availabilities: 0 } })[0]).toBe('hours');
  });
});
