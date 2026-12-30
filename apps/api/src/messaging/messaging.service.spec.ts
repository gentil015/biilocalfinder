import { ConflictException, ForbiddenException } from '@nestjs/common';
import { MessagingService } from './messaging.service';

describe('MessagingService.startConversation', () => {
  let service: MessagingService;
  let prisma: any;
  let providerContext: any;
  let notifications: any;

  const clientUserId = 'client-user-1';
  const clientProfileId = 'client-1';

  beforeEach(() => {
    prisma = {
      user: { findUnique: jest.fn() },
      clientProfile: { findUnique: jest.fn() },
      provider: { findUnique: jest.fn() },
      serviceRequest: { findFirst: jest.fn().mockResolvedValue({ id: 'req-1' }) },
      conversation: {
        createMany: jest.fn().mockResolvedValue({ count: 1 }),
        findFirstOrThrow: jest.fn().mockResolvedValue({ id: 'conv-new' }),
        findFirst: jest.fn(),
        findUnique: jest.fn(),
        update: jest.fn(),
      },
      conversationParticipant: { createMany: jest.fn(), findFirst: jest.fn(), findMany: jest.fn(), update: jest.fn() },
      workspaceMembership: { findUnique: jest.fn() },
      message: { create: jest.fn(), findMany: jest.fn(), findUnique: jest.fn(), updateMany: jest.fn(), count: jest.fn().mockResolvedValue(0) },
      $queryRaw: jest.fn().mockResolvedValue([]),
      $executeRaw: jest.fn().mockResolvedValue(1),
      $transaction: jest.fn((input: any) =>
        Array.isArray(input) ? Promise.all(input) : input(prisma),
      ),
    };
    providerContext = { getProviderIdsForUser: jest.fn() };
    notifications = { notify: jest.fn() };
    service = new MessagingService(prisma, providerContext, notifications);
    providerContext.getProviderIdsForUser.mockResolvedValue([]);
  });

  beforeEach(() => {
    prisma.user.findUnique.mockResolvedValue({ firstName: 'Aline', lastName: 'Mukamana' });
    prisma.clientProfile.findUnique.mockResolvedValue({ id: clientProfileId, userId: clientUserId });
    prisma.provider.findUnique.mockResolvedValue({
      id: 'provider-1',
      userId: 'provider-user-1',
      businessName: 'BassCulture DJ',
    });
    prisma.conversation.findFirst.mockResolvedValue(null);
    prisma.conversation.findUnique.mockImplementation(({ where }: any) =>
      Promise.resolve({ id: where.id, serviceRequestId: 'req-1', participants: [] }),
    );
    prisma.conversationParticipant.findFirst.mockResolvedValue({ id: 'part-1', clientId: clientProfileId });
    prisma.conversationParticipant.findMany.mockResolvedValue([
      { client: { userId: clientUserId }, provider: null },
      { client: null, provider: { userId: 'provider-user-1' } },
    ]);
    prisma.message.create.mockResolvedValue({
      id: 'msg-1',
      body: 'Hi',
      conversationId: 'conv-new',
      sender: { firstName: 'Aline', lastName: 'Mukamana' },
    });
  });

  it('opens the chat of a request the client sent to this provider', async () => {
    const result = await service.startConversation(clientUserId, { providerId: 'provider-1', requestId: 'req-1' });

    const { where } = prisma.serviceRequest.findFirst.mock.calls[0][0];
    expect(where).toMatchObject({ id: 'req-1', clientId: clientProfileId });
    // A provider who was not asked and sent no price has no chat.
    expect(where.OR).toEqual([{ providerId: 'provider-1' }, { quotes: { some: { providerId: 'provider-1' } } }]);
    expect(prisma.conversation.createMany).toHaveBeenCalledWith(
      expect.objectContaining({ data: [{ serviceRequestId: 'req-1', providerId: 'provider-1' }] }),
    );
    expect(prisma.conversationParticipant.createMany.mock.calls[0][0].data).toEqual([
      { conversationId: 'conv-new', clientId: clientProfileId },
      { conversationId: 'conv-new', providerId: 'provider-1' },
    ]);
    expect(result.created).toBe(true);
  });

  it('never opens a chat without a request', async () => {
    prisma.serviceRequest.findFirst.mockResolvedValue(null);
    await expect(
      service.startConversation(clientUserId, { providerId: 'provider-1', body: 'Call me' }),
    ).rejects.toBeInstanceOf(ConflictException);
    // Without a request id only work that is still going on counts.
    expect(prisma.serviceRequest.findFirst.mock.calls[0][0].where.status.in).not.toContain('CANCELLED');
    expect(prisma.conversation.createMany).not.toHaveBeenCalled();
    expect(prisma.message.create).not.toHaveBeenCalled();
  });

  it('adds nobody twice when two devices open the same chat', async () => {
    prisma.conversation.createMany.mockResolvedValue({ count: 0 });
    prisma.conversation.findFirst.mockResolvedValueOnce(null).mockResolvedValueOnce({ id: 'conv-other' });
    const result = await service.startConversation(clientUserId, { providerId: 'provider-1' });
    expect(result).toMatchObject({ id: 'conv-other', created: false });
    expect(prisma.conversationParticipant.createMany).not.toHaveBeenCalled();
  });

  it('lets old chats without a request be read but not written in', async () => {
    prisma.conversation.findUnique.mockResolvedValue({ id: 'old', serviceRequestId: null, participants: [] });
    prisma.message.findMany.mockResolvedValue([]);
    await expect(service.listMessages('old', clientUserId)).resolves.toEqual([]);
    await expect(service.getConversation('old', clientUserId)).resolves.toMatchObject({ id: 'old' });
    await expect(service.sendMessage('old', clientUserId, 'Hello')).rejects.toBeInstanceOf(ForbiddenException);
    await expect(service.uploadAttachment('old', clientUserId, undefined)).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.message.create).not.toHaveBeenCalled();
  });

  it('posts the opening message and notifies the provider', async () => {
    const result = await service.startConversation(clientUserId, {
      providerId: 'provider-1',
      body: 'Do you do weddings?',
    });

    expect(prisma.message.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ conversationId: 'conv-new', senderId: clientUserId }),
      }),
    );
    expect(notifications.notify).toHaveBeenCalledWith(
      expect.objectContaining({ userId: 'provider-user-1', type: 'NEW_MESSAGE' }),
    );
    expect(result.message).toEqual({
      id: 'msg-1',
      body: 'Hi',
      conversationId: 'conv-new',
      sender: { firstName: 'Aline', lastName: 'Mukamana' },
    });
  });

  it('trims the opening message so whitespace-only text cannot be stored', async () => {
    await service.startConversation(clientUserId, { providerId: 'provider-1', body: '  hello  ' });

    expect(prisma.message.create.mock.calls[0][0].data.body).toBe('hello');
  });

  it('notifies the other participant on every reply, not just the opening message', async () => {
    await service.sendMessage('conv-existing', clientUserId, 'Any update?');

    expect(notifications.notify).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'provider-user-1',
        type: 'NEW_MESSAGE',
        body: 'Aline Mukamana: Any update?',
        data: { conversationId: 'conv-existing' },
        dedupeKey: 'message:msg-1:provider-user-1',
      }),
    );
    expect(notifications.notify).not.toHaveBeenCalledWith(
      expect.objectContaining({ userId: clientUserId }),
    );
  });

  it('reuses the existing thread instead of creating a duplicate', async () => {
    prisma.conversation.findFirst.mockResolvedValue({ id: 'conv-existing' });

    const result = await service.startConversation(clientUserId, { providerId: 'provider-1' });

    expect(prisma.conversation.createMany).not.toHaveBeenCalled();
    expect(result.created).toBe(false);
    expect(result.id).toBe('conv-existing');
  });

  it('does not notify when no opening message was supplied', async () => {
    await service.startConversation(clientUserId, { providerId: 'provider-1' });

    expect(notifications.notify).not.toHaveBeenCalled();
  });

  it('refuses provider accounts', async () => {
    prisma.clientProfile.findUnique.mockResolvedValue(null);

    await expect(service.startConversation('provider-user-1', { providerId: 'provider-2' })).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

});
describe('MessagingService.assertParticipant without a workspace context', () => {
  let service: MessagingService;
  let prisma: any;
  let providerContext: any;

  beforeEach(() => {
    prisma = {
      clientProfile: { findUnique: jest.fn().mockResolvedValue(null) },
      provider: { findUnique: jest.fn().mockResolvedValue({ workspaceId: 'ws-1' }) },
      conversationParticipant: {
        findFirst: jest.fn().mockResolvedValue({ id: 'part-2', providerId: 'provider-1' }),
      },
      conversation: { findUnique: jest.fn() },
      workspaceMembership: { findUnique: jest.fn() },
    };
    providerContext = { getProviderIdsForUser: jest.fn().mockResolvedValue(['provider-1']) };
    // Socket path: no WorkspaceContextService, like the gateway.
    service = new MessagingService(prisma, providerContext, { notify: jest.fn() } as any);
  });

  it('rejects an unassigned conversation for a MEMBER', async () => {
    prisma.workspaceMembership.findUnique.mockResolvedValue({ id: 'mem-1', role: 'MEMBER', status: 'ACTIVE' });
    prisma.conversation.findUnique.mockResolvedValue({
      id: 'conv-1',
      serviceRequest: { assignedMembershipId: 'mem-2' },
    });

    await expect(service.assertParticipant('conv-1', 'provider-user-1')).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('allows a conversation assigned to that MEMBER', async () => {
    prisma.workspaceMembership.findUnique.mockResolvedValue({ id: 'mem-1', role: 'MEMBER', status: 'ACTIVE' });
    prisma.conversation.findUnique.mockResolvedValue({
      id: 'conv-1',
      serviceRequest: { assignedMembershipId: 'mem-1' },
    });

    await expect(service.assertParticipant('conv-1', 'provider-user-1')).resolves.toEqual(
      expect.objectContaining({ id: 'part-2' }),
    );
  });

  it('does not restrict an OWNER', async () => {
    prisma.workspaceMembership.findUnique.mockResolvedValue({ id: 'mem-1', role: 'OWNER', status: 'ACTIVE' });

    await expect(service.assertParticipant('conv-1', 'provider-user-1')).resolves.toEqual(
      expect.objectContaining({ id: 'part-2' }),
    );
    expect(prisma.conversation.findUnique).not.toHaveBeenCalled();
  });
});

describe('MessagingService attachments', () => {
  let service: MessagingService;
  let prisma: any;
  let providerContext: any;
  let notifications: any;
  let storage: any;

  const userId = 'client-user-1';
  const conversationId = 'conv-1';
  const prefix = `message-attachments/${conversationId}/${userId}/`;

  beforeEach(() => {
    prisma = {
      clientProfile: { findUnique: jest.fn().mockResolvedValue({ id: 'client-1', userId }) },
      provider: { findUnique: jest.fn() },
      conversationParticipant: {
        findFirst: jest.fn().mockResolvedValue({ id: 'part-1', clientId: 'client-1' }),
        findMany: jest.fn().mockResolvedValue([
          { client: { userId }, provider: null },
          { client: null, provider: { userId: 'provider-user-1' } },
        ]),
        update: jest.fn(),
      },
      conversation: { findUnique: jest.fn().mockResolvedValue({ serviceRequestId: 'req-1' }), update: jest.fn() },
      workspaceMembership: { findUnique: jest.fn() },
      message: {
        create: jest.fn().mockResolvedValue({
          id: 'msg-1',
          sender: { firstName: 'Aline', lastName: 'Mukamana' },
        }),
        updateMany: jest.fn(),
        count: jest.fn().mockResolvedValue(0),
      },
      $transaction: jest.fn((ops: any[]) => Promise.all(ops)),
    };
    providerContext = { getProviderIdsForUser: jest.fn().mockResolvedValue([]) };
    notifications = { notify: jest.fn() };
    storage = {
      upload: jest.fn(),
      statObject: jest.fn(),
      getUrl: jest.fn((key: string) => `https://cdn.test/${key}`),
    };
    service = new MessagingService(prisma, providerContext, notifications, undefined, storage);
  });

  it('uploads an image under the conversation/sender prefix', async () => {
    const buffer = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
    storage.upload.mockResolvedValue({ key: `${prefix}photo.jpg`, url: 'https://cdn.test/photo.jpg' });

    const result = await service.uploadAttachment(conversationId, userId, {
      buffer,
      size: buffer.length,
      originalname: 'photo.jpg',
    } as any);

    expect(storage.upload).toHaveBeenCalledWith(
      buffer,
      'photo.jpg',
      'image/jpeg',
      `message-attachments/${conversationId}/${userId}`,
    );
    expect(result).toEqual({
      storageKey: `${prefix}photo.jpg`,
      url: 'https://cdn.test/photo.jpg',
      mimeType: 'image/jpeg',
      sizeBytes: buffer.length,
    });
  });

  it('accepts a video upload', async () => {
    const buffer = Buffer.concat([
      Buffer.from([0x00, 0x00, 0x00, 0x18]),
      Buffer.from('ftypmp42', 'ascii'),
      Buffer.alloc(8),
    ]);
    storage.upload.mockResolvedValue({ key: `${prefix}clip.mp4`, url: 'https://cdn.test/clip.mp4' });

    const result = await service.uploadAttachment(conversationId, userId, {
      buffer,
      size: buffer.length,
      originalname: 'clip.mp4',
    } as any);

    expect(result.mimeType).toBe('video/mp4');
  });

  it('stores attachment metadata read from storage, not the client', async () => {
    const storageKey = `${prefix}photo.jpg`;
    storage.statObject.mockResolvedValue({ sizeBytes: 2048, mimeType: 'image/jpeg' });

    await service.sendMessage(conversationId, userId, '', [{ storageKey }]);

    expect(prisma.message.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          body: null,
          attachments: {
            create: [
              {
                storageKey,
                url: `https://cdn.test/${storageKey}`,
                mimeType: 'image/jpeg',
                sizeBytes: 2048,
              },
            ],
          },
        }),
      }),
    );
    expect(notifications.notify).toHaveBeenCalledWith(
      expect.objectContaining({ body: 'Aline Mukamana: Sent a photo' }),
    );
  });

  it('rejects a message with neither text nor attachments', async () => {
    await expect(service.sendMessage(conversationId, userId, '   ')).rejects.toThrow(
      'A message needs text or at least one attachment',
    );
  });

  it('rejects an attachment uploaded by someone else', async () => {
    await expect(
      service.sendMessage(conversationId, userId, '', [
        { storageKey: 'message-attachments/conv-1/someone-else/photo.jpg' },
      ]),
    ).rejects.toThrow('Invalid attachment reference');
  });

  it('marks ordinary text messages as TEXT independently of pricing', async () => {
    await service.sendMessage(conversationId, userId, 'Are you available tomorrow?');

    expect(prisma.message.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ kind: 'TEXT', body: 'Are you available tomorrow?' }),
      }),
    );
  });
});

