import { MAX_PAST_CLIENTS, PastClientsService } from './past-clients.service';

describe('PastClientsService', () => {
  const words = { name: 'Aline Uwase', phone: '0788 123 456', work: 'Painted my house', comment: 'Clean work and on time.' };
  let prisma: any;
  let notifications: any;
  let audit: any;
  let service: PastClientsService;

  beforeEach(() => {
    prisma = {
      pastClient: {
        count: jest.fn().mockResolvedValue(0),
        create: jest.fn().mockResolvedValue({ id: 'p' }),
        findMany: jest.fn().mockResolvedValue([]),
        findUnique: jest.fn().mockResolvedValue({
          id: 'p', name: 'Aline', status: 'INVITED',
          provider: { id: 'prov', userId: 'owner', businessName: 'Paint Co', phone: '0788 999 999', user: { phone: '+250788111111', status: 'ACTIVE' } },
        }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      user: { findMany: jest.fn().mockResolvedValue([{ id: 'admin' }]) },
    };
    notifications = { notifyMany: jest.fn(), notify: jest.fn() };
    audit = { log: jest.fn() };
    service = new PastClientsService(prisma, notifications, audit, { resolveForUser: async () => ({ id: 'prov' }) } as any);
  });

  it('makes a hard-to-guess link and stops at the limit', async () => {
    expect((await service.invite('owner', 'Aline')).link).toMatch(/\/past-client\/[0-9a-f]{32}$/);
    prisma.pastClient.count.mockResolvedValue(MAX_PAST_CLIENTS);
    await expect(service.invite('owner', 'Aline')).rejects.toThrow('at most');
  });

  it('waits for an admin and does not show the phone in the message', async () => {
    await service.write('t', words);
    expect(prisma.pastClient.updateMany.mock.calls[0][0]).toMatchObject({
      where: { status: 'INVITED' },
      data: { status: 'WAITING', phone: '+250788123456' },
    });
    expect(JSON.stringify(notifications.notifyMany.mock.calls)).not.toContain('788123456');
  });

  it('refuses the number of the provider and a used link', async () => {
    await expect(service.write('t', { ...words, phone: '+250 788 999 999' })).rejects.toThrow('of the provider');
    await expect(service.write('t', { ...words, phone: '0788111111' })).rejects.toThrow('of the provider');
    prisma.pastClient.updateMany.mockResolvedValue({ count: 0 });
    await expect(service.write('t', words)).rejects.toThrow('already used');
  });

  it('shows only the short name and never the phone', async () => {
    prisma.pastClient.findMany.mockResolvedValue([{ id: 'p', name: 'Aline Uwase', work: 'w', comment: 'c', wroteAt: new Date() }]);
    expect((await service.shown('prov'))[0].name).toBe('Aline U.');
    expect(prisma.pastClient.findMany.mock.calls[0][0].select.phone).toBeUndefined();
    expect(prisma.pastClient.findMany.mock.calls[0][0].where.status).toBe('SHOWN');
  });

  it('tells the provider on yes, and removes the number on no', async () => {
    prisma.pastClient.findUnique.mockResolvedValue({ name: 'Aline Uwase', status: 'WAITING', provider: { id: 'prov', userId: 'owner' } });
    await service.decide('admin', 'p', { status: 'SHOWN' });
    expect(notifications.notify).toHaveBeenCalledWith(expect.objectContaining({ userId: 'owner', type: 'PAST_CLIENT_SHOWN' }));
    await service.decide('admin', 'p', { status: 'REFUSED' });
    expect(prisma.pastClient.updateMany.mock.calls[1][0].data.phone).toBeNull();
    expect(notifications.notify).toHaveBeenCalledTimes(1);
  });
});
