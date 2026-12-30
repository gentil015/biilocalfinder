import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, Provider } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { AuditLogService } from '../common/services/audit-log.service';
import { ProviderFraudDetectionService } from '../trust-safety/provider-fraud-detection.service';
import { needsTypeReview, ProviderReviewService, REVIEWED_TYPES } from '../providers/provider-review.service';
import { VerificationService } from '../verification/verification.service';
import { permitExpiry } from '../verification/licences.service';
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
    private review: ProviderReviewService,
    private verification: VerificationService,
  ) {}

  // ---------- Client side ----------

  /**
   * A client asks to trade on the marketplace.
   *
   * Kinds of provider we check by hand wait here: approval creates the
   * Provider/Workspace, so a rejected application leaves no half-built profile
   * behind. Everyone else, electricians too, is upgraded at once and goes on
   * to setup, which asks for a permit where the work needs one, exactly
   * like a new account that signs up as a provider.
   */
  async submit(userId: string, dto: SubmitProviderApplicationDto, adminId: string | null = null) {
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

    await this.auditLog.log(adminId ?? userId, 'PROVIDER_APPLICATION_SUBMITTED', 'ProviderApplication', application.id, {
      providerType: dto.providerType,
    });

    if (needsTypeReview(dto.providerType)) return application;
    await this.promote(application, adminId, adminId ? 'Changed by an admin' : undefined, false);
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

  /** For someone who signed up as a client by mistake: the same steps as if
   * they had asked themselves. They still add their services and prices. */
  async makeProvider(userId: string, adminId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { firstName: true, lastName: true, phone: true } });
    if (!user) throw new NotFoundException('Account not found');
    const businessName = `${user.firstName} ${user.lastName}`.trim();
    return this.submit(userId, { providerType: 'INDIVIDUAL', businessName, phone: user.phone ?? undefined }, adminId);
  }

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

  /** What an admin sees: the application, and the permits of its profile. */
  async findForReview(id: string, adminId: string) {
    const application = await this.findOne(id);
    const licences = application.providerId
      ? await this.verification.licencesForReview(application.providerId, adminId)
      : [];
    return { ...application, licences };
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

    if (application.providerId) return this.approveProfile(application, adminId, dto);
    return this.promote(application, adminId, dto.note);
  }

  /** Approves a profile that already exists: one waiting to go public, or a
   * live one that added a kind of work we check first. */
  private async approveProfile(application: Application, adminId: string, dto: ReviewProviderApplicationDto) {
    const providerId = application.providerId!;
    if (application.user.status !== 'ACTIVE') {
      throw new ConflictException('That account is suspended — activate it before approving');
    }

    const { provider, wentPublic } = await this.prisma.$transaction(async (tx) => {
      await this.claim(tx, application.id, adminId, dto.note);
      await this.approveLicences(tx, application, adminId, dto.licences ?? []);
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
      return { provider: row, wentPublic: published.count === 1 };
    });
    await this.switchOnApprovedServices(provider);

    await this.auditLog.log(adminId, 'PROVIDER_APPLICATION_APPROVED', 'ProviderApplication', application.id, {
      userId: application.userId,
      providerId,
      providerType: application.providerType,
    });
    await this.notifications.notify({
      userId: application.userId,
      type: 'NEW_MESSAGE',
      title: wentPublic ? 'Your provider application was approved' : 'Your electrical permit was approved',
      body: wentPublic ? 'Clients can find you now.' : 'Clients can see your electrical services.',
      data: { providerId },
    });
    await this.screen(application.userId);
    return provider;
  }

  /** Licensed work goes public only with a permit the admin has looked at. The
   * ids say which one that was: the provider may have sent another since. */
  private async approveLicences(
    tx: Prisma.TransactionClient,
    application: Application,
    adminId: string,
    checked: { id: string; expiresOn: string }[],
  ) {
    const providerId = application.providerId!;
    const now = new Date();
    const waiting = await tx.verificationRecord.findMany({
      where: { providerId, type: 'LICENCE', status: 'PENDING' },
      select: { id: true, categorySlug: true },
    });
    if (waiting.length !== checked.length || waiting.some((w) => !checked.some((c) => c.id === w.id))) {
      throw new ConflictException('The permit changed since you opened this page. Open it again and check the new one.');
    }
    for (const permit of waiting) {
      const expiresAt = permitExpiry(checked.find((c) => c.id === permit.id)!.expiresOn, now);
      await tx.verificationRecord.updateMany({
        where: { providerId, type: 'LICENCE', categorySlug: permit.categorySlug, status: 'VERIFIED' },
        data: { status: 'EXPIRED', decisionNote: 'Replaced by a newer permit', reviewedAt: now },
      });
      await tx.verificationRecord.update({
        where: { id: permit.id },
        data: { status: 'VERIFIED', verifiedAt: now, reviewedAt: now, reviewedById: adminId, expiresAt },
      });
    }
    const provider = await tx.provider.findUniqueOrThrow({ where: { id: providerId } });
    const missing = await this.review.missingLicences(provider, application.categories, tx);
    if (missing.length) {
      throw new ConflictException('There is no permit for electrical work yet. Reject this and ask for the permit.');
    }
  }

  // Services held until the permit was approved. The plan limit still counts,
  // so what does not fit stays off and the provider can choose.
  private async switchOnApprovedServices(provider: Pick<Provider, 'id' | 'licenceGraceUntil'>) {
    const held = await this.prisma.serviceOffering.findMany({
      where: { providerId: provider.id, isActive: false, heldForLicence: true },
      orderBy: { createdAt: 'asc' },
      select: { id: true, service: { select: { category: { select: { slug: true } } } } },
    });
    if (!held.length) return;
    const allowed = (await this.review.licences(provider, held.map((o) => o.service.category.slug)))
      .filter((licence) => licence.allowed)
      .map((licence) => licence.category);
    for (const offering of held.filter((o) => allowed.includes(o.service.category.slug))) {
      const fits = await this.subscriptions.canPublishService(provider.id).then(
        () => true,
        () => false,
      );
      await this.prisma.serviceOffering.update({
        where: { id: offering.id },
        data: { isActive: fits, heldForLicence: false },
      });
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
  private async promote(application: Application, reviewerId: string | null, note?: string, asked = true) {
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
      title: reviewerId && asked ? 'Your provider application was approved' : 'You can now offer your services',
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
      await tx.verificationRecord.updateMany({
        where: { providerId: application.providerId, type: 'LICENCE', status: 'PENDING' },
        data: { status: 'REJECTED', reviewedAt: new Date(), reviewedById: adminId, decisionNote: dto.reason.trim() },
      });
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
      title:
        application.provider?.onboardingStep === 'COMPLETED'
          ? 'Your electrical permit was not approved'
          : 'Your provider application was not approved',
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
