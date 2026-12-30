import { RemindersProcessor } from './reminders.processor';
import { translateNotification } from './notification-templates';

const chat = (over = {}) => ({
  id: 'c1', providerId: 'p1', provider: { userId: 'provider-user' },
  serviceRequest: { id: 'r1', providerId: 'p1', client: { userId: 'client-user' }, quotes: [], ...over },
});

function setup(chats: object[], claims: number[]) {
  const updateMany = jest.fn();
  claims.forEach((count) => updateMany.mockResolvedValueOnce({ count }));
  const prisma = {
    conversation: { findMany: jest.fn().mockResolvedValue(chats), updateMany },
    serviceRequest: { updateMany: jest.fn() },
  };
  const notifications = { notifyMany: jest.fn() };
  const processor = new RemindersProcessor(prisma as any, notifications as any, {} as any);
  return { prisma, notifications, run: () => (processor as any).chatsWithoutPrice(new Date('2027-02-02T10:00:00Z')) as Promise<number> };
}

describe('chats without a price', () => {
  it('reminds both people, and looks only at chats that talk for a day without a price', async () => {
    const { prisma, notifications, run } = setup([chat()], [1]);
    expect(await run()).toBe(1);
    expect(prisma.conversation.findMany.mock.calls[0][0].where).toMatchObject({
      quoteReminderSentAt: null,
      messages: { some: { kind: 'TEXT', createdAt: { lte: new Date('2027-02-01T10:00:00Z') } }, none: { kind: 'PRICE_OFFER' } },
    });
    const sent = notifications.notifyMany.mock.calls[0][0];
    expect(sent.map((item: any) => [item.userId, item.data.audience])).toEqual([['client-user', 'CLIENT'], ['provider-user', 'PROVIDER']]);
    expect(new Set(sent.map((item: any) => item.eventKey)).size).toBe(2);
    // The same provider does not also get the "pending request" reminder.
    expect(prisma.serviceRequest.updateMany).toHaveBeenCalled();
  });

  it('stays quiet when another copy of the server took the chat, or a price exists', async () => {
    const { notifications, run } = setup([chat(), chat({ quotes: [{ providerId: 'p1' }] })], [0, 1]);
    expect(await run()).toBe(0);
    expect(notifications.notifyMany).not.toHaveBeenCalled();
  });

  it('still reminds when only another provider sent a price', async () => {
    const { notifications, run } = setup([chat({ quotes: [{ providerId: 'p2' }] })], [1]);
    expect(await run()).toBe(1);
    expect(notifications.notifyMany).toHaveBeenCalledTimes(1);
  });

  it.each(['en', 'rw', 'fr', 'sw', 'es'])('has its own words for each side in %s', (locale) => {
    const text = (audience: string) =>
      translateNotification({ type: 'CHAT_NO_QUOTE_REMINDER', title: '-', body: '-', locale, data: { audience, clientName: 'Aline', providerName: 'Keza Paint' } });
    expect(text('CLIENT').title).toContain('Keza Paint');
    expect(text('PROVIDER').title).toContain('Aline');
    expect(text('CLIENT').body).not.toBe(text('PROVIDER').body);
  });
});