describe('MessagingService conversation events', () => {
  let service: MessagingService;
  let prisma: any;
  let registry: any;

  beforeEach(() => {
    prisma = {
      clientProfile: { findUnique: jest.fn() },
      serviceRequest: { findUnique: jest.fn().mockResolvedValue({ clientId: 'client-1' }) },
      conversation: {
        findFirst: jest.fn().mockResolvedValue({ id: 'conv-1' }),
        createMany: jest.fn().mockResolvedValue({ count: 1 }),
        findFirstOrThrow: jest.fn().mockResolvedValue({ id: 'conv-2' }),
        findUnique: jest.fn().mockResolvedValue({ id: 'conv-1', serviceRequestId: 'request-1' }),
        update: jest.fn(),
      },
      conversationParticipant: {
        createMany: jest.fn(),
        findFirst: jest.fn(),
        findMany: jest.fn().mockResolvedValue([]),
      },
      message: { create: jest.fn().mockResolvedValue({ id: 'event-1', kind: 'PRICE_OFFER' }) },
      $transaction: jest.fn((ops: any) => (Array.isArray(ops) ? Promise.all(ops) : ops(prisma))),
    };
    registry = { emitToRoom: jest.fn() };
    service = new MessagingService(
      prisma,
      { getProviderIdsForUser: jest.fn().mockResolvedValue([]) } as any,
      { notify: jest.fn() } as any,
      undefined,
      undefined,
      registry,
    );
  });

  it('does not insert a pricing event for a sender outside the conversation', async () => {
    prisma.clientProfile.findUnique.mockResolvedValue(null);
    prisma.conversationParticipant.findFirst.mockResolvedValue(null);

    const result = await service.createConversationEvent({
      requestId: 'request-1',
      providerId: 'provider-1',
      senderId: 'competing-provider-user',
      kind: 'PRICE_OFFER' as any,
    });

    expect(result).toBeNull();
    expect(prisma.message.create).not.toHaveBeenCalled();
    expect(registry.emitToRoom).not.toHaveBeenCalled();
  });

  it('inserts a pricing event for a conversation participant', async () => {
    prisma.clientProfile.findUnique.mockResolvedValue({ id: 'client-1', userId: 'client-user-1' });
    prisma.conversationParticipant.findFirst.mockResolvedValue({ id: 'part-1', clientId: 'client-1' });

    const result = await service.createConversationEvent({
      requestId: 'request-1',
      providerId: 'provider-1',
      senderId: 'client-user-1',
      kind: 'PRICE_OFFER' as any,
      quoteId: 'quote-1',
    });

    expect(result?.conversationId).toBe('conv-1');
    expect(prisma.message.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ kind: 'PRICE_OFFER', quoteId: 'quote-1' }),
      }),
    );
  });

  it('gives a provider who answers an open request their own chat', async () => {
    prisma.clientProfile.findUnique.mockResolvedValue({ id: 'client-1' });
    prisma.conversationParticipant.findFirst.mockResolvedValue({ id: 'part-1' });
    prisma.conversation.findFirst.mockResolvedValue(null);

    const result = await service.createConversationEvent({
      requestId: 'request-1',
      providerId: 'provider-2',
      senderId: 'provider-user-2',
      kind: 'PRICE_OFFER' as any,
    });

    expect(result?.conversationId).toBe('conv-2');
    expect(prisma.conversation.createMany.mock.calls[0][0].data).toEqual([
      { serviceRequestId: 'request-1', providerId: 'provider-2' },
    ]);
  });
});

