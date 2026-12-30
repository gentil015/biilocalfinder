import { ForbiddenException } from '@nestjs/common';
import { MessagingGateway } from './messaging.gateway';
import { MessagingService } from './messaging.service';

/** The live connection must follow the same rule as the normal address. */
describe('MessagingGateway', () => {
  it('does not send into a chat without a request', async () => {
    const prisma: any = {
      clientProfile: { findUnique: jest.fn().mockResolvedValue({ id: 'client-1' }) },
      conversationParticipant: { findFirst: jest.fn().mockResolvedValue({ id: 'p', clientId: 'client-1' }) },
      conversation: { findUnique: jest.fn().mockResolvedValue({ serviceRequestId: null }) },
      message: { create: jest.fn() },
    };
    const service = new MessagingService(prisma, { getProviderIdsForUser: async () => [] } as any, {} as any);
    const gateway = new MessagingGateway({} as any, service, {} as any, prisma);
    const socket: any = { id: 's1', data: { userId: 'u1' }, join: jest.fn() };

    await expect(gateway.onMessageSend(socket, { conversationId: 'old', body: 'Hello' })).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.message.create).not.toHaveBeenCalled();
  });
});
