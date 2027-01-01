import { BadRequestException, NotFoundException } from '@nestjs/common';
import { FindSomeoneService } from './find-someone.service';

describe('FindSomeoneService', () => {
  const need = { need: 'Fix my roof', place: 'Remera', phone: '0788 123 456' };
  let prisma: any;
  let notifications: any;
  let service: FindSomeoneService;
  beforeEach(() => {
    prisma = {
      findSomeoneRequest: { findFirst: jest.fn().mockResolvedValue(null), create: jest.fn().mockResolvedValue({ id: 'f' }), update: jest.fn(), updateMany: jest.fn().mockResolvedValue({ count: 0 }) },
      user: { findMany: jest.fn().mockResolvedValue([{ id: 'a' }, { id: 'b' }]) },
    };
    notifications = { notifyMany: jest.fn() };
    service = new FindSomeoneService(prisma, notifications);
  });

  it('keeps the number and tells every admin, without the number', async () => {
    await service.ask(need, 'me');
    expect(prisma.findSomeoneRequest.create.mock.calls[0][0].data).toMatchObject({ phone: '+250788123456', userId: 'me' });
    const [sent] = notifications.notifyMany.mock.calls[0];
    expect(sent.map((item: any) => item.userId)).toEqual(['a', 'b']);
    expect(JSON.stringify(sent)).not.toContain('788123456');
  });

  it('counts the same need once', async () => {
    prisma.findSomeoneRequest.findFirst.mockResolvedValue({ id: 'f' });
    expect(await service.ask(need)).toEqual({ ok: true });
    expect(prisma.findSomeoneRequest.create).not.toHaveBeenCalled();
    expect(notifications.notifyMany).not.toHaveBeenCalled();
  });

  it('keeps which Google business they chose, also when it is one more for the same job', async () => {
    await service.ask({ ...need, googlePlaceId: 'ChIJ_first-place' });
    expect(prisma.findSomeoneRequest.create.mock.calls[0][0].data.note).toContain('query_place_id=ChIJ_first-place');
    prisma.findSomeoneRequest.findFirst.mockResolvedValue({ id: 'f', note: 'called once' });
    await service.ask({ ...need, googlePlaceId: 'ChIJ_second-place' });
    expect(prisma.findSomeoneRequest.update.mock.calls[0][0].data.note).toMatch(/^called once\nhttps:.*ChIJ_second-place$/);
    expect(prisma.findSomeoneRequest.create).toHaveBeenCalledTimes(1);
  });

  it('drops what a program sent and refuses a wrong number', async () => {
    expect(await service.ask({ ...need, website: 'spam' })).toEqual({ ok: true });
    await expect(service.ask({ ...need, phone: '12' })).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.findSomeoneRequest.create).not.toHaveBeenCalled();
  });

  it('says when a request is gone', async () => {
    await expect(service.update('x', { status: 'FOUND' })).rejects.toBeInstanceOf(NotFoundException);
  });
});
