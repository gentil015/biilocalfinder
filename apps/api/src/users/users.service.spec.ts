import * as bcrypt from 'bcrypt';
import { BadRequestException } from '@nestjs/common';
import { UsersService } from './users.service';

describe('UsersService phone changes', () => {
  let service: UsersService;
  let prisma: any;
  let audit: any;
  let notifications: { notify: jest.Mock };

  const currentUser = {
    id: 'user-1',
    email: 'jane@example.com',
    phone: '+250700000000',
    firstName: 'Jane',
    lastName: 'Doe',
    avatarUrl: null,
    role: 'PROVIDER',
    status: 'ACTIVE',
    emailVerified: true,
    phoneVerified: false,
    locale: 'en',
    createdAt: new Date(),
  };

  beforeEach(() => {
    prisma = {
      user: {
        findUnique: jest.fn(),
        findFirst: jest.fn().mockResolvedValue(null),
        update: jest.fn().mockResolvedValue({}),
      },
      $transaction: jest.fn((cb: any) => cb(prisma)),
    };
    audit = { log: jest.fn().mockResolvedValue(undefined) };
    notifications = { notify: jest.fn().mockResolvedValue(undefined) };
    service = new UsersService(prisma, audit, {} as any, notifications as any, { matches: ({ password, hash }: any) => bcrypt.compare(password, hash) } as any);
  });

  it('saves a new phone number without marking it verified or touching verification state', async () => {
    prisma.user.findUnique
      .mockResolvedValueOnce({ phone: '+250700000000' })
      .mockResolvedValueOnce(currentUser);

    await service.updateMe('user-1', { phone: '+250788000000' });

    expect(prisma.user.update).toHaveBeenCalledWith({
      where: { id: 'user-1' },
      data: { phone: '+250788000000', phoneVerified: false },
    });
    expect(audit.log).toHaveBeenCalledWith('user-1', 'USER_PHONE_CHANGED', 'User', 'user-1');
    expect(notifications.notify).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'user-1',
        type: 'ACCOUNT_UPDATED',
        data: { changedFields: ['phone'], phoneChanged: true },
      }),
    );
    expect(notifications.notify.mock.calls[0][0].dedupeKey).toMatch(/^account-updated:user-1:\d+$/);
  });

  it('saves the same number again without auditing a change', async () => {
    prisma.user.findUnique
      .mockResolvedValueOnce({ phone: '+250700000000' })
      .mockResolvedValueOnce(currentUser);

    await service.updateMe('user-1', { phone: '+250700000000' });

    expect(prisma.user.update).toHaveBeenCalledWith({
      where: { id: 'user-1' },
      data: { phone: '+250700000000' },
    });
    expect(audit.log).not.toHaveBeenCalled();
    expect(notifications.notify).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'user-1',
        type: 'ACCOUNT_UPDATED',
        data: { changedFields: ['phone'], phoneChanged: false },
      }),
    );
  });

  it('allows removing the phone number', async () => {
    prisma.user.findUnique
      .mockResolvedValueOnce({ phone: '+250700000000' })
      .mockResolvedValueOnce({ ...currentUser, phone: null });

    await service.updateMe('user-1', { phone: null });

    expect(prisma.user.update).toHaveBeenCalledWith({
      where: { id: 'user-1' },
      data: { phone: null, phoneVerified: false },
    });
    expect(audit.log).toHaveBeenCalledWith('user-1', 'USER_PHONE_CHANGED', 'User', 'user-1');
    expect(notifications.notify).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'user-1',
        type: 'ACCOUNT_UPDATED',
        data: { changedFields: ['phone'], phoneChanged: true },
      }),
    );
  });

  it('rejects a number already owned by another account', async () => {
    prisma.user.findUnique.mockResolvedValueOnce({ phone: null });
    prisma.user.findFirst.mockResolvedValueOnce({ id: 'someone-else' });

    await expect(service.updateMe('user-1', { phone: '+250788000000' })).rejects.toThrow(
      BadRequestException,
    );
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(notifications.notify).not.toHaveBeenCalled();
  });

  it('does not write or notify for a no-op update', async () => {
    prisma.user.findUnique
      .mockResolvedValueOnce({ phone: '+250700000000' })
      .mockResolvedValueOnce(currentUser);

    await service.updateMe('user-1', {});

    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(notifications.notify).not.toHaveBeenCalled();
  });
});

describe('UsersService.erase', () => {
  it('removes everything the Privacy Policy promises', async () => {
    const tables: Record<string, any> = {};
    const prisma: any = new Proxy({}, {
      get: (_, name: string) => {
        if (name === '$transaction') return (run: any) => run(prisma);
        tables[name] ??= {
          findMany: jest.fn().mockResolvedValue([]),
          deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
          updateMany: jest.fn().mockResolvedValue({ count: 0 }),
          update: jest.fn().mockResolvedValue({}),
        };
        return tables[name];
      },
    });
    const service = new UsersService(prisma, {} as any, { delete: jest.fn() } as any, {} as any, {} as any);

    await expect(service.erase('user-1')).resolves.toBe(0);

    const owned = { where: { userId: 'user-1' } };
    for (const name of ['aiConversation', 'aiBookingDraft', 'findSomeoneRequest', 'expoPushSubscription', 'pushSubscription', 'notificationOutbox', 'waitlistEntry']) {
      expect(tables[name].deleteMany).toHaveBeenCalledWith(owned);
    }
    expect(tables.analyticsEvent.updateMany).toHaveBeenCalledWith({ ...owned, data: { userId: null, sessionId: null } });
    expect(tables.user.update.mock.calls[0][0].data).toMatchObject({ phone: null, googleSub: null, status: 'DEACTIVATED' });
  });
});
