import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ProviderContextService } from '../providers/provider-context.service';
import { SubscriptionsService } from '../subscriptions/subscriptions.service';
import { STORAGE_SERVICE, StorageService, userUploadPrefix } from '../files/storage.interface';
import { CreatePortfolioDto } from './dto/create-portfolio.dto';
import { UpdatePortfolioDto } from './dto/update-portfolio.dto';
import { AddPortfolioImageDto, UpdatePortfolioImageDto } from './dto/add-portfolio-image.dto';
import { checkDetails, checkLink, fittingDetails, guideFor, onlyCategory, withStyle } from './portfolio-styles';

const PORTFOLIO_INCLUDE = {
  service: { include: { category: true } },
  images: { orderBy: { position: 'asc' as const } },
} as const;

@Injectable()
export class PortfolioService {
  constructor(
    private prisma: PrismaService,
    private providerContext: ProviderContextService,
    private subscriptions: SubscriptionsService,
    @Inject(STORAGE_SERVICE) private storage: StorageService,
  ) {}

  /** Each service with its own way to show work, and one for work without a service. */
  async styles(userId: string) {
    const provider = await this.getProvider(userId);
    const offerings = await this.prisma.serviceOffering.findMany({
      where: { providerId: provider.id },
      select: { service: { select: { id: true, name: true, category: { select: { name: true, slug: true } } } } },
      orderBy: { createdAt: 'asc' },
    });
    return {
      services: offerings.map(({ service }) => ({
        serviceId: service.id,
        name: service.name,
        category: service.category.name,
        ...guideFor(service.category.slug),
      })),
      other: guideFor(null),
    };
  }

  async create(userId: string, dto: CreatePortfolioDto) {
    const provider = await this.getProvider(userId);
    const guide = guideFor(dto.serviceId ? await this.ownCategory(provider.id, dto.serviceId) : null);
    const project = await this.prisma.portfolio.create({
      data: {
        providerId: provider.id,
        title: dto.title,
        description: dto.description,
        serviceId: dto.serviceId || undefined,
        projectDate: dto.projectDate ? new Date(dto.projectDate) : undefined,
        details: dto.details ? checkDetails(guide, dto.details) : undefined,
        link: dto.link?.trim() ? checkLink(guide, dto.link) : undefined,
      },
      include: PORTFOLIO_INCLUDE,
    });
    return withStyle(project, await this.mainCategory(provider.id));
  }

  async findMine(userId: string) {
    const provider = await this.getProvider(userId);
    const projects = await this.prisma.portfolio.findMany({
      where: { providerId: provider.id },
      include: {
        ...PORTFOLIO_INCLUDE,
        // How many people kept each photo from the Ideas page.
        images: { ...PORTFOLIO_INCLUDE.images, include: { _count: { select: { savedBy: true } } } },
      },
      orderBy: { createdAt: 'desc' },
    });
    const category = await this.mainCategory(provider.id);
    return projects.map((project) => withStyle(project, category));
  }

  private async mainCategory(providerId: string) {
    return onlyCategory(
      await this.prisma.serviceOffering.findMany({
        // The same services clients see, so both see the same design.
        where: { providerId, isActive: true },
        select: { service: { select: { category: { select: { slug: true } } } } },
      }),
    );
  }

  /** A missing field stays as it is; null or an empty text clears it. */
  async update(userId: string, portfolioId: string, dto: UpdatePortfolioDto) {
    const provider = await this.getProvider(userId);
    const portfolio = await this.prisma.portfolio.findUnique({ where: { id: portfolioId }, include: PORTFOLIO_INCLUDE });
    if (!portfolio || portfolio.providerId !== provider.id) throw new NotFoundException('Portfolio not found');

    const serviceId = dto.serviceId === undefined ? undefined : dto.serviceId || null;
    const moved = serviceId !== undefined && serviceId !== portfolio.serviceId;
    const guide = guideFor(
      moved ? serviceId && (await this.ownCategory(provider.id, serviceId)) : portfolio.service?.category?.slug,
    );
    const link = dto.link === undefined ? undefined : dto.link?.trim() ? checkLink(guide, dto.link) : null;
    const updated = await this.prisma.portfolio.update({
      where: { id: portfolioId },
      data: {
        title: dto.title ?? undefined,
        description: dto.description,
        serviceId,
        projectDate: dto.projectDate === undefined ? undefined : dto.projectDate ? new Date(dto.projectDate) : null,
        details: dto.details
          ? checkDetails(guide, dto.details)
          : moved
            ? fittingDetails(guide, portfolio.details)
            : undefined,
        link: link === undefined && moved && !guide.link ? null : link,
      },
      include: PORTFOLIO_INCLUDE,
    });
    return withStyle(updated, await this.mainCategory(provider.id));
  }

