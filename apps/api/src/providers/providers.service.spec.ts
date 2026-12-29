import { BadRequestException } from '@nestjs/common';
import { ProvidersService } from './providers.service';

describe('ProvidersService — onboarding', () => {
  let service: ProvidersService;
  let prisma: any;
  let review: any;

  function baseProvider(overrides: Record<string, any> = {}) {
    return {
      id: 'provider-1',
      userId: 'user-1',
      workspaceId: 'workspace-1',
      businessName: 'Jane Doe',
      bio: null,
      phone: null,
      registrationNumber: null,
      representativeName: null,
      teamSize: null,
      logoUrl: null,
      providerType: null,
      onboardingStep: 'TYPE_SELECTION',
      locationId: null,
      ...overrides,
    };
  }

  beforeEach(() => {
    prisma = {
      provider: { findUnique: jest.fn(), update: jest.fn((args) => args.data) },
      workspace: { update: jest.fn((args) => args.data) },
      user: { findUnique: jest.fn(), findFirst: jest.fn().mockResolvedValue({ id: 'owner' }), update: jest.fn((args) => args.data) },
      accountRestriction: { findFirst: jest.fn().mockResolvedValue(null) },
      contactVerificationCode: { updateMany: jest.fn() },
      // Lets the service's transaction callbacks run against the same mocks.
      $transaction: jest.fn((cb: any) => cb(prisma)),
      booking: { count: jest.fn().mockResolvedValue(0) },
      serviceRequest: { count: jest.fn().mockResolvedValue(0) },
      serviceOffering: { count: jest.fn().mockResolvedValue(0) },
      providerTeamMember: { create: jest.fn(), findMany: jest.fn(), findUnique: jest.fn(), delete: jest.fn() },
    };
    review = {
      isNeeded: jest.fn().mockResolvedValue(false),
      licences: jest.fn().mockResolvedValue([]),
      missingLicences: jest.fn().mockResolvedValue([]),
      offeredCategories: jest.fn().mockResolvedValue([]),
      request: jest.fn(),
      withdraw: jest.fn(),
    };
    service = new ProvidersService(prisma, {} as any, {
      summaryForProvider: jest.fn().mockResolvedValue(null),
      summariesForProviders: jest.fn().mockResolvedValue(new Map()),
    } as any, {
      record: jest.fn(),
    } as any, {
      // Delegates through the same prisma.provider.findUnique mock every
      // test in this file already sets up, so getOwnProviderRow's switch
      // to ProviderContextService needs no changes to those ~16 existing
      // `prisma.provider.findUnique.mockResolvedValue(...)` fixtures.
      resolveForUser: jest.fn((userId: string) => prisma.provider.findUnique({ where: { userId } })),
    } as any, review);
  });

  describe('getPublicProfile of a suspended account', () => {
    beforeEach(() => {
      prisma.provider.findUnique.mockResolvedValue({ id: 'p1', userId: 'owner', onboardingStep: 'COMPLETED' });
      prisma.user.findFirst.mockResolvedValue(null);
    });

    it('is not found by clients', async () => {
      await expect(service.getPublicProfile('p1', 'client')).rejects.toThrow('Provider not found');
      expect(prisma.user.findFirst.mock.calls[0][0].where).toMatchObject({
        providers: { some: { id: 'p1' } },
        status: { notIn: ['SUSPENDED', 'DEACTIVATED'] },
      });
    });

    it('is still open to its owner', async () => {
      prisma.provider.findUnique.mockResolvedValue({ ...baseProvider({ onboardingStep: 'COMPLETED' }), id: 'p1', userId: 'owner', location: null, services: [], serviceAreas: [], portfolios: [], reviews: [], user: {} });
      await expect(service.getPublicProfile('p1', 'owner')).resolves.toMatchObject({ id: 'p1' });
    });
  });

  describe('getPublicProfile reputation metrics', () => {
    it('derives job counts and quote response rate from completed bookings and requests', async () => {
      prisma.provider.findUnique.mockResolvedValue({
        ...baseProvider({ onboardingStep: 'COMPLETED' }),
        location: null,
        services: [],
        serviceAreas: [],
        availabilities: [],
        portfolios: [],
        reviews: [],
        user: { firstName: 'Jane', lastName: 'Doe', avatarUrl: null },
        responseRate: 100,
        responseTimeMinutes: 1,
      });
      prisma.booking.count.mockResolvedValue(7);
      prisma.serviceRequest.count.mockImplementation(({ where }: any) =>
        Promise.resolve(where.quotes ? 3 : 4),
      );

      const profile = await service.getPublicProfile('provider-1');

      expect(profile.completedJobCount).toBe(7);
      expect(profile.responseRateSummary).toEqual({
        percentage: 75,
        answeredRequests: 3,
        totalRequests: 4,
      });
      expect(profile).not.toHaveProperty('responseRate');
      expect(profile).not.toHaveProperty('responseTimeMinutes');
      expect(prisma.booking.count).toHaveBeenCalledWith({
        where: { providerId: 'provider-1', status: 'COMPLETED' },
      });
    });

    it('does not present a response rate before there are service requests', async () => {
      prisma.provider.findUnique.mockResolvedValue({
        ...baseProvider({ onboardingStep: 'COMPLETED' }),
        location: null,
        services: [],
        serviceAreas: [],
        availabilities: [],
        portfolios: [],
        reviews: [],
        user: { firstName: 'Jane', lastName: 'Doe', avatarUrl: null },
      });

      const profile = await service.getPublicProfile('provider-1');

      expect(profile.responseRateSummary).toBeNull();
    });
  });

  describe('selectProviderType', () => {
    it('advances TYPE_SELECTION -> PROFILE_DETAILS on first selection', async () => {
      prisma.provider.findUnique.mockResolvedValue(baseProvider());

      await service.selectProviderType('user-1', { providerType: 'BUSINESS' as any });

      expect(prisma.provider.update).toHaveBeenCalledWith({
        where: { id: 'provider-1' },
        data: { providerType: 'BUSINESS', onboardingStep: 'PROFILE_DETAILS' },
      });
    });

    it('does not regress the step when re-selecting the same type later', async () => {
      prisma.provider.findUnique.mockResolvedValue(
        baseProvider({ providerType: 'INDIVIDUAL', onboardingStep: 'SERVICES_SETUP' }),
      );

      await service.selectProviderType('user-1', { providerType: 'INDIVIDUAL' as any });

      expect(prisma.provider.update).toHaveBeenCalledWith({
        where: { id: 'provider-1' },
        data: { providerType: 'INDIVIDUAL', onboardingStep: 'SERVICES_SETUP' },
      });
    });

    it('resets to PROFILE_DETAILS when changing to a different type after progressing', async () => {
      prisma.provider.findUnique.mockResolvedValue(
        baseProvider({ providerType: 'BUSINESS', onboardingStep: 'SERVICES_SETUP' }),
      );

      await service.selectProviderType('user-1', { providerType: 'AGENCY' as any });

      expect(prisma.provider.update).toHaveBeenCalledWith({
        where: { id: 'provider-1' },
        data: { providerType: 'AGENCY', onboardingStep: 'PROFILE_DETAILS' },
      });
    });

    // The regression that made a TEAM/BUSINESS provider still present as
    // individual: Workspace.type was left at the INDIVIDUAL that
    // AuthService.register hardcodes, because only the provider row was
    // written. The workspace switcher renders Workspace.type.
    it('syncs Workspace.type with the chosen provider type', async () => {
      prisma.provider.findUnique.mockResolvedValue(baseProvider());

      await service.selectProviderType('user-1', { providerType: 'TEAM' as any });

      expect(prisma.workspace.update).toHaveBeenCalledWith({
        where: { id: 'workspace-1' },
        data: expect.objectContaining({ type: 'TEAM' }),
      });
    });

    it('corrects an already-drifted workspace when the type is re-selected', async () => {
      prisma.provider.findUnique.mockResolvedValue(
        baseProvider({ providerType: 'TEAM', onboardingStep: 'SERVICES_SETUP' }),
      );

      await service.selectProviderType('user-1', { providerType: 'TEAM' as any });

      expect(prisma.workspace.update).toHaveBeenCalledWith({
        where: { id: 'workspace-1' },
        data: expect.objectContaining({ type: 'TEAM' }),
      });
    });

    it('mirrors the onboarding step onto the workspace, not just the type', async () => {
      prisma.provider.findUnique.mockResolvedValue(baseProvider());

      await service.selectProviderType('user-1', { providerType: 'BUSINESS' as any });

      expect(prisma.workspace.update).toHaveBeenCalledWith({
        where: { id: 'workspace-1' },
        data: expect.objectContaining({ onboardingStep: 'PROFILE_DETAILS' }),
      });
    });

    it('writes both rows in one transaction, so the pair cannot half-apply', async () => {
      prisma.provider.findUnique.mockResolvedValue(baseProvider());

      await service.selectProviderType('user-1', { providerType: 'BUSINESS' as any });

      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
      const applied = prisma.provider.update.mock.results[0].value;
      expect(applied.providerType).toBe('BUSINESS');
    });
  });

  describe('updateOnboardingProfile', () => {
    it('rejects when no provider type has been chosen yet', async () => {
      prisma.provider.findUnique.mockResolvedValue(baseProvider({ providerType: null }));
      await expect(service.updateOnboardingProfile('user-1', {})).rejects.toThrow(BadRequestException);
    });

    it('requires an authorized representative for BUSINESS profiles', async () => {
      prisma.provider.findUnique.mockResolvedValue(
        baseProvider({ providerType: 'BUSINESS', onboardingStep: 'PROFILE_DETAILS' }),
      );
      await expect(
        service.updateOnboardingProfile('user-1', { businessName: 'Acme Ltd' }),
      ).rejects.toThrow(BadRequestException);
    });

    it('does not require a representative for INDIVIDUAL profiles', async () => {
      prisma.provider.findUnique.mockResolvedValue(
        baseProvider({ providerType: 'INDIVIDUAL', onboardingStep: 'PROFILE_DETAILS' }),
      );
      await expect(
        service.updateOnboardingProfile('user-1', { businessName: 'Jane Doe', bio: 'Plumber' }),
      ).resolves.toBeDefined();
    });

    it('advances PROFILE_DETAILS -> SERVICES_SETUP once required fields are present', async () => {
      prisma.provider.findUnique.mockResolvedValue(
        baseProvider({ providerType: 'TEAM', onboardingStep: 'PROFILE_DETAILS' }),
      );

      await service.updateOnboardingProfile('user-1', { businessName: 'Clean Team RW' });

      expect(prisma.provider.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ onboardingStep: 'SERVICES_SETUP' }) }),
      );
    });

    it('trusts the stored providerType, not anything the caller implies', async () => {
      // Even though the DTO only carries generic fields (no providerType —
      // that can only be set via selectProviderType), BUSINESS-specific
      // validation still applies because it's read from the DB row.
      prisma.provider.findUnique.mockResolvedValue(
        baseProvider({ providerType: 'BUSINESS', onboardingStep: 'PROFILE_DETAILS', representativeName: 'Existing Rep' }),
      );
      await expect(
        service.updateOnboardingProfile('user-1', { businessName: 'Acme Ltd' }),
      ).resolves.toBeDefined();
    });
  });

  describe('completeOnboarding', () => {
    it('rejects when there is no location set', async () => {
      prisma.provider.findUnique.mockResolvedValue(
        baseProvider({ providerType: 'INDIVIDUAL', onboardingStep: 'SERVICES_SETUP', locationId: null }),
      );
      await expect(service.completeOnboarding('user-1')).rejects.toThrow(BadRequestException);
    });

    it('rejects when there are no active offerings', async () => {
      prisma.provider.findUnique.mockResolvedValue(
        baseProvider({ providerType: 'INDIVIDUAL', onboardingStep: 'SERVICES_SETUP', locationId: 'loc-1' }),
      );
      prisma.serviceOffering.count.mockResolvedValue(0);
      await expect(service.completeOnboarding('user-1')).rejects.toThrow(BadRequestException);
    });

    it('completes once a location and an active offering both exist', async () => {
      prisma.provider.findUnique.mockResolvedValue(
        baseProvider({ providerType: 'INDIVIDUAL', onboardingStep: 'SERVICES_SETUP', locationId: 'loc-1' }),
      );
      prisma.serviceOffering.count.mockResolvedValue(1);

      await service.completeOnboarding('user-1');

      expect(prisma.provider.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ onboardingStep: 'COMPLETED' }) }),
      );
    });

    it('waits for approval, hidden, when the rule asks for it', async () => {
      prisma.provider.findUnique.mockResolvedValue(
        baseProvider({ providerType: 'INDIVIDUAL', onboardingStep: 'SERVICES_SETUP', locationId: 'loc-1' }),
      );
      prisma.serviceOffering.count.mockResolvedValue(1);
      review.isNeeded.mockResolvedValue(true);

      await service.completeOnboarding('user-1');

      expect(prisma.provider.update.mock.calls[0][0].data).toEqual({ onboardingStep: 'VERIFICATION' });
      expect(review.request).toHaveBeenCalled();
    });

    it('does not finish without a permit where the work needs one', async () => {
      prisma.provider.findUnique.mockResolvedValue(
        baseProvider({ providerType: 'INDIVIDUAL', onboardingStep: 'SERVICES_SETUP', locationId: 'loc-1' }),
      );
      prisma.serviceOffering.count.mockResolvedValue(1);
      review.missingLicences.mockResolvedValue([{ category: 'home-services-electrical' }]);
      await expect(service.completeOnboarding('user-1')).rejects.toThrow(/permit/);
      expect(review.request).not.toHaveBeenCalled();
    });

    it('asks a business for its registration number', async () => {
      prisma.provider.findUnique.mockResolvedValue(
        baseProvider({ providerType: 'BUSINESS', onboardingStep: 'SERVICES_SETUP', locationId: 'loc-1', representativeName: 'Ana' }),
      );
      prisma.serviceOffering.count.mockResolvedValue(1);
      await expect(service.completeOnboarding('user-1')).rejects.toThrow(/registration number/);
    });

    it('is idempotent once already completed', async () => {
      const completed = baseProvider({ providerType: 'INDIVIDUAL', onboardingStep: 'COMPLETED', locationId: 'loc-1' });
      prisma.provider.findUnique.mockResolvedValue(completed);

      const result = await service.completeOnboarding('user-1');

      expect(result).toBe(completed);
      expect(prisma.provider.update).not.toHaveBeenCalled();
    });
  });

  describe('team roster', () => {
    it('rejects adding a team member to an INDIVIDUAL profile', async () => {
      prisma.provider.findUnique.mockResolvedValue(baseProvider({ providerType: 'INDIVIDUAL' }));
      await expect(service.addTeamMember('user-1', { name: 'Alex' })).rejects.toThrow(BadRequestException);
    });

    it('rejects adding a team member to a BUSINESS profile (representative already covers this)', async () => {
      prisma.provider.findUnique.mockResolvedValue(baseProvider({ providerType: 'BUSINESS' }));
      await expect(service.addTeamMember('user-1', { name: 'Alex' })).rejects.toThrow(BadRequestException);
    });

    it('allows adding a team member to a TEAM profile', async () => {
      prisma.provider.findUnique.mockResolvedValue(baseProvider({ providerType: 'TEAM' }));
      prisma.providerTeamMember.create.mockResolvedValue({ id: 'member-1' });

      await service.addTeamMember('user-1', { name: 'Alex', role: 'Technician' });

      expect(prisma.providerTeamMember.create).toHaveBeenCalledWith({
        data: { providerId: 'provider-1', name: 'Alex', role: 'Technician' },
      });
    });

    it('allows adding a managed/invited provider to an AGENCY profile', async () => {
      prisma.provider.findUnique.mockResolvedValue(baseProvider({ providerType: 'AGENCY' }));
      prisma.providerTeamMember.create.mockResolvedValue({ id: 'member-1' });

      await expect(
        service.addTeamMember('user-1', { email: 'contractor@example.com' }),
      ).resolves.toBeDefined();
    });

    it('rejects a team member with no name, email, or phone at all', async () => {
      prisma.provider.findUnique.mockResolvedValue(baseProvider({ providerType: 'TEAM' }));
      await expect(service.addTeamMember('user-1', {})).rejects.toThrow(BadRequestException);
    });
  });
  describe('updateProfile phone changes', () => {
    it('saves a new phone number without marking it verified or touching verification state', async () => {
      prisma.provider.findUnique.mockResolvedValue(baseProvider({ phone: '+250700000000' }));
      prisma.user.findFirst.mockResolvedValue(null);

      await service.updateProfile('user-1', { phone: '+250788000000' });

      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: 'user-1' },
        data: { phone: '+250788000000' },
      });
      expect(prisma.contactVerificationCode.updateMany).not.toHaveBeenCalled();
      expect(prisma.provider.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ phone: '+250788000000' }),
        }),
      );
    });

    it('rejects a number already owned by another account', async () => {
      prisma.provider.findUnique.mockResolvedValue(baseProvider());
      prisma.user.findFirst.mockResolvedValue({ id: 'someone-else' });

      await expect(service.updateProfile('user-1', { phone: '+250788000000' })).rejects.toThrow(
        BadRequestException,
      );
      expect(prisma.provider.update).not.toHaveBeenCalled();
    });
  });

});
