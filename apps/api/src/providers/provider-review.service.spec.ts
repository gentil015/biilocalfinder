import { ConflictException } from '@nestjs/common';
import { licenceState, needsTypeReview, ProviderReviewService } from './provider-review.service';

const ELECTRICAL = 'home-services-electrical';
const NOW = new Date('2027-01-10T10:00:00Z');
const day = (n: number) => new Date(NOW.getTime() + n * 86_400_000);
const permit = (status: string, expiresAt: Date | null = day(200), decisionNote: string | null = null) => ({
  status,
  expiresAt,
  decisionNote,
});
const state = (records: ReturnType<typeof permit>[], grace: Date | null = null) =>
  licenceState(ELECTRICAL, records, grace, NOW);

describe('needsTypeReview', () => {
  it('asks once for each kind of company', () => {
    expect(needsTypeReview('INDIVIDUAL')).toBe(false);
    expect(needsTypeReview('BUSINESS')).toBe(true);
    expect(needsTypeReview('BUSINESS', [{ providerType: 'BUSINESS' }])).toBe(false);
    expect(needsTypeReview('AGENCY', [{ providerType: 'BUSINESS' }])).toBe(true);
  });
});

describe('licenceState', () => {
  it.each([
    ['nothing sent', [], null, 'MISSING', false],
    ['sent', [permit('PENDING')], null, 'WAITING', false],
    ['approved', [permit('VERIFIED')], null, 'VALID', true],
    ['ended, before the sweep ran', [permit('VERIFIED', day(-1))], null, 'EXPIRED', false],
    ['refused', [permit('REJECTED')], null, 'REJECTED', false],
    ['taken away', [permit('SUSPENDED'), permit('VERIFIED')], day(10), 'SUSPENDED', false],
    ['renewal sent while the old one runs', [permit('PENDING'), permit('VERIFIED', day(10))], null, 'WAITING', true],
    ['renewal refused while the old one runs', [permit('REJECTED'), permit('VERIFIED', day(10))], null, 'VALID', true],
    ['live before the rule, in time', [], day(10), 'MISSING', true],
    ['live before the rule, too late', [], day(-1), 'MISSING', false],
    ['live before the rule, sent in time and still waiting', [permit('PENDING')], day(-1), 'WAITING', true],
  ] as const)('%s', (_name, records, grace, status, allowed) => {
    expect(state([...records], grace)).toMatchObject({ status, allowed });
  });

  it('takes a new permit only near the end of the current one', () => {
    expect(state([permit('VERIFIED', day(31))]).canSend).toBe(false);
    expect(state([permit('VERIFIED', day(29))]).canSend).toBe(true);
    expect(state([permit('SUSPENDED')]).canSend).toBe(false);
  });

  it('shows why a renewal was refused', () => {
    expect(state([permit('REJECTED', day(300), 'Blurry photo'), permit('VERIFIED', day(10))]).note).toBe('Blurry photo');
  });
});

describe('ProviderReviewService.request', () => {
  const provider: any = { id: 'p-2', userId: 'u-1', providerType: 'BUSINESS', businessName: 'B' };
  const build = (waiting: unknown) => {
    const providerApplication = { findFirst: jest.fn().mockResolvedValue(waiting), create: jest.fn(() => ({ id: 'a-1' })), update: jest.fn() };
    return { providerApplication, service: new ProviderReviewService({ providerApplication, verificationRecord: { findMany: jest.fn().mockResolvedValue([{ categorySlug: ELECTRICAL }]) } } as any, { log: jest.fn() } as any) };
  };

  it('refreshes the entry already waiting instead of adding a second', async () => {
    const { service, providerApplication } = build({ id: 'a-0', providerId: 'p-2' });
    await service.request(provider, []);
    // Work with a permit waiting is always part of what the admin decides on.
    expect(providerApplication.update.mock.calls[0][0].data.categories).toEqual([ELECTRICAL]);
    expect(providerApplication.create).not.toHaveBeenCalled();
  });

  it('says so when another business of the same person is waiting', async () => {
    await expect(build({ id: 'a-0', providerId: 'p-1' }).service.request(provider, [])).rejects.toBeInstanceOf(ConflictException);
  });
});
