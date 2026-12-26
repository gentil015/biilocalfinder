import { NotificationType } from '@prisma/client';
import { NotificationsService } from './notifications.service';

describe('NotificationsService email defaults', () => {
  const queue: any = { add: jest.fn(), addBulk: jest.fn() };

  function build(role: 'PROVIDER' | 'CLIENT', rows: any[] = []) {
    const prisma: any = {
      notificationPreference: {
        findMany: jest.fn().mockResolvedValue(rows),
        findUnique: jest.fn().mockImplementation(({ where }: any) =>
          Promise.resolve(rows.find((row) => row.category === where.userId_category.category) ?? null),
        ),
      },
      notificationOutbox: {
        create: jest.fn().mockResolvedValue({}),
        createMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
      user: { findUnique: jest.fn().mockResolvedValue({ role }) },
    };
    return { service: new NotificationsService(prisma, queue, {} as any) };
  }

  it('turns email on by default for providers', async () => {
    const { service } = build('PROVIDER');
    const prefs = await service.getPreferences('u1');
    expect(prefs.every((pref) => pref.email)).toBe(true);
  });

  it('keeps email off by default for clients', async () => {
    const { service } = build('CLIENT');
    const prefs = await service.getPreferences('u1');
    expect(prefs.every((pref) => !pref.email)).toBe(true);
  });

  it('honours an explicit provider opt-out', async () => {
    const { service } = build('PROVIDER', [
      { category: 'BOOKINGS', inApp: true, push: true, email: false },
    ]);
    const prefs = await service.getPreferences('u1');
    expect(prefs.find((pref) => pref.category === 'BOOKINGS')?.email).toBe(false);
    expect(prefs.find((pref) => pref.category === 'MESSAGES')?.email).toBe(true);
  });

  it('uses the provider default when resolving an effective preference', async () => {
    const { service } = build('PROVIDER');
    const pref = await service.getEffectivePreferenceForType('u1', 'BOOKING_CREATED');
    expect(pref).toMatchObject({ category: 'BOOKINGS', email: true });
  });
});

describe('NotificationsService dedupe', () => {
  it('does not requeue an event key already persisted in the outbox', async () => {
    const queue: any = { add: jest.fn(), addBulk: jest.fn() };
    const duplicate = Object.assign(new Error('duplicate event key'), { code: 'P2002' });
    const prisma: any = {
      notificationOutbox: {
        create: jest.fn().mockResolvedValueOnce({}).mockRejectedValueOnce(duplicate),
      },
    };
    const service = new NotificationsService(prisma, queue, {} as any);
    const data = {
      userId: 'u1',
      type: NotificationType.NEW_MESSAGE,
      title: 'New message',
      eventKey: 'message:m1:u1',
    };

    await service.notify(data);
    await service.notify(data);

    expect(queue.add).toHaveBeenCalledTimes(1);
  });

  it('uses a stable BullMQ job id when a dedupe key is supplied', async () => {
    const queue: any = { add: jest.fn(), addBulk: jest.fn() };
    const prisma: any = {
      notificationOutbox: { create: jest.fn().mockResolvedValue({}) },
    };
    const service = new NotificationsService(prisma, queue, {} as any);
    const data = {
      userId: 'u1',
      type: NotificationType.NEW_MESSAGE,
      title: 'New message',
      dedupeKey: 'message:m1:u1',
    };

    await service.notify(data);

    expect(queue.add).toHaveBeenCalledWith(
      'dispatch',
      expect.objectContaining(data),
      expect.objectContaining({ jobId: 'message.m1.u1' }),
    );
  });
});

describe('NotificationsService reminder filters', () => {
  it('limits reminder queries to reminder notification types', async () => {
    const prisma: any = {
      notification: {
        findMany: jest.fn().mockResolvedValue([]),
        count: jest.fn().mockResolvedValue(0),
      },
      user: { findUnique: jest.fn().mockResolvedValue({ role: 'CLIENT' }) },
      $transaction: jest.fn((queries: Promise<unknown>[]) => Promise.all(queries)),
    };
    const service = new NotificationsService(prisma, { add: jest.fn() } as any, {} as any);

    await service.findMine('u1', 1, 20, { remindersOnly: true });

    expect(prisma.notification.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          type: { in: expect.arrayContaining(['BOOKING_REMINDER', 'REVIEW_REQUEST', 'MESSAGE_UNREAD_REMINDER']) },
        }),
      }),
    );
  });

  it('intersects reminder types with the selected category', async () => {
    const prisma: any = {
      notification: {
        findMany: jest.fn().mockResolvedValue([]),
        count: jest.fn().mockResolvedValue(0),
      },
      user: { findUnique: jest.fn().mockResolvedValue({ role: 'CLIENT' }) },
      $transaction: jest.fn((queries: Promise<unknown>[]) => Promise.all(queries)),
    };
    const service = new NotificationsService(prisma, { add: jest.fn() } as any, {} as any);

    await service.findMine('u1', 1, 20, { category: 'BOOKINGS', remindersOnly: true });

    const types = prisma.notification.findMany.mock.calls[0][0].where.type.in as string[];
    expect(types).toContain('BOOKING_REMINDER');
    expect(types).toContain('BOOKING_PENDING_RESPONSE_REMINDER');
    expect(types).not.toContain('NEW_MESSAGE');
  });
});

