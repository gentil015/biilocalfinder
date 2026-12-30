import { BadRequestException, ConflictException, ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ProviderApplicationsService } from './provider-applications.service';

describe('ProviderApplicationsService', () => {
  let service: ProviderApplicationsService;
  let prisma: any;
  let notifications: any;
  let auditLog: any;
  let providerFraudDetection: any;
  let subscriptions: any;
  let review: any;
  let tx: any;

  const userId = 'client-user-1';

  const validDto = {
    providerType: 'BUSINESS' as const,
    businessName: 'Bright Spark Cleaning',
    description: 'Deep cleaning for offices',
    phone: '+250788000222',
    yearsOfExperience: 7,
    registrationNumber: '102345678',
    categories: ['cleaning'],
  };

  beforeEach(() => {
    tx = {
      workspace: { create: jest.fn(), findUnique: jest.fn(), update: jest.fn(), updateMany: jest.fn() },
      provider: { create: jest.fn(), updateMany: jest.fn(), findUniqueOrThrow: jest.fn() },
      workspaceMembership: { create: jest.fn() },
      user: { updateMany: jest.fn() },
      providerApplication: { updateMany: jest.fn(), update: jest.fn() },
      verificationRecord: { findMany: jest.fn().mockResolvedValue([]), updateMany: jest.fn(), update: jest.fn() },
    };

    prisma = {
      user: { findUnique: jest.fn(), updateMany: jest.fn() },
      providerApplication: {
        findFirst: jest.fn(),
        create: jest.fn(),
        findUnique: jest.fn(),
        updateMany: jest.fn(),
      },
      workspace: { findUnique: jest.fn() },
      serviceOffering: { findMany: jest.fn().mockResolvedValue([]), update: jest.fn() },
      $transaction: jest.fn(),
    };
    notifications = { notify: jest.fn() };
    auditLog = { log: jest.fn() };
    providerFraudDetection = { screenUser: jest.fn().mockResolvedValue({}) };
    review = { missingLicences: jest.fn().mockResolvedValue([]), licences: jest.fn().mockResolvedValue([{ category: 'home-services-electrical', allowed: true }]) };
    subscriptions = { canPublishService: jest.fn().mockResolvedValue({}) };
    service = new ProviderApplicationsService(prisma, notifications, auditLog, providerFraudDetection, subscriptions, review, {} as any);

    prisma.user.findUnique.mockResolvedValue({ id: userId, role: 'CLIENT', status: 'ACTIVE' });
    prisma.providerApplication.findFirst.mockResolvedValue(null);
    prisma.providerApplication.findUnique.mockResolvedValue({
      id: 'app-1',
      userId,
      status: 'PENDING',
      providerType: 'BUSINESS',
      businessName: 'Bright Spark Cleaning',
      description: 'Deep cleaning for offices',
      phone: '+250788000222',
      yearsOfExperience: 7,
      registrationNumber: null,
      categories: ['cleaning'],
    });
    prisma.providerApplication.create.mockImplementation(({ data }: any) => ({ id: 'app-1', status: 'PENDING', ...data }));
    // Both review paths claim the row with a conditional updateMany. Returning
    // count 1 is the "I won the claim" case; count 0 means a rival admin (or a
    // rival approve/reject) got there first, and the service must abort.
    prisma.providerApplication.updateMany.mockResolvedValue({ count: 1 });
    prisma.user.updateMany.mockResolvedValue({ count: 1 });
    tx.user.updateMany.mockResolvedValue({ count: 1 });
    tx.providerApplication.updateMany.mockResolvedValue({ count: 1 });
    prisma.workspace.findUnique.mockResolvedValue(null);
    tx.workspace.findUnique.mockResolvedValue(null);
    tx.workspace.create.mockResolvedValue({ id: 'ws-1' });
    tx.provider.create.mockResolvedValue({ id: 'prov-1', workspaceId: 'ws-1' });
    prisma.$transaction.mockImplementation((cb: any) => cb(tx));
  });

  describe('submit', () => {
    it('keeps a business waiting without touching Provider or Workspace', async () => {
      const result = await service.submit(userId, validDto);

      expect(result.status).toBe('PENDING');
      const data = prisma.providerApplication.create.mock.calls[0][0].data;
      expect(data.userId).toBe(userId);
      // No explicit status: the column default is PENDING, so an insert can
      // never be created pre-approved.
      expect(data.status).toBeUndefined();
      // The upgrade happens on approval only — a PENDING application must not
      // leave a half-built provider profile behind.
      expect(tx.provider.create).not.toHaveBeenCalled();
      expect(prisma.user.updateMany).not.toHaveBeenCalled();
    });

    it('trims text and nulls out empty optionals', async () => {
      await service.submit(userId, { providerType: 'INDIVIDUAL', businessName: '  Ana_styles  ', phone: '   ' });

      const data = prisma.providerApplication.create.mock.calls[0][0].data;
      expect(data.businessName).toBe('Ana_styles');
      expect(data.phone).toBeNull();
      expect(data.categories).toEqual([]);
    });

    it('refuses a second pending application', async () => {
      prisma.providerApplication.findFirst.mockResolvedValue({ id: 'app-existing' });

      await expect(service.submit(userId, validDto)).rejects.toBeInstanceOf(ConflictException);
    });

    it('translates the partial-unique-index violation into a 409', async () => {
      // Simulates the double-submit race the read above cannot see. Needs a
      // real Prisma error instance — the service checks the class, not a
      // duck-typed `code`.
      prisma.providerApplication.create.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError('Unique constraint failed on "userId"', {
          code: 'P2002',
          clientVersion: '5.0.0',
        }),
      );

      await expect(service.submit(userId, validDto)).rejects.toBeInstanceOf(ConflictException);
    });

    it('refuses an account that already trades', async () => {
      prisma.user.findUnique.mockResolvedValue({ id: userId, role: 'PROVIDER', status: 'ACTIVE' });

      await expect(service.submit(userId, validDto)).rejects.toBeInstanceOf(ConflictException);
    });

    it('refuses an admin account', async () => {
      prisma.user.findUnique.mockResolvedValue({ id: userId, role: 'ADMIN', status: 'ACTIVE' });

      await expect(service.submit(userId, validDto)).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('refuses a suspended account', async () => {
      prisma.user.findUnique.mockResolvedValue({ id: userId, role: 'CLIENT', status: 'SUSPENDED' });

      await expect(service.submit(userId, validDto)).rejects.toBeInstanceOf(ForbiddenException);
    });
  });

  describe('approve', () => {
    it('upgrades the same account instead of creating a new user', async () => {
      await service.approve('app-1', 'admin-1', {});

      // Role flip on the existing user — the crux of the whole feature. The WHERE
      // clause is part of the guarantee, not incidental: it is what stops a
      // racing second approval from attaching a second provider to this person.
      expect(tx.user.updateMany).toHaveBeenCalledWith({
        where: { id: userId, role: { not: 'PROVIDER' } },
        data: { role: 'PROVIDER' },
      });
      // No second user row anywhere.
      expect(prisma.user.create).toBeUndefined();
    });

    it('creates the workspace with the applied type so the switcher agrees immediately', async () => {
      await service.approve('app-1', 'admin-1', {});

      expect(tx.workspace.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ type: 'BUSINESS', ownerId: userId, name: 'Bright Spark Cleaning' }),
        }),
      );
    });

    it('copies the applied details onto the provider and resumes onboarding', async () => {
      await service.approve('app-1', 'admin-1', {});

      const data = tx.provider.create.mock.calls[0][0].data;
      expect(data.businessName).toBe('Bright Spark Cleaning');
      expect(data.description).toBe('Deep cleaning for offices');
      expect(data.yearsOfExperience).toBe(7);
      expect(data.providerType).toBe('BUSINESS');
      // Type selection and the basics are already answered by the application.
      expect(data.onboardingStep).toBe('PROFILE_DETAILS');
    });

    it('sets the applicant as workspace owner', async () => {
      await service.approve('app-1', 'admin-1', {});

      expect(tx.workspaceMembership.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ workspaceId: 'ws-1', userId, role: 'OWNER', status: 'ACTIVE' }),
        }),
      );
    });

    it('marks the application approved and notifies the applicant', async () => {
      await service.approve('app-1', 'admin-1', { note: 'Docs look good' });

      expect(tx.providerApplication.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'app-1', status: 'PENDING' },
          data: expect.objectContaining({ status: 'APPROVED', decisionNote: 'Docs look good' }),
        }),
      );
      expect(notifications.notify).toHaveBeenCalledWith(
        expect.objectContaining({ userId, title: expect.stringContaining('approved') }),
      );
    });

    it('refuses to approve an application already decided', async () => {
      prisma.providerApplication.findUnique.mockResolvedValue({
        id: 'app-1',
        userId,
        status: 'REJECTED',
        providerType: 'INDIVIDUAL',
        businessName: 'X',
      });

      await expect(service.approve('app-1', 'admin-1', {})).rejects.toBeInstanceOf(ConflictException);
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('refuses when the applicant became a provider in the meantime', async () => {
      prisma.user.findUnique.mockResolvedValue({
        id: userId,
        role: 'PROVIDER',
        status: 'ACTIVE',
        firstName: 'A',
        lastName: 'B',
      });

      await expect(service.approve('app-1', 'admin-1', {})).rejects.toBeInstanceOf(ConflictException);
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('refuses when the applicant account is suspended', async () => {
      prisma.user.findUnique.mockResolvedValue({
        id: userId,
        role: 'CLIENT',
        status: 'SUSPENDED',
        firstName: 'A',
        lastName: 'B',
      });

      await expect(service.approve('app-1', 'admin-1', {})).rejects.toBeInstanceOf(ConflictException);
    });
  });

  describe('reject', () => {
    it('records the reason so the applicant can see why', async () => {
      await service.reject('app-1', 'admin-1', { reason: 'Could not verify your ID number' });

      expect(tx.providerApplication.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'app-1', status: 'PENDING' },
          data: expect.objectContaining({
            status: 'REJECTED',
            decisionNote: 'Could not verify your ID number',
          }),
        }),
      );
      expect(notifications.notify).toHaveBeenCalledWith(
        expect.objectContaining({ userId, body: 'Could not verify your ID number' }),
      );
    });

    it('never upgrades the account', async () => {
      await service.reject('app-1', 'admin-1', { reason: 'Not now' });

      expect(tx.user.updateMany).not.toHaveBeenCalled();
      expect(tx.provider.updateMany).not.toHaveBeenCalled();
    });
  });

  describe('who is checked by hand', () => {
    it.each([
      ['a painter', { providerType: 'INDIVIDUAL' as const, categories: ['home-services-painting'] }, false],
      ['a team of decorators', { providerType: 'TEAM' as const, categories: ['events-decoration'] }, false],
      ['an electrician, who adds a permit in setup', { providerType: 'INDIVIDUAL' as const, categories: ['home-services-electrical'] }, false],
      ['a business', { providerType: 'BUSINESS' as const, categories: [] }, true],
      ['an agency', { providerType: 'AGENCY' as const, categories: [] }, true],
    ])('%s', async (_who, dto, waits) => {
      await service.submit(userId, { businessName: 'Someone', registrationNumber: '102345678', ...dto });
      expect(tx.provider.create).toHaveBeenCalledTimes(waits ? 0 : 1);
    });

    it('lets an admin change a client who signed up by mistake', async () => {
      prisma.user.findUnique.mockResolvedValue({ id: userId, role: 'CLIENT', status: 'ACTIVE', firstName: 'Ana', lastName: 'Uwase', phone: '+250788000222' });
      await service.makeProvider(userId, 'admin-1');
      expect(prisma.providerApplication.create.mock.calls[0][0].data).toMatchObject({ userId, providerType: 'INDIVIDUAL', businessName: 'Ana Uwase', phone: '+250788000222' });
      expect(tx.provider.create).toHaveBeenCalledTimes(1);
      expect(auditLog.log).toHaveBeenCalledWith('admin-1', 'PROVIDER_APPLICATION_APPROVED', 'ProviderApplication', 'app-1', expect.anything());
      expect(notifications.notify).toHaveBeenCalledWith(expect.objectContaining({ userId, title: 'You can now offer your services' }));
    });

    it('does not change someone who already is a provider', async () => {
      prisma.user.findUnique.mockResolvedValue({ id: userId, role: 'PROVIDER', status: 'ACTIVE', firstName: 'Ana', lastName: 'Uwase' });
      await expect(service.makeProvider(userId, 'admin-1')).rejects.toBeInstanceOf(ConflictException);
      expect(tx.provider.create).not.toHaveBeenCalled();
    });

    it('asks a business for its registration number', async () => {
      await expect(service.submit(userId, { ...validDto, registrationNumber: ' ' })).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });
  });

  describe('a profile that already exists', () => {
    const waiting = {
      id: 'app-1', userId, status: 'PENDING', providerId: 'prov-1', providerType: 'INDIVIDUAL',
      businessName: 'Volt', categories: ['home-services-electrical'], user: { status: 'ACTIVE' },
    };
    beforeEach(() => {
      prisma.providerApplication.findUnique.mockResolvedValue(waiting);
      tx.provider.updateMany.mockResolvedValue({ count: 1 });
      tx.provider.findUniqueOrThrow.mockResolvedValue({ id: 'prov-1', workspaceId: 'ws-1' });
    });

    const permit = { id: 'lic-1', categorySlug: 'home-services-electrical' };
    const checked = { licences: [{ id: 'lic-1', expiresOn: '2030-05-01' }] };

    it('goes public on approval, without a second profile', async () => {
      tx.verificationRecord.findMany.mockResolvedValue([permit]);
      await service.approve('app-1', 'admin-1', checked);
      expect(tx.verificationRecord.update.mock.calls[0][0].data).toMatchObject({
        status: 'VERIFIED',
        expiresAt: new Date('2030-05-01T21:59:59.000Z'),
      });
      expect(tx.provider.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'prov-1', onboardingStep: 'VERIFICATION' },
          data: expect.objectContaining({ onboardingStep: 'COMPLETED' }),
        }),
      );
      expect(tx.provider.create).not.toHaveBeenCalled();
    });

    it('refuses to approve a permit the admin has not seen', async () => {
      tx.verificationRecord.findMany.mockResolvedValue([{ ...permit, id: 'lic-2' }]);
      await expect(service.approve('app-1', 'admin-1', checked)).rejects.toThrow(/permit changed/);
      await expect(service.approve('app-1', 'admin-1', {})).rejects.toThrow(/permit changed/);
    });

    it('refuses to approve electrical work without a permit', async () => {
      review.missingLicences.mockResolvedValue([{ category: 'home-services-electrical' }]);
      await expect(service.approve('app-1', 'admin-1', {})).rejects.toThrow(/no permit/);
      expect(tx.provider.updateMany).not.toHaveBeenCalled();
    });

    it('goes back to setup on rejection', async () => {
      await service.reject('app-1', 'admin-1', { reason: 'Send your permit' });
      expect(tx.provider.updateMany).toHaveBeenCalledWith({
        where: { id: 'prov-1', onboardingStep: 'VERIFICATION' },
        data: { onboardingStep: 'SERVICES_SETUP' },
      });
    });

    it('switches on waiting services only as far as the plan allows', async () => {
      prisma.serviceOffering.findMany.mockResolvedValue(
        ['o-1', 'o-2'].map((id) => ({ id, service: { category: { slug: 'home-services-electrical' } } })),
      );
      subscriptions.canPublishService.mockResolvedValueOnce({}).mockRejectedValueOnce(new BadRequestException('full'));
      await service.approve('app-1', 'admin-1', {});
      expect(prisma.serviceOffering.update.mock.calls.map(([call]: any) => call.data.isActive)).toEqual([true, false]);
    });
  });

  // The pre-read above these is only there to give a friendly error. These two
  // cover the case it cannot see: a second admin clicking at the same moment,
  // where both requests read PENDING and only the atomic claim can separate
  // them. Without the claim, the loser would still build a workspace and a
  // provider for a person who already has one.
  describe('concurrent review', () => {
    it('aborts an approval whose row was already claimed by a rival decision', async () => {
      tx.providerApplication.updateMany.mockResolvedValue({ count: 0 });

      await expect(service.approve('app-1', 'admin-1', {})).rejects.toBeInstanceOf(ConflictException);
      // Nothing may be written once the claim is lost — a partial upgrade here
      // is exactly the duplicate-provider bug.
      expect(tx.workspace.create).not.toHaveBeenCalled();
      expect(tx.provider.create).not.toHaveBeenCalled();
      expect(tx.user.updateMany).not.toHaveBeenCalled();
    });

    it('aborts a rejection whose row was already claimed by a rival decision', async () => {
      tx.providerApplication.updateMany.mockResolvedValue({ count: 0 });

      await expect(service.reject('app-1', 'admin-1', { reason: 'Race' })).rejects.toBeInstanceOf(
        ConflictException,
      );
      expect(notifications.notify).not.toHaveBeenCalled();
    });

    it('aborts when the account became a provider between the pre-read and the claim', async () => {
      tx.user.updateMany.mockResolvedValue({ count: 0 });

      await expect(service.approve('app-1', 'admin-1', {})).rejects.toBeInstanceOf(ConflictException);
      expect(tx.provider.create).not.toHaveBeenCalled();
    });
  });
});
