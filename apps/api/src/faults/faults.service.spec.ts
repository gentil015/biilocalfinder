import { FaultsService, withoutPersonalData } from './faults.service';

describe('FaultsService', () => {
  let prisma: any;
  let notifications: any;
  let service: FaultsService;
  const row = (more = {}) => ({ id: 'f', source: 'WEB', count: 1, toldAt: null, ...more });

  beforeEach(() => {
    prisma = {
      fault: {
        findUnique: jest.fn().mockResolvedValue(null),
        findFirst: jest.fn().mockResolvedValue(null),
        count: jest.fn().mockResolvedValue(0),
        upsert: jest.fn().mockResolvedValue(row()),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      user: { findMany: jest.fn().mockResolvedValue([{ id: 'admin' }]) },
    };
    notifications = { notifyMany: jest.fn() };
    service = new FaultsService(prisma, notifications);
  });

  it('keeps no personal data', () => {
    const clean = withoutPersonalData(
      'Bad a.b@mail.com +250 788 123 456 at https://x.com/reset?code=123456 for 82b47a19-2db0-4898-b02b-d329dfca4d37 0f3c9a7be21d4f5a8c6b0e9d1a2b3c4d',
    );
    expect(clean).toBe('Bad [email] [number] at https://x.com/reset for :id :id');
    for (const place of ['at render (app.js:120:33)', 'at request (/srv/node_modules/@prisma/client/runtime/library.js:121:7340)\n  25 return']) {
      expect(withoutPersonalData(place)).toBe(place);
    }
  });

  it('counts the same fault of two people once', async () => {
    await service.record({ source: 'WEB', message: 'No user a@b.com', page: '/bookings/82b47a19-2db0-4898-b02b-d329dfca4d37?x=1' });
    await service.record({ source: 'WEB', message: 'No user c@d.com' });
    const [first, second] = prisma.fault.upsert.mock.calls.map(([call]: any) => call);
    expect(first.where.id).toBe(second.where.id);
    expect(first.create.page).toBe('/bookings/:id');
  });

  it('tells admins at once for the server, and after three times for the website', async () => {
    await service.record({ source: 'WEB', message: 'x' });
    expect(notifications.notifyMany).not.toHaveBeenCalled();
    prisma.fault.upsert.mockResolvedValue(row({ count: 3 }));
    await service.record({ source: 'WEB', message: 'x' });
    prisma.fault.upsert.mockResolvedValue(row({ source: 'API' }));
    await service.record({ source: 'API', message: 'y' });
    expect(notifications.notifyMany).toHaveBeenCalledTimes(2);
  });

  it('stays quiet when told already, or told of another one within the hour', async () => {
    prisma.fault.upsert.mockResolvedValue(row({ source: 'API', toldAt: new Date() }));
    await service.record({ source: 'API', message: 'x' });
    prisma.fault.upsert.mockResolvedValue(row({ source: 'API' }));
    prisma.fault.findFirst.mockResolvedValue({ id: 'other' });
    await service.record({ source: 'API', message: 'y' });
    expect(notifications.notifyMany).not.toHaveBeenCalled();
  });

  it('starts again when a fixed fault comes back, and stops at the limit', async () => {
    prisma.fault.findUnique.mockResolvedValue({ fixedAt: new Date() });
    await service.record({ source: 'WEB', message: 'x' });
    expect(prisma.fault.upsert.mock.calls[0][0].update).toMatchObject({ count: 1, fixedAt: null, toldAt: null });
    prisma.fault.findUnique.mockResolvedValue(null);
    prisma.fault.count.mockResolvedValue(500);
    await service.record({ source: 'WEB', message: 'new' });
    expect(prisma.fault.upsert).toHaveBeenCalledTimes(1);
  });

  it('never throws into the error handler', async () => {
    prisma.fault.findUnique.mockRejectedValue(new Error('database is away'));
    expect(() => service.recordLater({ source: 'API', message: 'x' })).not.toThrow();
    await new Promise((resolve) => setImmediate(resolve));
  });
});