describe('NotificationsService engagement analytics', () => {
  it('aggregates opens, clicks, returns, bookings, delivery, and click-through rate', async () => {
    const prisma: any = {
      notification: {
        findMany: jest.fn().mockResolvedValue([
          { campaignKey: 'weekly_discovery', openedAt: new Date(), clickedAt: new Date(), returnedAt: new Date(), attributedBookings: 1 },
          { campaignKey: 'weekly_discovery', openedAt: null, clickedAt: null, returnedAt: null, attributedBookings: 0 },
        ]),
      },
      notificationPreference: { count: jest.fn().mockResolvedValue(4) },
      $queryRaw: jest.fn().mockResolvedValue([{ campaignKey: 'weekly_discovery', delivered: 2n }]),
    };
    const service = new NotificationsService(prisma, { add: jest.fn() } as any, {} as any);

    const result = await service.getEngagementAnalytics(30);

    expect(result.optOuts.discoveryCategory).toBe(4);
    expect(result.campaigns.weekly_discovery).toMatchObject({
      sent: 2,
      opened: 1,
      clicked: 1,
      returned: 1,
      bookings: 1,
      delivered: 2,
      clickThroughRate: 0.5,
    });
  });

  it('tracks clicks only for the authenticated notification owner', async () => {
    const prisma: any = {
      notification: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        findUnique: jest.fn().mockResolvedValue({ id: 'n1', userId: 'u1' }),
      },
    };
    const service = new NotificationsService(prisma, { add: jest.fn() } as any, {} as any);

    await service.trackClick('n1', 'u1');

    expect(prisma.notification.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'n1', userId: 'u1', archivedAt: null } }),
    );
  });
});

describe('NotificationsService queue failures', () => {
  const data = { userId: 'u1', type: NotificationType.NEW_SERVICE_REQUEST, title: 'New service request' };

  function prismaMock() {
    return {
      notificationOutbox: {
        create: jest.fn().mockResolvedValue({}),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        createMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
    } as any;
  }

  it('does not fail the caller when a single notification cannot be queued', async () => {
    const queue: any = { add: jest.fn().mockRejectedValue(new Error('redis down')), addBulk: jest.fn() };
    const prisma = prismaMock();
    const service = new NotificationsService(prisma, queue, {} as any);
    jest.spyOn((service as any).logger, 'warn').mockImplementation(() => undefined);

    await expect(service.notify(data)).resolves.toBeUndefined();
    // The next recovery run sends it.
    expect(prisma.notificationOutbox.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ data: { availableAt: expect.any(Date) } }),
    );
  });

  it('does not fail the caller when bulk notifications cannot be queued', async () => {
    const queue: any = { add: jest.fn(), addBulk: jest.fn().mockRejectedValue(new Error('redis down')) };
    const service = new NotificationsService(prismaMock(), queue, {} as any);
    jest.spyOn((service as any).logger, 'warn').mockImplementation(() => undefined);

    await expect(service.notifyMany([data])).resolves.toBeUndefined();
  });

  it('does not fail the caller when the outbox write fails', async () => {
    const prisma = prismaMock();
    prisma.notificationOutbox.create.mockRejectedValue(new Error('db down'));
    const queue: any = { add: jest.fn(), addBulk: jest.fn() };
    const service = new NotificationsService(prisma, queue, {} as any);
    jest.spyOn((service as any).logger, 'warn').mockImplementation(() => undefined);

    await expect(service.notify(data)).resolves.toBeUndefined();
    expect(queue.add).not.toHaveBeenCalled();
  });
});

describe('NotificationsService late messages', () => {
  const HOUR = 60 * 60 * 1000;
  function setup(rows: any[]) {
    const updateMany = jest.fn().mockResolvedValue({ count: 0 });
    const prisma: any = { $queryRaw: jest.fn().mockResolvedValue(rows), notificationOutbox: { updateMany } };
    const service = new NotificationsService(prisma, {} as any, {} as any);
    const deliver = (service.deliver = jest.fn().mockResolvedValue(null));
    return { service, deliver, updateMany };
  }
  const row = (type: NotificationType, hours: number, payload = {}) => ({
    eventKey: `booking:1:${type}`,
    userId: 'u1',
    type,
    payload: { title: 'Hi', ...payload },
    attempts: 0,
    createdAt: new Date(Date.now() - hours * HOUR),
  });

  it('alerts for recent messages and permits, and only lists other old ones', async () => {
    const { service, deliver } = setup([
      row('NEW_QUOTE', 2),
      row('NEW_QUOTE', 72),
      row('VERIFICATION_EXPIRING', 72),
      row('SYSTEM_ANNOUNCEMENT', 72, { channels: ['email'] }),
    ]);

    await expect(service.recoverPendingOutbox()).resolves.toBe(4);

    const sent = deliver.mock.calls.map(([data]) => data);
    expect(sent.map((data) => data.channels)).toEqual([undefined, ['inApp'], undefined, []]);
    expect(sent[0].writtenAt).toEqual(expect.any(String));
  });

  it('sends the other messages when one fails', async () => {
    const { service, deliver } = setup([row('NEW_QUOTE', 1), row('NEW_REVIEW', 1)]);
    jest.spyOn((service as any).logger, 'warn').mockImplementation(() => undefined);
    deliver.mockRejectedValueOnce(new Error('no'));

    await expect(service.recoverPendingOutbox()).resolves.toBe(2);
    expect(deliver).toHaveBeenCalledTimes(2);
  });

  it('drops messages older than 30 days and gives up after 5 tries', async () => {
    const { service, deliver, updateMany } = setup([]);

    await expect(service.recoverPendingOutbox()).resolves.toBe(0);

    expect(updateMany.mock.calls.map(([call]) => call.data.status)).toEqual(['CANCELLED', 'FAILED']);
    expect(deliver).not.toHaveBeenCalled();
  });

  it('does not send a message that was already sent', async () => {
    const { service } = setup([]);
    await expect(service.claimOutboxEvent('done')).resolves.toBe(false);
  });
});
