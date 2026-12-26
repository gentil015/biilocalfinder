import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { AuditLogService } from '../common/services/audit-log.service';
import { ProviderFraudDetectionService } from '../trust-safety/provider-fraud-detection.service';
import { needsReview, reviewedCategories, REVIEWED_TYPES } from '../providers/provider-review.service';
import { SubscriptionsService } from '../subscriptions/subscriptions.service';
import { slugify } from '../common/utils/slugify';
import { SubmitProviderApplicationDto } from './dto/submit-application.dto';
import { ReviewProviderApplicationDto, RejectProviderApplicationDto } from './dto/review-application.dto';

const APPLICATION_INCLUDE = {
  user: {
    select: {
      id: true,
      email: true,
      phone: true,
      firstName: true,
      lastName: true,
      role: true,
      status: true,
      emailVerified: true,
      phoneVerified: true,
      createdAt: true,
      clientProfile: { select: { id: true } },
      providers: { select: { id: true, businessName: true } },
    },
  },
  reviewedBy: { select: { id: true, firstName: true, lastName: true } },
  provider: { select: { id: true, onboardingStep: true, representativeName: true } },
} as const;

type Application = Prisma.ProviderApplicationGetPayload<{ include: typeof APPLICATION_INCLUDE }>;

@Injectable()
export class ProviderApplicationsService {
  private readonly logger = new Logger(ProviderApplicationsService.name);

  constructor(
    private prisma: PrismaService,
    private notifications: NotificationsService,
    private auditLog: AuditLogService,
    private providerFraudDetection: ProviderFraudDetectionService,
    private subscriptions: SubscriptionsService,
  ) {}

  // ---------- Client side ----------