  async remove(userId: string, portfolioId: string) {
    const provider = await this.getProvider(userId);
    const portfolio = await this.prisma.portfolio.findUnique({ where: { id: portfolioId } });
    if (!portfolio || portfolio.providerId !== provider.id) throw new NotFoundException('Portfolio not found');
    await this.prisma.portfolio.delete({ where: { id: portfolioId } });
    return { success: true };
  }

  async addImage(userId: string, portfolioId: string, dto: AddPortfolioImageDto) {
    const provider = await this.getProvider(userId);
    const portfolio = await this.prisma.portfolio.findUnique({ where: { id: portfolioId } });
    if (!portfolio || portfolio.providerId !== provider.id) throw new NotFoundException('Portfolio not found');

    // A before/after upload must arrive in a BEFORE+AFTER pair sharing one
    // group key — half a pair is just a confusing, unlabeled photo.
    if ((dto.beforeAfterRole && !dto.beforeAfterGroup) || (dto.beforeAfterGroup && !dto.beforeAfterRole)) {
      throw new BadRequestException('beforeAfterRole and beforeAfterGroup must be set together');
    }

    // Only media this user uploaded. Account deletion erases every storage key
    // attached to a portfolio, so accepting someone else's key would let one
    // user delete another's files.
    if (!dto.storageKey.startsWith(`${userUploadPrefix(userId)}/`) || dto.storageKey.includes('..')) {
      throw new BadRequestException('Invalid media reference. Upload the file again.');
    }
    if (!(await this.storage.statObject(dto.storageKey))) {
      throw new BadRequestException('The uploaded file was not found. Upload it again.');
    }

    const mediaType = dto.mediaType ?? 'IMAGE';
    const save = () => this.prisma.$transaction(
      async (tx) => {
        // Sent again because the first answer was lost on the way.
        const saved = await tx.portfolioImage.findFirst({ where: { portfolioId, storageKey: dto.storageKey } });
        if (saved) return saved;
        // A BEFORE upload starts a two-photo pair, so reserve both slots now
        // rather than accepting the first photo and rejecting its AFTER. When
        // the AFTER is already there, this BEFORE replaces an older one.
        const startsPair =
          dto.beforeAfterRole === 'BEFORE' &&
          !(await tx.portfolioImage.count({
            where: { portfolioId, beforeAfterGroup: dto.beforeAfterGroup, beforeAfterRole: 'AFTER' },
          }));
        await this.subscriptions.assertCanAddPortfolioMedia(provider.id, mediaType, startsPair ? 2 : 1, tx);
        const last = await tx.portfolioImage.aggregate({ where: { portfolioId }, _max: { position: true } });
        return tx.portfolioImage.create({
          data: {
            portfolioId,
            url: this.storage.getUrl(dto.storageKey),
            storageKey: dto.storageKey,
            mediaType,
            beforeAfterRole: dto.beforeAfterRole,
            beforeAfterGroup: dto.beforeAfterGroup,
            caption: dto.caption?.trim() || undefined,
            position: (last._max.position ?? -1) + 1,
          },
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
    // The database refuses one of two photos saved at the same moment, even
    // from different providers. The second try then goes through.
    for (let attempt = 1; ; attempt++) {
      try {
        return await save();
      } catch (error) {
        if ((error as { code?: string }).code !== 'P2034' || attempt === 4) throw error;
        await new Promise((resolve) => setTimeout(resolve, attempt * 40 + Math.random() * 60));
      }
    }
  }

  async updateImage(userId: string, imageId: string, dto: UpdatePortfolioImageDto) {
    await this.ownImage(userId, imageId);
    return this.prisma.portfolioImage.update({ where: { id: imageId }, data: { caption: dto.caption.trim() || null } });
  }

  async removeImage(userId: string, imageId: string) {
    await this.ownImage(userId, imageId);
    await this.prisma.portfolioImage.delete({ where: { id: imageId } });
    return { success: true };
  }

  private async ownImage(userId: string, imageId: string) {
    const provider = await this.getProvider(userId);
    const image = await this.prisma.portfolioImage.findUnique({
      where: { id: imageId },
      include: { portfolio: true },
    });
    if (!image || image.portfolio.providerId !== provider.id) throw new NotFoundException('Image not found');
  }

  /** The category of a service this provider offers. */
  private async ownCategory(providerId: string, serviceId: string) {
    const offering = await this.prisma.serviceOffering.findUnique({
      where: { providerId_serviceId: { providerId, serviceId } },
      select: { service: { select: { category: { select: { slug: true } } } } },
    });
    if (!offering) throw new BadRequestException('You can only tag a portfolio project to a service you offer');
    return offering.service.category.slug;
  }

  private async getProvider(userId: string) {
    return this.providerContext.resolveForUser(userId);
  }
}
