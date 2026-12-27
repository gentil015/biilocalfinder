import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { randomBytes } from 'crypto';
import { emailWebBaseUrl } from '../common/utils/email-web-url';
import { IDEA, IdeasService, isIdea, toIdea } from '../ideas/ideas.service';
import { PrismaService } from '../prisma/prisma.service';

const MOST_BOARDS = 50;
const MOST_PHOTOS = 200;
const COVERS = 3;

/** The photos of a board that clients may still see, newest first. */
const PHOTOS = () =>
  ({
    where: { savedIdea: { image: isIdea() } },
    orderBy: [{ createdAt: 'desc' }, { savedIdeaId: 'asc' }],
    take: MOST_PHOTOS,
    select: { savedIdea: { select: { image: { select: IDEA } } } },
  }) satisfies Prisma.IdeaBoard$itemsArgs;

const linkOf = (token: string | null) => (token ? `${emailWebBaseUrl()}/boards/${token}` : null);

/** Saved photos under a name, and a link for family who only want to look. */
@Injectable()
export class BoardsService {
  constructor(
    private prisma: PrismaService,
    private ideas: IdeasService,
  ) {}

  /** With `imageId`, also says which boards already have that photo. */
  async list(userId: string, imageId?: string) {
    const boards = await this.prisma.ideaBoard.findMany({
      where: { userId },
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      select: {
        id: true,
        name: true,
        shareToken: true,
        items: {
          where: { savedIdea: { image: isIdea() } },
          orderBy: { createdAt: 'desc' },
          select: { savedIdea: { select: { imageId: true, image: { select: { url: true } } } } },
        },
      },
    });
    return boards.map(({ id, name, shareToken, items }) => ({
      id,
      name,
      count: items.length,
      covers: items.slice(0, COVERS).map((item) => item.savedIdea.image.url),
      shared: Boolean(shareToken),
      ...(imageId ? { has: items.some((item) => item.savedIdea.imageId === imageId) } : {}),
    }));
  }

  async create(userId: string, name: string) {
    if ((await this.prisma.ideaBoard.count({ where: { userId } })) >= MOST_BOARDS) {
      throw new BadRequestException(`You can have ${MOST_BOARDS} boards. Delete one first.`);
    }
    return this.prisma.ideaBoard.create({ data: { userId, name }, select: { id: true, name: true } });
  }

  async one(userId: string, id: string) {
    const board = await this.prisma.ideaBoard.findFirst({
      where: { id, userId },
      select: { id: true, name: true, shareToken: true, items: PHOTOS() },
    });
    if (!board) throw new NotFoundException('Board not found');
    return {
      id: board.id,
      name: board.name,
      link: linkOf(board.shareToken),
      items: board.items.map((item) => toIdea(item.savedIdea.image, true)),
    };
  }

  async rename(userId: string, id: string, name: string) {
    await this.own(userId, id);
    return this.prisma.ideaBoard.update({ where: { id }, data: { name }, select: { id: true, name: true } });
  }

  async remove(userId: string, id: string) {
    await this.own(userId, id);
    await this.prisma.ideaBoard.delete({ where: { id } });
    return { success: true };
  }

  /** A photo on a board is always a saved photo too. */
  async add(userId: string, boardId: string, imageId: string) {
    await this.own(userId, boardId);
    await this.ideas.save(userId, imageId);
    const { id: savedIdeaId } = await this.prisma.savedIdea.findUniqueOrThrow({
      where: { userId_imageId: { userId, imageId } },
      select: { id: true },
    });
    await this.prisma.ideaBoardItem.upsert({
      where: { boardId_savedIdeaId: { boardId, savedIdeaId } },
      create: { boardId, savedIdeaId },
      update: {},
    });
    return { has: true };
  }

  /** Leaves the board only; the photo stays saved. */
  async take(userId: string, boardId: string, imageId: string) {
    await this.own(userId, boardId);
    await this.prisma.ideaBoardItem.deleteMany({ where: { boardId, savedIdea: { userId, imageId } } });
    return { has: false };
  }

  /** The same link each time, until sharing is stopped. */
  async share(userId: string, id: string) {
    const { shareToken } = await this.own(userId, id);
    if (shareToken) return { link: linkOf(shareToken) };
    await this.prisma.ideaBoard.updateMany({
      where: { id, shareToken: null },
      data: { shareToken: randomBytes(16).toString('base64url') },
    });
    return { link: linkOf((await this.own(userId, id)).shareToken) };
  }

  /** The old link stops working for good; sharing again makes a new one. */
  async stopSharing(userId: string, id: string) {
    await this.own(userId, id);
    await this.prisma.ideaBoard.update({ where: { id }, data: { shareToken: null } });
    return { link: null };
  }

  /** For anyone with the link: the photos and who did the work, never whose board it is. */
  async shared(token: string) {
    const board = await this.prisma.ideaBoard.findFirst({
      where: { shareToken: token, user: { status: 'ACTIVE' } },
      select: { name: true, items: PHOTOS() },
    });
    if (!board) throw new NotFoundException('This board is not shared any more');
    return { name: board.name, items: board.items.map((item) => toIdea(item.savedIdea.image, false)) };
  }

  private async own(userId: string, id: string) {
    const board = await this.prisma.ideaBoard.findFirst({ where: { id, userId }, select: { shareToken: true } });
    if (!board) throw new NotFoundException('Board not found');
    return board;
  }
}