  /**
   * A client asks to trade on the marketplace.
   *
   * Kinds of provider we check by hand wait here: approval creates the
   * Provider/Workspace, so a rejected application leaves no half-built profile
   * behind. Everyone else is upgraded at once and goes on to setup, exactly
   * like a new account that signs up as a provider.
   */
  async submit(userId: string, dto: SubmitProviderApplicationDto) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, role: true, status: true },
    });
    if (!user) throw new NotFoundException('Account not found');

    // Someone who already trades has nothing to apply for, and letting them
    // through would create a second workspace for the same account.
    if (user.role === 'PROVIDER') {
      throw new ConflictException('This account is already a provider');
    }
    if (user.role === 'ADMIN') {
      throw new ForbiddenException('Admin accounts cannot apply to become a provider');
    }
    if (user.status !== 'ACTIVE') {
      throw new ForbiddenException('Your account is not active');
    }

    if (REVIEWED_TYPES.includes(dto.providerType) && !dto.registrationNumber?.trim()) {
      throw new BadRequestException('Enter your business registration number (TIN)');
    }

    const pending = await this.prisma.providerApplication.findFirst({
      where: { userId, status: 'PENDING' },
      select: { id: true },
    });
    if (pending) {
      throw new ConflictException('You already have an application awaiting review');
    }

    let application;
    try {
      application = await this.prisma.providerApplication.create({
        data: {
          userId,
          providerType: dto.providerType,
          businessName: dto.businessName.trim(),
          description: dto.description?.trim() || null,
          phone: dto.phone?.trim() || null,
          yearsOfExperience: dto.yearsOfExperience,
          registrationNumber: dto.registrationNumber?.trim() || null,
          idNumber: dto.idNumber?.trim() || null,
          websiteUrl: dto.websiteUrl?.trim() || null,
          categories: dto.categories ?? [],
        },
        include: APPLICATION_INCLUDE,
      });
    } catch (err) {
      // The partial unique index (one PENDING per user) is the real guard — a
      // double submit from two tabs races the read above. Without this the
      // loser gets a raw 500 instead of the 409 it means.
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        throw new ConflictException('You already have an application awaiting review');
      }
      throw err;
    }

    await this.auditLog.log(userId, 'PROVIDER_APPLICATION_SUBMITTED', 'ProviderApplication', application.id, {
      providerType: dto.providerType,
    });

    if (needsReview(dto.providerType, dto.categories ?? [])) return application;
    await this.promote(application, null);
    return this.findOne(application.id);
  }

  // The applicant's own history, newest first. Powers the status banner on the
  // apply page so a rejected applicant can see why and reapply.
  async listMine(userId: string) {
    return this.prisma.providerApplication.findMany({
      where: { userId },
      include: APPLICATION_INCLUDE,
      orderBy: { createdAt: 'desc' },
    });
  }

  // ---------- Admin side ----------

  async listForReview(status?: 'PENDING' | 'APPROVED' | 'REJECTED') {
    return this.prisma.providerApplication.findMany({
      where: status ? { status } : {},
      include: APPLICATION_INCLUDE,
      // Oldest first: a queue should be worked in arrival order.
      orderBy: { createdAt: 'asc' },
    });
  }

  async findOne(id: string) {
    const application = await this.prisma.providerApplication.findUnique({
      where: { id },
      include: APPLICATION_INCLUDE,
    });
    if (!application) throw new NotFoundException('Application not found');
    return application;
  }

  /**
   * Approves the application and promotes the applicant's EXISTING account.
   *
   * This is the whole point of the feature: the same user row, login and
   * ClientProfile carry over, so their requests, bookings, reviews and
   * conversations are still theirs. Creating a second user (the old
   * /register route) is what stranded that history.
   */
  async approve(id: string, adminId: string, dto: ReviewProviderApplicationDto) {
    const application = await this.findOne(id);
    if (application.status !== 'PENDING') {
      throw new ConflictException(`This application was already ${application.status.toLowerCase()}`);
    }

    if (application.providerId) return this.approveProfile(application, adminId, dto.note);
    return this.promote(application, adminId, dto.note);
  }

  /** Approves a profile that already exists: one waiting to go public, or a
   * live one that added a kind of work we check first. */
  private async approveProfile(application: Application, adminId: string, note?: string) {
    const providerId = application.providerId!;
    if (application.user.status !== 'ACTIVE') {
      throw new ConflictException('That account is suspended — activate it before approving');
    }

    const provider = await this.prisma.$transaction(async (tx) => {
      await this.claim(tx, application.id, adminId, note);
      // Only a profile that is still waiting goes public. One whose owner went
      // back to change something finishes setup again and keeps this approval.
      const published = await tx.provider.updateMany({
        where: { id: providerId, onboardingStep: 'VERIFICATION' },
        data: { onboardingStep: 'COMPLETED', onboardingCompletedAt: new Date() },
      });
      const row = await tx.provider.findUniqueOrThrow({ where: { id: providerId } });
      if (published.count === 1) {
        await tx.workspace.update({
          where: { id: row.workspaceId },
          data: { onboardingStep: 'COMPLETED', onboardingCompletedAt: row.onboardingCompletedAt },
        });
      }
      return row;
    });
    await this.switchOnApprovedServices(providerId, application.categories);

    await this.auditLog.log(adminId, 'PROVIDER_APPLICATION_APPROVED', 'ProviderApplication', application.id, {
      userId: application.userId,
      providerId,
      providerType: application.providerType,
    });
    await this.notifications.notify({
      userId: application.userId,
      type: 'NEW_MESSAGE',
      title: 'Your provider application was approved',
      body: 'Clients can find you now.',
      data: { providerId },
    });
    await this.screen(application.userId);
    return provider;
  }

  // Services saved while they waited for approval. The plan limit still
  // counts, so what does not fit stays off and the provider can choose.
  private async switchOnApprovedServices(providerId: string, categories: string[]) {
    const approved = reviewedCategories(categories);
    if (!approved.length) return;
    const waiting = await this.prisma.serviceOffering.findMany({
      where: { providerId, isActive: false, service: { category: { slug: { in: approved } } } },
      orderBy: { createdAt: 'asc' },
      select: { id: true },
    });
    for (const offering of waiting) {
      try {
        await this.subscriptions.canPublishService(providerId);
      } catch {
        return;
      }
      await this.prisma.serviceOffering.update({ where: { id: offering.id }, data: { isActive: true } });
    }
  }

  // Claim the row FIRST, and claim it conditionally. The status checks above
  // are only a courtesy for a good error message: two admins clicking at the
  // same moment both read PENDING, so without an atomic claim each would act.
  private async claim(tx: Prisma.TransactionClient, id: string, reviewerId: string | null, note?: string) {
    const claimed = await tx.providerApplication.updateMany({
      where: { id, status: 'PENDING' },
      data: {
        status: 'APPROVED',
        reviewedAt: new Date(),
        reviewedById: reviewerId,
        decisionNote: note?.trim() || null,
      },
    });
    if (claimed.count !== 1) throw new ConflictException('This application was already decided');
  }

  private async screen(userId: string) {
    await this.providerFraudDetection
      .screenUser(userId, 'provider_application_approved')
      .catch((error: Error) => {
        this.logger.warn(`Automated provider screening failed after application approval: ${error.message}`);
      });
  }

  /** Turns the applicant's client account into a provider account. A null
   * reviewer means the rule let them through without a person deciding. */
  private async promote(application: Application, reviewerId: string | null, note?: string) {
    const id = application.id;
    const user = await this.prisma.user.findUnique({
      where: { id: application.userId },
      select: { id: true, role: true, status: true, firstName: true, lastName: true },
    });
    if (!user) throw new NotFoundException('Applicant account not found');
    if (user.status !== 'ACTIVE') {
      throw new ConflictException('That account is suspended — activate it before approving');
    }

    // Re-checked inside the transaction: between the read above and the write,
    // the applicant may have become a provider by some other route.
    if (user.role === 'PROVIDER') {
      throw new ConflictException('That account is already a provider');
    }

    const provider = await this.prisma.$transaction(async (tx) => {
      await this.claim(tx, id, reviewerId, note);

      // Same reasoning for the upgrade itself: conditional, so an account that
      // became a provider through some other route can't collect a second
      // provider row. ClientProfile is deliberately untouched either way — a
      // provider can still hire other providers, so their own request history
      // must not disappear when they start trading.
      const upgraded = await tx.user.updateMany({
        where: { id: user.id, role: { not: 'PROVIDER' } },
        data: { role: 'PROVIDER' },
      });
      if (upgraded.count !== 1) {
        throw new ConflictException('That account is already a provider');
      }

      const workspace = await tx.workspace.create({
        data: {
          name: application.businessName,
          slug: await this.uniqueWorkspaceSlug(tx, application.businessName),
          // The applied type drives both rows, so the workspace switcher and
          // the provider agree from the very first login.
          type: application.providerType,
          ownerId: user.id,
        },
      });

      const created = await tx.provider.create({
        data: {
          userId: user.id,
          workspaceId: workspace.id,
          businessName: application.businessName,
          description: application.description,
          phone: application.phone,
          yearsOfExperience: application.yearsOfExperience ?? 0,
          providerType: application.providerType,
          // The applied details already cover type selection and the basics,
          // so resume at "profile details" and let them add services and
          // finish onboarding — rather than dropping them at step 1 asking
          // questions the application just answered.
          onboardingStep: 'PROFILE_DETAILS',
          registrationNumber: application.registrationNumber,
          representativeName:
            application.providerType === 'INDIVIDUAL'
              ? `${user.firstName} ${user.lastName}`
              : null,
          teamSize: application.providerType === 'TEAM' ? 1 : null,
        },
      });

      await tx.workspaceMembership.create({
        data: {
          workspaceId: workspace.id,
          userId: user.id,
          role: 'OWNER',
          status: 'ACTIVE',
          joinedAt: new Date(),
        },
      });

      // Remember which profile this approval belongs to, so finishing setup
      // does not ask for the same decision again.
      await tx.providerApplication.update({ where: { id }, data: { providerId: created.id } });

      return created;
    });

    await this.auditLog.log(reviewerId, 'PROVIDER_APPLICATION_APPROVED', 'ProviderApplication', id, {
      userId: user.id,
      providerId: provider.id,
      providerType: application.providerType,
    });

    await this.notifications.notify({
      userId: user.id,
      type: 'NEW_MESSAGE',
      title: reviewerId ? 'Your provider application was approved' : 'You can now offer your services',
      body: 'Add your services and the place where you work. Then clients can find you.',
      data: { providerId: provider.id },
    });

    await this.screen(user.id);

    return provider;
  }

  async reject(id: string, adminId: string, dto: RejectProviderApplicationDto) {
    const application = await this.findOne(id);
    if (application.status !== 'PENDING') {
      throw new ConflictException(`This application was already ${application.status.toLowerCase()}`);
    }

    // Atomic claim for the same reason as approve(): a reject racing an approve
    // must not be able to land on top of it and rewrite the decision.
    await this.prisma.$transaction(async (tx) => {
      const claimed = await tx.providerApplication.updateMany({
        where: { id, status: 'PENDING' },
        data: {
          status: 'REJECTED',
          reviewedAt: new Date(),
          reviewedById: adminId,
          decisionNote: dto.reason.trim(),
        },
      });
      if (claimed.count !== 1) {
        throw new ConflictException('This application was already decided');
      }
      // Back to setup, so they can fix what was wrong and send it again.
      if (!application.providerId) return;
      const reopened = await tx.provider.updateMany({
        where: { id: application.providerId, onboardingStep: 'VERIFICATION' },
        data: { onboardingStep: 'SERVICES_SETUP' },
      });
      if (reopened.count === 1) {
        await tx.workspace.updateMany({
          where: { provider: { id: application.providerId } },
          data: { onboardingStep: 'SERVICES_SETUP' },
        });
      }
    });

    const updated = await this.prisma.providerApplication.findUnique({
      where: { id },
      include: APPLICATION_INCLUDE,
    });

    await this.auditLog.log(adminId, 'PROVIDER_APPLICATION_REJECTED', 'ProviderApplication', id, {
      userId: application.userId,
    });

    await this.notifications.notify({
      userId: application.userId,
      type: 'NEW_MESSAGE',
      title: 'Your provider application was not approved',
      body: dto.reason.trim(),
      data: { applicationId: id },
    });

    return updated;
  }

  // Same slug algorithm as AuthService.uniqueWorkspaceSlug, so a brand-new
  // signup and an approved application cannot collide on a name.
  private async uniqueWorkspaceSlug(tx: Prisma.TransactionClient, name: string): Promise<string> {
    const base = slugify(name) || 'workspace';
    let candidate = base;
    let suffix = 1;
    while (await tx.workspace.findUnique({ where: { slug: candidate } })) {
      suffix += 1;
      candidate = `${base}-${suffix}`;
    }
    return candidate;
  }
}
