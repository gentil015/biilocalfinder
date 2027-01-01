import { BadRequestException, NotFoundException } from '@nestjs/common';
import { ServiceRequestsService } from './service-requests.service';

const PROVIDER_ID = 'provider-1';

function setup(overrides: Record<string, any> = {}) {
  const prisma: any = {
    provider: {
      findUniqueOrThrow: jest.fn().mockResolvedValue({ id: PROVIDER_ID, services: [{ serviceId: 'service-1' }] }),
    },
    service: { findMany: jest.fn().mockResolvedValue([]) },
    clientProfile: { findUnique: jest.fn().mockResolvedValue(null) },
    serviceRequest: { findMany: jest.fn(), findFirst: jest.fn(), findUnique: jest.fn() },
    serviceRequestProviderMatch: { upsert: jest.fn().mockResolvedValue({}) },
    ...overrides,
  };
  const providerContext: any = {
    resolveForUser: jest.fn().mockResolvedValue({ id: PROVIDER_ID }),
    getProviderIdsForUser: jest.fn().mockResolvedValue([PROVIDER_ID]),
  };
  const service = new ServiceRequestsService(
    prisma,
    { notify: jest.fn() } as any,
    { record: jest.fn() } as any,
    {} as any,
    providerContext,
    { enqueue: jest.fn() } as any,
  );
  return { service, prisma, providerContext };
}

describe('ServiceRequestsService', () => {
  describe('declineForProvider', () => {
    it.each(['OPEN', 'QUOTED', 'NEGOTIATING'])('lets a provider pass on a %s request', async (status) => {
      const { service, prisma } = setup();
      prisma.serviceRequest.findFirst.mockResolvedValue({ id: 'r1', status });
      await expect(service.declineForProvider('r1', 'u1')).resolves.toEqual({ ok: true });
      expect(prisma.serviceRequestProviderMatch.upsert).toHaveBeenCalledTimes(1);
    });

    it.each(['ACCEPTED', 'BOOKED', 'CANCELLED', 'EXPIRED'])('refuses to hide a %s request', async (status) => {
      const { service, prisma } = setup();
      prisma.serviceRequest.findFirst.mockResolvedValue({ id: 'r1', status });
      await expect(service.declineForProvider('r1', 'u1')).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.serviceRequestProviderMatch.upsert).not.toHaveBeenCalled();
    });

    it('counts exact jobs for someone who offers the work in general', async () => {
      const { service, prisma } = setup({ service: { findMany: jest.fn().mockResolvedValue([{ id: 'leak-fixing' }]) } });
      prisma.serviceRequest.findFirst.mockResolvedValue({ id: 'r1', status: 'OPEN' });
      await service.declineForProvider('r1', 'u1');
      expect(prisma.serviceRequest.findFirst.mock.calls[0][0].where.OR).toContainEqual({ providerId: null, serviceId: { in: ['service-1', 'leak-fixing'] } });
    });

    it('does not reveal requests the provider cannot see', async () => {
      const { service, prisma } = setup();
      prisma.serviceRequest.findFirst.mockResolvedValue(null);
      await expect(service.declineForProvider('r1', 'u1')).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('conversation visibility', () => {
    const request = (providerId: string) => ({
      id: 'r1',
      conversations: [
        {
          id: 'c1',
          participants: [
            { clientId: 'client-1', providerId: null },
            { clientId: null, providerId },
          ],
        },
      ],
    });

    it('links a provider to the thread they are part of', async () => {
      const { service, prisma } = setup();
      prisma.serviceRequest.findMany.mockResolvedValue([request(PROVIDER_ID)]);
      expect(await service.findIncoming('u1')).toEqual([{ id: 'r1', conversationId: 'c1' }]);
    });

    it("hides another provider's thread from a competitor", async () => {
      const { service, prisma } = setup();
      prisma.serviceRequest.findMany.mockResolvedValue([request('someone-else')]);
      expect(await service.findIncoming('u1')).toEqual([{ id: 'r1', conversationId: null }]);
    });

    it('links a client to their own thread', async () => {
      const { service, prisma } = setup();
      prisma.clientProfile.findUnique.mockResolvedValue({ id: 'client-1' });
      prisma.serviceRequest.findMany.mockResolvedValue([request('someone-else')]);
      expect(await service.findMine('u1')).toEqual([{ id: 'r1', conversationId: 'c1' }]);
    });
  });
});
