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

  describe('a chat opened before we know who it is', () => {
    function connect(user: unknown) {
      let found!: (value: unknown) => void;
      const prisma: any = { user: { findUnique: jest.fn(() => new Promise((resolve) => (found = resolve))) } };
      const messaging: any = { assertParticipant: jest.fn().mockResolvedValue(undefined), conversationPartnerUserIds: jest.fn().mockResolvedValue([]) };
      const registry: any = { setActiveConversation: jest.fn(), emitToRoom: jest.fn() };
      const gateway = new MessagingGateway({ verify: () => ({ sub: 'u1' }) } as any, messaging, registry, prisma);
      const socket: any = { id: 's1', data: {}, handshake: { auth: { token: 't' } }, join: jest.fn(), emit: jest.fn(), disconnect: jest.fn() };
      const connected = gateway.handleConnection(socket);
      const joined = gateway.onJoinConversation(socket, 'chat');
      return { socket, messaging, connected, joined, answer: () => found(user) };
    }

    it('joins as soon as we know', async () => {
      const { socket, messaging, joined, answer } = connect({ id: 'u1', status: 'ACTIVE', accountRestrictions: [] });
      await new Promise(setImmediate);
      expect(messaging.assertParticipant).not.toHaveBeenCalled();
      answer();
      await joined;
      expect(messaging.assertParticipant).toHaveBeenCalledWith('chat', 'u1');
      expect(socket.join).toHaveBeenCalledWith('conversation:chat');
    });

    it('does not let a stopped account in', async () => {
      const { socket, messaging, joined, answer } = connect({ id: 'u1', status: 'SUSPENDED', accountRestrictions: [] });
      const refused = expect(joined).rejects.toThrow();
      answer();
      await refused;
      expect(messaging.assertParticipant).not.toHaveBeenCalled();
      expect(socket.join).not.toHaveBeenCalled();
      expect(socket.disconnect).toHaveBeenCalledWith(true);
    });
  });
});
