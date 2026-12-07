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
        upsert: jest.fn().mockResolvedValue({}),
        createMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
      user: { findUnique: jest.fn().mockResolvedValue({ role }) },
    };
    return { service: new NotificationsService(prisma, queue) };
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
  it('uses a stable BullMQ job id when a dedupe key is supplied', async () => {
    const queue: any = { add: jest.fn(), addBulk: jest.fn() };
    const prisma: any = {
      notificationOutbox: { upsert: jest.fn().mockResolvedValue({}) },
    };
    const service = new NotificationsService(prisma, queue);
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
      expect.objectContaining({ jobId: 'message:m1:u1' }),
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
      $transaction: jest.fn((queries: Promise<unknown>[]) => Promise.all(queries)),
    };
    const service = new NotificationsService(prisma, { add: jest.fn() } as any);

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
      $transaction: jest.fn((queries: Promise<unknown>[]) => Promise.all(queries)),
    };
    const service = new NotificationsService(prisma, { add: jest.fn() } as any);

    await service.findMine('u1', 1, 20, { category: 'BOOKINGS', remindersOnly: true });

    const types = prisma.notification.findMany.mock.calls[0][0].where.type.in as string[];
    expect(types).toContain('BOOKING_REMINDER');
    expect(types).toContain('BOOKING_PENDING_RESPONSE_REMINDER');
    expect(types).not.toContain('NEW_MESSAGE');
  });
});

describe('NotificationsService queue failures', () => {
  const data = { userId: 'u1', type: NotificationType.NEW_SERVICE_REQUEST, title: 'New service request' };

  function prismaMock() {
    return {
      notificationOutbox: {
        upsert: jest.fn().mockResolvedValue({}),
        createMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
    } as any;
  }

  it('does not fail the caller when a single notification cannot be queued', async () => {
    const queue: any = { add: jest.fn().mockRejectedValue(new Error('redis down')), addBulk: jest.fn() };
    const service = new NotificationsService(prismaMock(), queue);
    jest.spyOn((service as any).logger, 'warn').mockImplementation(() => undefined);

    await expect(service.notify(data)).resolves.toBeUndefined();
  });

  it('does not fail the caller when bulk notifications cannot be queued', async () => {
    const queue: any = { add: jest.fn(), addBulk: jest.fn().mockRejectedValue(new Error('redis down')) };
    const service = new NotificationsService(prismaMock(), queue);
    jest.spyOn((service as any).logger, 'warn').mockImplementation(() => undefined);

    await expect(service.notifyMany([data])).resolves.toBeUndefined();
  });

  it('does not fail the caller when the outbox write fails', async () => {
    const prisma = prismaMock();
    prisma.notificationOutbox.upsert.mockRejectedValue(new Error('db down'));
    const queue: any = { add: jest.fn(), addBulk: jest.fn() };
    const service = new NotificationsService(prisma, queue);
    jest.spyOn((service as any).logger, 'warn').mockImplementation(() => undefined);

    await expect(service.notify(data)).resolves.toBeUndefined();
    expect(queue.add).not.toHaveBeenCalled();
  });
});
