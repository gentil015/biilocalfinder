import { NotFoundException } from '@nestjs/common';
import { BoardsService } from './boards.service';

describe('BoardsService', () => {
  let prisma: any;
  const ideas: any = { save: jest.fn() };
  let service: BoardsService;
  beforeEach(() => {
    jest.clearAllMocks();
    prisma = {
      ideaBoard: { findFirst: jest.fn().mockResolvedValue({ shareToken: null }), updateMany: jest.fn(), update: jest.fn(), delete: jest.fn(), count: jest.fn().mockResolvedValue(0), create: jest.fn() },
      ideaBoardItem: { upsert: jest.fn(), deleteMany: jest.fn() },
      savedIdea: { findUniqueOrThrow: jest.fn().mockResolvedValue({ id: 'saved' }) },
    };
    service = new BoardsService(prisma, ideas);
  });

  it('never touches the board of someone else', async () => {
    prisma.ideaBoard.findFirst.mockResolvedValue(null);
    for (const act of [
      () => service.one('me', 'b'),
      () => service.rename('me', 'b', 'x'),
      () => service.remove('me', 'b'),
      () => service.add('me', 'b', 'photo'),
      () => service.take('me', 'b', 'photo'),
      () => service.share('me', 'b'),
      () => service.stopSharing('me', 'b'),
    ]) await expect(act()).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.ideaBoard.findFirst.mock.calls.every(([{ where }]: any) => where.userId === 'me' && where.id === 'b')).toBe(true);
    for (const write of [prisma.ideaBoard.update, prisma.ideaBoard.updateMany, prisma.ideaBoard.delete, prisma.ideaBoardItem.upsert, ideas.save]) {
      expect(write).not.toHaveBeenCalled();
    }
  });

  it('saves a photo that is put on a board', async () => {
    await expect(service.add('me', 'b', 'photo')).resolves.toEqual({ has: true });
    expect(ideas.save).toHaveBeenCalledWith('me', 'photo');
    expect(prisma.ideaBoardItem.upsert.mock.calls[0][0].create).toEqual({ boardId: 'b', savedIdeaId: 'saved' });
  });

  it('keeps one link until sharing stops', async () => {
    prisma.ideaBoard.findFirst.mockResolvedValue({ shareToken: 'abc' });
    expect((await service.share('me', 'b')).link).toMatch(/\/boards\/abc$/);
    expect(prisma.ideaBoard.updateMany).not.toHaveBeenCalled();
    await service.stopSharing('me', 'b');
    expect(prisma.ideaBoard.update).toHaveBeenCalledWith({ where: { id: 'b' }, data: { shareToken: null } });
  });

  it('shows visitors the photos, and not whose board it is', async () => {
    prisma.ideaBoard.findFirst.mockResolvedValue({ name: 'My wedding', items: [] });
    expect(await service.shared('abc')).toEqual({ name: 'My wedding', items: [] });
    expect(prisma.ideaBoard.findFirst.mock.calls[0][0].where).toEqual({ shareToken: 'abc', user: { status: 'ACTIVE' } });
    prisma.ideaBoard.findFirst.mockResolvedValue(null);
    await expect(service.shared('old')).rejects.toBeInstanceOf(NotFoundException);
  });
});