describe('MessagingService pagination and read state', () => {
  let service: MessagingService;
  let prisma: any;
  let registry: any;

  const lastReadAt = new Date('2026-01-01T10:00:00.000Z');

  beforeEach(() => {
    prisma = {
      clientProfile: { findUnique: jest.fn().mockResolvedValue({ id: 'client-1', userId: 'client-user-1' }) },
      providerContext: { getProviderIdsForUser: jest.fn().mockResolvedValue([]) },
      conversation: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'conv-1',
            participants: [{ id: 'part-1', clientId: 'client-1', lastReadAt }],
          },
        ]),
        findUnique: jest.fn(),
        updateMany: jest.fn(),
      },
      conversationParticipant: {
        findFirst: jest.fn().mockResolvedValue({ id: 'part-1', clientId: 'client-1', lastReadAt }),
        findMany: jest
          .fn()
          .mockResolvedValue([
            { client: { userId: 'client-user-1' }, provider: null },
            { client: null, provider: { userId: 'provider-user-1' } },
          ]),
        update: jest.fn(),
      },
      workspaceMembership: { findUnique: jest.fn() },
      message: {
        findMany: jest.fn().mockResolvedValue([{ id: 'newer' }, { id: 'older' }]),
        count: jest.fn().mockResolvedValue(3),
        groupBy: jest.fn().mockResolvedValue([{ conversationId: 'conv-1', _count: { _all: 3 } }]),
        updateMany: jest.fn(),
      },
    };
    registry = { emitToRoom: jest.fn() };
    service = new MessagingService(
      prisma,
      { getProviderIdsForUser: jest.fn().mockResolvedValue([]) } as any,
      { notify: jest.fn() } as any,
      undefined,
      undefined,
      registry,
    );
  });

  it('paginates conversations and counts only unread messages after lastReadAt', async () => {
    const rows = await service.listConversations('client-user-1', { page: 2, limit: 20 });

    expect(prisma.conversation.findMany).toHaveBeenCalledWith(expect.objectContaining({ skip: 20, take: 20 }));
    // One grouped query for the page, never a count per conversation.
    expect(prisma.message.count).not.toHaveBeenCalled();
    expect(prisma.message.groupBy).toHaveBeenCalledTimes(1);
    expect(prisma.message.groupBy).toHaveBeenCalledWith(
      expect.objectContaining({
        by: ['conversationId'],
        where: {
          senderId: { not: 'client-user-1' },
          deletedAt: null,
          OR: [{ conversationId: 'conv-1', createdAt: { gt: lastReadAt } }],
        },
      }),
    );
    expect(rows[0].unreadCount).toBe(3);
  });

  it('derives the provider from participants without requesting a nonexistent relation', async () => {
    prisma.conversation.findMany.mockResolvedValueOnce([
      {
        id: 'conv-2',
        participants: [
          { id: 'part-1', clientId: 'client-1', lastReadAt, provider: null },
          {
            id: 'part-2',
            providerId: 'provider-1',
            provider: {
              id: 'provider-1',
              businessName: 'BassCulture DJ',
              user: { avatarUrl: 'avatar.png' },
            },
          },
        ],
      },
    ]);

    const rows = await service.listConversations('client-user-1');

    const include = prisma.conversation.findMany.mock.calls[0][0].include;
    expect(include).not.toHaveProperty('provider');
    expect(rows[0].provider).toEqual(
      expect.objectContaining({ id: 'provider-1', businessName: 'BassCulture DJ' }),
    );
  });

  it('loads pricing relations alongside ordinary message history', async () => {
    await service.listMessages('conv-1', 'client-user-1');

    const include = prisma.message.findMany.mock.calls[0][0].include;
    expect(include).toEqual(
      expect.objectContaining({
        attachments: true,
        quote: expect.any(Object),
        quoteRevision: expect.any(Object),
        agreement: expect.anything(),
      }),
    );
  });

  it('returns the requested page of messages in chronological order', async () => {
    const rows = await service.listMessages('conv-1', 'client-user-1', {
      limit: 10,
      before: '2026-02-01T00:00:00.000Z',
    });

    expect(prisma.message.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { conversationId: 'conv-1', createdAt: { lt: new Date('2026-02-01T00:00:00.000Z') } },
        orderBy: { createdAt: 'desc' },
        take: 10,
      }),
    );
    expect(rows).toEqual([{ id: 'older' }, { id: 'newer' }]);
  });

  it('emits a read event with the server timestamp', async () => {
    await service.markRead('conv-1', 'client-user-1');

    expect(prisma.conversationParticipant.update).toHaveBeenCalled();
    expect(registry.emitToRoom).toHaveBeenCalledWith(
      expect.stringContaining('provider-user-1'),
      'message:read',
      expect.objectContaining({ conversationId: 'conv-1', userId: 'client-user-1' }),
    );
  });
});

