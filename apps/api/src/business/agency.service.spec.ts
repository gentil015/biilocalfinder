import { ConflictException, ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AgencyService } from './agency.service';

const agency = { id: 'agency', providerType: 'AGENCY', businessName: 'Kigali Works', userId: 'owner' };
const worker = { id: 'worker', providerType: 'INDIVIDUAL', businessName: 'Uwase', userId: 'u2', workspaceId: 'w2', user: { id: 'u2', status: 'ACTIVE' } };
const booking = { id: 'b1', status: 'CONFIRMED', agreedPrice: 60000, serviceRequest: { title: 'Cleaning' } };

function setup(provider: object = agency) {
  const prisma: any = {
    booking: { findFirst: jest.fn().mockResolvedValue(booking) },
    providerTeamMember: { findFirst: jest.fn().mockResolvedValue({ id: 'm1', linkedProvider: worker }), findMany: jest.fn(), findUnique: jest.fn(), update: jest.fn() },
    jobDelegation: { create: jest.fn().mockResolvedValue({ id: 'd1' }), count: jest.fn().mockResolvedValue(0), findFirst: jest.fn(), findMany: jest.fn(), updateMany: jest.fn() },
    user: { findUniqueOrThrow: jest.fn() },
  };
  const tools: any = { providerFor: jest.fn().mockResolvedValue(provider), jobsPassedThisMonth: jest.fn().mockResolvedValue(2) };
  const subscriptions: any = { assertWithinLimit: jest.fn(), assertFeature: jest.fn(), rulesFor: jest.fn() };
  const notifications: any = { notify: jest.fn() };
  const service = new AgencyService(prisma, tools, subscriptions, notifications, { log: jest.fn() } as any);
  return { prisma, subscriptions, notifications, service };
}

describe('AgencyService', () => {
  it('refuses anyone who is not an agency', async () => {
    const { service, prisma } = setup({ ...agency, providerType: 'BUSINESS' });
    await expect(service.passJob('w', 'b1', { managedProviderId: 'm1' }, 'owner')).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.jobDelegation.create).not.toHaveBeenCalled();
  });

  it('refuses a share above the client price, and a full month', async () => {
    const { service, prisma, subscriptions } = setup();
    await expect(service.passJob('w', 'b1', { managedProviderId: 'm1', providerShare: 60001 }, 'owner')).rejects.toThrow('cannot be more');
    subscriptions.assertWithinLimit.mockRejectedValue(new ForbiddenException('full'));
    await expect(service.passJob('w', 'b1', { managedProviderId: 'm1', providerShare: 100 }, 'owner')).rejects.toThrow('full');
    expect(prisma.jobDelegation.create).not.toHaveBeenCalled();
  });

  it('says so when the job is already with someone', async () => {
    const { service, prisma } = setup();
    prisma.jobDelegation.create.mockRejectedValue(new Prisma.PrismaClientKnownRequestError('x', { code: 'P2002', clientVersion: '5' }));
    await expect(service.passJob('w', 'b1', { managedProviderId: 'm1' }, 'owner')).rejects.toBeInstanceOf(ConflictException);
  });

  it('does not put the client price in the message to the provider', async () => {
    const { service, notifications } = setup();
    await service.passJob('w', 'b1', { managedProviderId: 'm1', providerShare: 45000 }, 'owner');
    expect(JSON.stringify(notifications.notify.mock.calls)).not.toContain('60000');
  });

  it('needs a verified email before an invitation can be answered', async () => {
    const { service, prisma } = setup(worker);
    prisma.user.findUniqueOrThrow.mockResolvedValue({ email: 'a@b.rw', emailVerified: false });
    prisma.providerTeamMember.findMany.mockResolvedValue([{ id: 'm1', provider: agency }]);
    await expect(service.answerInvitation('w2', 'm1', true, 'u2')).rejects.toThrow('Verify your email');
    expect(prisma.providerTeamMember.update).not.toHaveBeenCalled();
  });

  it('never matches invitations for an account without an email', async () => {
    const { service, prisma } = setup(worker);
    prisma.user.findUniqueOrThrow.mockResolvedValue({ email: null, emailVerified: false });
    await expect(service.answerInvitation('w2', 'm1', true, 'u2')).rejects.toThrow('no longer open');
    expect(prisma.providerTeamMember.findMany).not.toHaveBeenCalled();
  });
});
