import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ProviderContextService } from '../providers/provider-context.service';
import { SubscriptionsService } from '../subscriptions/subscriptions.service';
import { STORAGE_SERVICE, StorageService, userUploadPrefix } from '../files/storage.interface';
import { CreatePortfolioDto } from './dto/create-portfolio.dto';
import { UpdatePortfolioDto } from './dto/update-portfolio.dto';
import { AddPortfolioImageDto } from './dto/add-portfolio-image.dto';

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

  async create(userId: string, dto: CreatePortfolioDto) {
    const provider = await this.getProvider(userId);
    if (dto.serviceId) await this.assertOwnService(provider.id, dto.serviceId);
    return this.prisma.portfolio.create({
      data: {
        providerId: provider.id,
        title: dto.title,
        description: dto.description,
        serviceId: dto.serviceId,
        projectDate: dto.projectDate ? new Date(dto.projectDate) : undefined,
      },
      include: PORTFOLIO_INCLUDE,
    });
  }

  async findMine(userId: string) {
    const provider = await this.getProvider(userId);
    return this.prisma.portfolio.findMany({
      where: { providerId: provider.id },
      include: PORTFOLIO_INCLUDE,
      orderBy: { createdAt: 'desc' },
    });
  }

  async update(userId: string, portfolioId: string, dto: UpdatePortfolioDto) {
    const provider = await this.getProvider(userId);
    const portfolio = await this.prisma.portfolio.findUnique({ where: { id: portfolioId } });
    if (!portfolio || portfolio.providerId !== provider.id) throw new NotFoundException('Portfolio not found');
    if (dto.serviceId) await this.assertOwnService(provider.id, dto.serviceId);
    return this.prisma.portfolio.update({
      where: { id: portfolioId },
      data: {
        title: dto.title,
        description: dto.description,
        serviceId: dto.serviceId,
        projectDate: dto.projectDate ? new Date(dto.projectDate) : undefined,
      },
      include: PORTFOLIO_INCLUDE,
    });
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
    // A BEFORE upload starts a two-photo pair, so reserve both slots now
    // rather than accepting the first photo and rejecting its AFTER.
    const slots = dto.beforeAfterGroup && dto.beforeAfterRole === 'BEFORE' ? 2 : 1;

    return this.prisma.$transaction(
      async (tx) => {
        await this.subscriptions.assertCanAddPortfolioMedia(provider.id, mediaType, slots, tx);
        const position = await tx.portfolioImage.count({ where: { portfolioId } });
        return tx.portfolioImage.create({
          data: {
            portfolioId,
            url: this.storage.getUrl(dto.storageKey),
            storageKey: dto.storageKey,
            mediaType,
            beforeAfterRole: dto.beforeAfterRole,
            beforeAfterGroup: dto.beforeAfterGroup,
            position,
          },
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  async removeImage(userId: string, imageId: string) {
    const provider = await this.getProvider(userId);
    const image = await this.prisma.portfolioImage.findUnique({
      where: { id: imageId },
      include: { portfolio: true },
    });
    if (!image || image.portfolio.providerId !== provider.id) throw new NotFoundException('Image not found');
    await this.prisma.portfolioImage.delete({ where: { id: imageId } });
    return { success: true };
  }

  private async assertOwnService(providerId: string, serviceId: string) {
    const offering = await this.prisma.serviceOffering.findUnique({
      where: { providerId_serviceId: { providerId, serviceId } },
    });
    if (!offering) throw new BadRequestException('You can only tag a portfolio project to a service you offer');
  }

  private async getProvider(userId: string) {
    return this.providerContext.resolveForUser(userId);
  }
}