describe('MessagingService reliable sending', () => {
  let service: MessagingService;
  let prisma: any;
  let registry: any;
  let notifications: any;
  let storage: any;

  const me = 'client-user-1';
  const saved = (over = {}) => ({
    id: 'msg-1',
    conversationId: 'conv-1',
    senderId: me,
    kind: 'TEXT',
    body: 'Hello',
    createdAt: new Date(),
    attachments: [],
    ...over,
  });

  beforeEach(() => {
    prisma = {
      clientProfile: { findUnique: jest.fn().mockResolvedValue({ id: 'client-1', userId: me }) },
      conversationParticipant: {
        findFirst: jest.fn().mockResolvedValue({ id: 'part-1', clientId: 'client-1' }),
        findMany: jest.fn().mockResolvedValue([
          { client: { userId: me }, provider: null },
          { client: null, provider: { userId: 'provider-user-1' } },
        ]),
      },
      conversation: { findUnique: jest.fn().mockResolvedValue({ serviceRequestId: 'req-1' }), update: jest.fn() },
      message: {
        create: jest.fn().mockResolvedValue(saved()),
        findUnique: jest.fn().mockResolvedValue(null),
        findFirst: jest.fn().mockResolvedValue(saved()),
        findMany: jest.fn().mockResolvedValue([]),
        update: jest.fn(({ data }: any) => Promise.resolve(saved(data))),
      },
      messageReaction: { upsert: jest.fn(), deleteMany: jest.fn() },
      $transaction: jest.fn((ops: any[]) => Promise.all(ops)),
    };
    registry = { emitToRoom: jest.fn() };
    notifications = { notify: jest.fn().mockResolvedValue(undefined) };
    storage = { upload: jest.fn().mockResolvedValue({ key: 'k', url: 'u' }), statObject: jest.fn(), getUrl: jest.fn() };
    service = new MessagingService(
      prisma,
      { getProviderIdsForUser: jest.fn().mockResolvedValue([]) } as any,
      notifications,
      undefined,
      storage,
      registry,
    );
  });

  it('returns the first message when the same send is repeated', async () => {
    prisma.message.findUnique.mockResolvedValue(saved());
    const result = await service.sendMessage('conv-1', me, 'Hello', [], { clientMessageId: 'abc-12345' });
    expect(result.id).toBe('msg-1');
    expect(prisma.message.create).not.toHaveBeenCalled();
    expect(notifications.notify).not.toHaveBeenCalled();
  });

  it('returns the winner when two copies of one send race', async () => {
    prisma.message.findUnique.mockResolvedValueOnce(null).mockResolvedValueOnce(saved());
    prisma.message.create.mockRejectedValue({ code: 'P2002' });
    const result = await service.sendMessage('conv-1', me, 'Hello', [], { clientMessageId: 'abc-12345' });
    expect(result.id).toBe('msg-1');
    expect(notifications.notify).not.toHaveBeenCalled();
  });

  it('refuses a send id already used in another chat', async () => {
    prisma.message.findUnique.mockResolvedValue(saved({ conversationId: 'conv-2' }));
    await expect(
      service.sendMessage('conv-1', me, 'Hello', [], { clientMessageId: 'abc-12345' }),
    ).rejects.toThrow('already sent in another chat');
  });

  it('still succeeds when the notification cannot be queued', async () => {
    notifications.notify.mockRejectedValue(new Error('redis down'));
    await expect(service.sendMessage('conv-1', me, 'Hello')).resolves.toEqual(expect.objectContaining({ id: 'msg-1' }));
  });

  it('stores a shared location with text older apps can open', async () => {
    prisma.message.create.mockResolvedValue(saved({ latitude: -1.95 }));
    await service.sendMessage('conv-1', me, null, [], {
      location: { latitude: -1.95, longitude: 30.06, label: ' Blue gate ' },
    });
    const { data } = prisma.message.create.mock.calls[0][0];
    expect(data).toEqual(expect.objectContaining({ latitude: -1.95, longitude: 30.06, locationLabel: 'Blue gate' }));
    expect(data.body).toBe('📍 Blue gate\nhttps://www.google.com/maps/search/?api=1&query=-1.95,30.06');
    // The address itself never goes into a push notification.
    expect(notifications.notify).toHaveBeenCalledWith(expect.objectContaining({ body: 'Someone: Shared a location' }));
  });

  it('refuses a reply to a message from another chat', async () => {
    prisma.message.findFirst.mockResolvedValue(null);
    await expect(service.sendMessage('conv-1', me, 'Yes', [], { replyToId: 'other' })).rejects.toThrow(
      'not in this chat',
    );
  });

  it('erases an exact location for good when it is deleted', async () => {
    prisma.message.findFirst.mockResolvedValue(saved({ latitude: -1.95, longitude: 30.06 }));
    await service.deleteMessage('conv-1', 'msg-1', me);
    expect(prisma.message.update.mock.calls[0][0].data).toEqual(
      expect.objectContaining({ body: null, latitude: null, longitude: null, locationLabel: null }),
    );
  });

  it('keeps deleted text for review but never returns it', async () => {
    const result = await service.deleteMessage('conv-1', 'msg-1', me);
    expect(prisma.message.update.mock.calls[0][0].data).not.toHaveProperty('body');
    expect(result.body).toBeNull();
    expect(registry.emitToRoom).toHaveBeenCalledWith(
      'conversation:conv-1',
      'message:updated',
      expect.objectContaining({ body: null }),
    );
  });

  it('hides a deleted message quoted in a reply', async () => {
    prisma.message.findMany.mockResolvedValue([
      saved({ replyTo: { id: 'x', body: 'secret', deletedAt: new Date(), attachments: [{}] } }),
    ]);
    const [row] = (await service.listMessages('conv-1', me)) as any[];
    expect(row.replyTo).toEqual(expect.objectContaining({ body: null, attachments: [] }));
  });

  it.each(['editMessage', 'deleteMessage'] as const)("%s refuses someone else's message", async (action) => {
    prisma.message.findFirst.mockResolvedValue(saved({ senderId: 'provider-user-1' }));
    await expect(service[action]('conv-1', 'msg-1', me, 'changed')).rejects.toThrow('only change your own');
  });

  it('does not let a price offer be edited or deleted', async () => {
    prisma.message.findFirst.mockResolvedValue(saved({ kind: 'PRICE_OFFER' }));
    await expect(service.deleteMessage('conv-1', 'msg-1', me)).rejects.toThrow('Offers and bookings');
  });

  it('stops editing after 15 minutes', async () => {
    prisma.message.findFirst.mockResolvedValue(saved({ createdAt: new Date(Date.now() - 16 * 60_000) }));
    await expect(service.editMessage('conv-1', 'msg-1', me, 'changed')).rejects.toThrow('15 minutes');
  });

  it('asks the app to reload when too much was missed', async () => {
    prisma.message.findMany
      .mockResolvedValueOnce(Array.from({ length: 101 }, () => saved()))
      .mockResolvedValueOnce([saved()]);
    const result = await service.conversationUpdates('conv-1', me, '2026-01-01T00:00:00.000Z');
    expect(result.reset).toBe(true);
    expect(result.messages).toHaveLength(1);
  });

  it('recognises a voice note inside a video container', async () => {
    const buffer = Buffer.from([0x1a, 0x45, 0xdf, 0xa3, 0, 0, 0, 0]);
    const file = { buffer, size: 8, originalname: 'v.webm' };
    expect((await service.uploadAttachment('conv-1', me, { ...file, mimetype: 'audio/webm' } as any)).mimeType).toBe('audio/webm');
    expect((await service.uploadAttachment('conv-1', me, { ...file, mimetype: 'video/webm' } as any)).mimeType).toBe('video/webm');
    await expect(
      service.uploadAttachment('conv-1', me, { ...file, buffer: Buffer.from('<html>'), mimetype: 'audio/webm' } as any),
    ).rejects.toThrow('You can send photos');
  });
});
