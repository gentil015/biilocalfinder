jest.mock('@/src/services/api/client', () => ({
  apiRequest: jest.fn(),
  toQueryString: jest.fn((params: Record<string, unknown>) => {
    const entries = Object.entries(params).filter(([, value]) => value !== undefined && value !== null);
    if (!entries.length) return '';
    const search = new URLSearchParams(entries.map(([key, value]) => [key, String(value)]));
    return `?${search.toString()}`;
  }),
}));

import { apiRequest, toQueryString } from '@/src/services/api/client';
import { messagingApi } from '@/src/services/api/endpoints/messaging';

describe('messaging API', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('normalizes API participants into user ids and supports pagination', async () => {
    (apiRequest as jest.Mock).mockResolvedValue([
      {
        id: 'conv-1',
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-02T00:00:00.000Z',
        unreadCount: 2,
        participants: [
          {
            clientId: 'client-profile-1',
            client: { user: { id: 'client-user-1', firstName: 'Aline', lastName: 'Mukamana' } },
            lastReadAt: '2026-01-01T12:00:00.000Z',
          },
          {
            providerId: 'provider-1',
            provider: { id: 'provider-1', businessName: 'BassCulture DJ', user: { id: 'provider-user-1' } },
          },
        ],
        provider: { id: 'provider-1', businessName: 'BassCulture DJ', user: { avatarUrl: 'avatar.png' } },
        messages: [{ id: 'msg-1', body: 'Any update?', conversationId: 'conv-1' }],
      },
    ]);

    const rows = await messagingApi.conversations({ page: 2, limit: 20 });

    expect(toQueryString).toHaveBeenCalledWith({ page: 2, limit: 20 });
    expect(rows[0].participants?.map((participant) => participant.id)).toEqual([
      'client-user-1',
      'provider-user-1',
    ]);
    expect(rows[0].provider?.avatarUrl).toBe('avatar.png');
    expect(rows[0].unreadCount).toBe(2);
    expect(rows[0].lastMessage?.body).toBe('Any update?');
  });

  it('derives the provider from participants when the API omits the flat provider', async () => {
    (apiRequest as jest.Mock).mockResolvedValue([
      {
        id: 'conv-2',
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-02T00:00:00.000Z',
        participants: [
          {
            providerId: 'provider-1',
            provider: {
              id: 'provider-1',
              businessName: 'BassCulture DJ',
              user: { id: 'provider-user-1', avatarUrl: 'avatar.png' },
            },
          },
        ],
      },
    ]);

    const rows = await messagingApi.conversations();

    expect(rows[0].provider).toEqual({
      id: 'provider-1',
      businessName: 'BassCulture DJ',
      avatarUrl: 'avatar.png',
    });
    expect(rows[0].providerId).toBe('provider-1');
  });

  it('passes cursor pagination to message history', async () => {
    (apiRequest as jest.Mock).mockResolvedValue([]);

    await messagingApi.messages('conv-1', { limit: 25, before: '2026-02-01T00:00:00.000Z' });

    expect(apiRequest).toHaveBeenCalledWith(
      '/conversations/conv-1/messages?limit=25&before=2026-02-01T00%3A00%3A00.000Z',
    );
  });

  it('sends ordinary text without pricing fields', async () => {
    (apiRequest as jest.Mock).mockResolvedValue({ id: 'msg-1' });

    await messagingApi.sendMessage('conv-1', '  Are you available?  ');

    expect(apiRequest).toHaveBeenCalledWith('/conversations/conv-1/messages', {
      method: 'POST',
      body: JSON.stringify({ body: 'Are you available?' }),
    });
  });

  it('sends attachment-only messages without inventing a blank body', async () => {
    (apiRequest as jest.Mock).mockResolvedValue({ id: 'msg-2' });

    await messagingApi.sendMessage('conv-1', undefined, [{ storageKey: 'message-attachments/conv-1/client/photo.jpg' }]);

    expect(apiRequest).toHaveBeenCalledWith('/conversations/conv-1/messages', {
      method: 'POST',
      body: JSON.stringify({
        attachments: [{ storageKey: 'message-attachments/conv-1/client/photo.jpg' }],
      }),
    });
  });
});
