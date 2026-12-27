import { goalLine } from './goal-words';
import { WeeklyGoalService } from './weekly-goal.service';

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
