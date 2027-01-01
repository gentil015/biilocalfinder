import {
  BadRequestException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { PasswordGuardService } from '../common/services/password-guard.service';
import * as crypto from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { normalizePhone } from '../common/phone';
import { NotificationsService } from '../notifications/notifications.service';
import { AuditLogService } from '../common/services/audit-log.service';
import { STORAGE_SERVICE, StorageService } from '../files/storage.interface';

@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);

  constructor(
    private prisma: PrismaService,
    private audit: AuditLogService,
    @Inject(STORAGE_SERVICE) private storage: StorageService,
    private notifications: NotificationsService,
    private passwords: PasswordGuardService,
  ) {}

  async findById(id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        email: true,
        phone: true,
        firstName: true,
        lastName: true,
        avatarUrl: true,
        role: true,
        status: true,
        emailVerified: true,
        phoneVerified: true,
        locale: true,
        countryCode: true,
        displayCurrency: true,
        createdAt: true,
        // Sign-in method state. The raw hash/sub are never returned; only
        // booleans the account screen needs to render the security card.
        googleSub: true,
        googleEmail: true,
        passwordHash: true,
      },
    });
    if (!user) throw new NotFoundException('User not found');
    const { passwordHash, googleSub, googleEmail, ...publicUser } = user;
    return {
      ...publicUser,
      googleLinked: Boolean(googleSub),
      googleEmail: googleSub ? googleEmail : null,
      hasPassword: Boolean(passwordHash),
    };
  }

  async updateMe(
    id: string,
    data: { phone?: string | null; firstName?: string; lastName?: string; avatarUrl?: string; displayCurrency?: string | null },
  ) {
    const current = await this.prisma.user.findUnique({
      where: { id },
      select: { phone: true, countryCode: true },
    });
    if (!current) throw new NotFoundException('User not found');

    const nextPhone = data.phone !== undefined
      ? ((data.phone?.trim() ? (normalizePhone(data.phone, (current as any).countryCode ?? 'RW') ?? null) : null))
      : undefined;
    const phoneChanged = nextPhone !== undefined && nextPhone !== current.phone;
    const update: any = {};
    if (nextPhone !== undefined) update.phone = nextPhone;
    if (data.firstName !== undefined) update.firstName = data.firstName;
    if (data.lastName !== undefined) update.lastName = data.lastName;
    if (data.avatarUrl !== undefined) update.avatarUrl = data.avatarUrl;

    if (data.displayCurrency !== undefined) {
      const cur = data.displayCurrency?.trim().toUpperCase() || null;
      if (cur && !/^[A-Z]{3}$/.test(cur)) throw new BadRequestException('Invalid currency code');
      (update as any).displayCurrency = cur;
    }
    const changedFields = Object.keys(update);
    if (changedFields.length === 0) return this.findById(id);

    if (nextPhone) {
      const existing = await this.prisma.user.findFirst({
        where: { phone: nextPhone, id: { not: id } },
        select: { id: true },
      });
      if (existing) throw new BadRequestException('Phone number already in use');
    }

    await this.prisma.$transaction(async (tx: any) => {
      await tx.user.update({ where: { id }, data: { ...update, ...(phoneChanged ? { phoneVerified: false } : {}) } });
    });

    if (phoneChanged) {
      await this.audit.log(id, 'USER_PHONE_CHANGED', 'User', id).catch((err) => {
        this.logger.warn(`Could not audit phone change for ${id}: ${(err as Error).message}`);
      });
    }

    await this.notifications.notify({
      userId: id,
      type: 'ACCOUNT_UPDATED',
      title: 'Account updated',
      body: 'Your account details were updated.',
      data: { changedFields, phoneChanged },
      dedupeKey: `account-updated:${id}:${Date.now()}`,
    });

    return this.findById(id);
  }

  /**
   * Persists the display language. Validation of the tag itself is the DTO's
   * job (UpdateLocaleDto whitelists SUPPORTED_LOCALES), so this trusts the
   * input rather than re-checking it — the global ValidationPipe runs with
   * forbidNonWhitelisted, so an unknown tag is a 400 before it gets here.
   *
   * Returns the same shape as findById so the client can swap its session
   * copy without a second round trip.
   */
  async updateLocale(id: string, locale: string) {
    await this.prisma.user.update({ where: { id }, data: { locale } });
    return this.findById(id);
  }

  // A portable, human-readable copy of the account's data. Deliberately
  // excludes secrets (password/reset/refresh/OTP hashes) and other people's
  // private content; includes everything the user themselves contributed.
  async exportMe(id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        email: true,
        phone: true,
        firstName: true,
        lastName: true,
        avatarUrl: true,
        role: true,
        status: true,
        emailVerified: true,
        phoneVerified: true,
        locale: true,
        countryCode: true,
        displayCurrency: true,
        createdAt: true,
        updatedAt: true,
        clientProfile: {
          include: {
            serviceRequests: { include: { quotes: true, booking: true } },
            bookings: true,
            reviews: { include: { images: true } },
            conversations: {
              include: { conversation: { include: { messages: { where: { deletedAt: null } } } } },
            },
          },
        },
        providers: {
          include: {
            location: true,
            services: true,
            serviceAreas: true,
            portfolios: { include: { images: true } },
            availabilities: true,
            availabilityExceptions: true,
            verifications: { include: { documents: true } },
            experiences: true,
            educations: true,
            teamMembers: true,
            subscriptions: true,
          },
        },
        ownedWorkspaces: { include: { memberships: true } },
        workspaceMemberships: true,
        favorites: true,
        savedIdeas: true,
        ideaBoards: { include: { items: true } },
        eventPlans: { include: { items: true } },
        homeReminders: true,
        findSomeoneRequests: { select: { need: true, place: true, name: true, phone: true, createdAt: true } },
        aiConversations: { include: { messages: { select: { role: true, content: true, createdAt: true } } } },
        referralCode: true,
        savedSearches: true,
        notifications: true,
        sentMessages: { include: { attachments: true } },
        reportsFiled: true,
        disputesRaised: { include: { messages: true, evidence: true } },
        disputesAgainst: { include: { messages: true, evidence: true } },
        disputeEvidence: true,
        providerApplications: true,
      },
    });
    if (!user) throw new NotFoundException('User not found');

    const [preference, interests, interactions, recommendations] = await Promise.all([
      this.prisma.userPreference.findUnique({ where: { userId: id } }),
      this.prisma.userInterest.findMany({ where: { userId: id } }),
      this.prisma.userInteraction.findMany({ where: { userId: id }, orderBy: { createdAt: 'desc' }, take: 5000 }),
      this.prisma.recommendationCache.findMany({ where: { userId: id } }),
    ]);

    await this.audit.log(id, 'ACCOUNT_DATA_EXPORTED', 'User', id).catch((err) => {
      this.logger.warn(`Could not audit account export ${id}: ${(err as Error).message}`);
    });

    return {
      exportedAt: new Date().toISOString(),
      formatVersion: 1,
      user,
      personalization: { preference, interests, interactions, recommendations },
    };
  }

  // Erasure implemented as anonymisation + deactivation. A hard delete is not
  // possible without destroying the other party's booking/review/dispute
  // history, and would also invalidate audit records. Personal fields are
  // removed or replaced, files are deleted, and the account can no longer
  // authenticate.
  async deleteMe(id: string, password: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: { id: true, role: true, passwordHash: true, status: true },
    });
    if (!user) throw new NotFoundException('User not found');
    if (!user.passwordHash) {
      throw new BadRequestException('Set a password before deleting this account');
    }
    if (!(await this.passwords.matches({ account: user.id, place: 'logged-in', password, hash: user.passwordHash }))) {
      throw new UnauthorizedException('Incorrect password');
    }

    if (user.role === 'ADMIN') {
      const otherAdmins = await this.prisma.user.count({
        where: { role: 'ADMIN', status: 'ACTIVE', id: { not: id } },
      });
      if (otherAdmins === 0) {
        throw new BadRequestException('The last active admin account cannot be deleted');
      }
    }

    const providers = await this.erase(id);
    await this.audit.log(id, 'ACCOUNT_DELETED', 'User', id, { providers }).catch((err) => {
      this.logger.warn(`Could not audit account deletion ${id}: ${(err as Error).message}`);
    });

    return { success: true };
  }

  /** Removes the person from the platform. The Privacy Policy describes this list: keep both the same. */
  async erase(id: string): Promise<number> {
    const [providers, ownedWorkspaces] = await Promise.all([
      this.prisma.provider.findMany({
        where: { userId: id },
        select: { id: true },
      }),
      this.prisma.workspace.findMany({
        where: { ownerId: id },
        select: { id: true },
      }),
    ]);
    const providerIds = providers.map((provider) => provider.id);

    const [verificationDocs, portfolioImages, reviewImages, evidence, attachments] = await Promise.all([
      providerIds.length
        ? this.prisma.verificationDocument.findMany({
            where: { verification: { providerId: { in: providerIds } } },
            select: { storageKey: true },
          })
        : Promise.resolve([]),
      providerIds.length
        ? this.prisma.portfolioImage.findMany({
            where: { portfolio: { providerId: { in: providerIds } } },
            select: { storageKey: true },
          })
        : Promise.resolve([]),
      this.prisma.reviewImage.findMany({
        where: { review: { client: { userId: id } } },
        select: { storageKey: true },
      }),
      this.prisma.disputeEvidence.findMany({
        where: {
          uploaderId: id,
          dispute: { status: { in: ['RESOLVED', 'REJECTED'] } },
        },
        select: { storageKey: true },
      }),
      this.prisma.messageAttachment.findMany({
        where: { message: { senderId: id } },
        select: { storageKey: true },
      }),
    ]);
    const storageKeys = [
      ...verificationDocs,
      ...portfolioImages,
      ...reviewImages,
      ...evidence,
      ...attachments,
    ].map((item) => item.storageKey);

    const unusablePasswordHash = await bcrypt.hash(crypto.randomBytes(32).toString('hex'), 12);
    const deletedEmail = `deleted+${id}@deleted.invalid`;

    await this.prisma.$transaction(async (tx: any) => {
      // Notes other businesses wrote about this person, and notes they wrote.
      await tx.customerNote.deleteMany({ where: { OR: [{ client: { userId: id } }, { authorId: id }, { providerId: { in: providerIds } }] } });
      if (providerIds.length) {
        await tx.quoteTemplate.deleteMany({ where: { providerId: { in: providerIds } } });
        await tx.pastClient.deleteMany({ where: { providerId: { in: providerIds } } });
        await tx.verificationDocument.deleteMany({
          where: { verification: { providerId: { in: providerIds } } },
        });
        await tx.portfolioImage.deleteMany({ where: { portfolio: { providerId: { in: providerIds } } } });
        await tx.portfolio.deleteMany({ where: { providerId: { in: providerIds } } });
        await tx.providerExperience.deleteMany({ where: { providerId: { in: providerIds } } });
        await tx.providerEducation.deleteMany({ where: { providerId: { in: providerIds } } });
        await tx.providerTeamMember.updateMany({
          where: {
            OR: [{ providerId: { in: providerIds } }, { linkedProviderId: { in: providerIds } }],
          },
          data: { name: null, email: null, phone: null },
        });
        await tx.provider.updateMany({
          where: { id: { in: providerIds } },
          data: {
            businessName: 'Deleted provider',
            description: null,
            bio: null,
            phone: null,
            locationId: null,
            registrationNumber: null,
            representativeName: null,
            logoUrl: null,
            verificationStatus: 'UNVERIFIED',
            identityVerified: false,
            businessVerified: false,
            verificationExpiresAt: null,
            availabilityStatus: 'UNAVAILABLE',
          },
        });
      }

      for (const workspace of ownedWorkspaces) {
        await tx.workspace.update({
          where: { id: workspace.id },
          data: { name: 'Deleted workspace', slug: `deleted-${workspace.id}`, status: 'CLOSED' },
        });
      }
      await tx.workspaceMembership.deleteMany({ where: { userId: id } });
      await tx.clientProfile.updateMany({ where: { userId: id }, data: { bio: null } });

      await tx.favorite.deleteMany({ where: { userId: id } });
      await tx.ideaBoard.deleteMany({ where: { userId: id } });
      await tx.savedIdea.deleteMany({ where: { userId: id } });
      await tx.eventPlan.deleteMany({ where: { userId: id } });
      await tx.homeReminder.deleteMany({ where: { userId: id } });
      await tx.referralCode.deleteMany({ where: { userId: id } });
      await tx.savedSearch.deleteMany({ where: { userId: id } });
      await tx.notificationPreference.deleteMany({ where: { userId: id } });
      await tx.pushSubscription.deleteMany({ where: { userId: id } });
      await tx.expoPushSubscription.deleteMany({ where: { userId: id } });
      await tx.notificationOutbox.deleteMany({ where: { userId: id } });
      await tx.aiBookingDraft.deleteMany({ where: { userId: id } });
      await tx.aiConversation.deleteMany({ where: { userId: id } });
      await tx.findSomeoneRequest.deleteMany({ where: { userId: id } });
      await tx.waitlistEntry.deleteMany({ where: { userId: id } });
      await tx.analyticsEvent.updateMany({ where: { userId: id }, data: { userId: null, sessionId: null } });
      // The other side keeps the job, not the place of the client's home.
      await tx.serviceRequest.updateMany({
        where: { client: { userId: id } },
        data: { locationId: null, locationNote: null, additionalNotes: null },
      });
      await tx.notification.deleteMany({ where: { userId: id } });
      await tx.userInteraction.deleteMany({ where: { userId: id } });
      await tx.userInterest.deleteMany({ where: { userId: id } });
      await tx.userPreference.deleteMany({ where: { userId: id } });
      await tx.recommendationCache.deleteMany({ where: { userId: id } });

      await tx.refreshToken.deleteMany({ where: { userId: id } });
      await tx.assistantCode.deleteMany({ where: { userId: id } });
      await tx.assistantConnection.deleteMany({ where: { userId: id } });
      await tx.passwordResetToken.deleteMany({ where: { userId: id } });
      await tx.contactVerificationCode.deleteMany({ where: { userId: id } });

      await tx.messageAttachment.deleteMany({ where: { message: { senderId: id } } });
      await tx.message.updateMany({
        where: { senderId: id },
        data: { body: null, latitude: null, longitude: null, locationLabel: null },
      });
      await tx.messageReaction.deleteMany({ where: { userId: id } });
      await tx.reviewImage.deleteMany({ where: { review: { client: { userId: id } } } });
      await tx.review.updateMany({ where: { client: { userId: id } }, data: { comment: null } });
      await tx.disputeEvidence.deleteMany({
        where: {
          uploaderId: id,
          dispute: { status: { in: ['RESOLVED', 'REJECTED'] } },
        },
      });
      await tx.dispute.updateMany({
        where: { OR: [{ raisedById: id }, { respondentId: id }] },
        data: { details: null },
      });
      await tx.report.updateMany({ where: { reporterId: id }, data: { details: null } });
      await tx.providerApplication.updateMany({
        where: { userId: id },
        data: {
          idNumber: null,
          registrationNumber: null,
          websiteUrl: null,
          phone: null,
          description: null,
          decisionNote: null,
        },
      });

      await tx.user.update({
        where: { id },
        data: {
          email: deletedEmail,
          phone: null,
          passwordHash: unusablePasswordHash,
          googleSub: null,
          googleEmail: null,
          firstName: 'Deleted',
          lastName: 'Member',
          avatarUrl: null,
          status: 'DEACTIVATED',
          emailVerified: false,
          phoneVerified: false,
          locale: 'en',
        },
      });
    });

    for (const key of storageKeys) {
      try {
        await this.storage.delete(key);
      } catch (err) {
        this.logger.warn(`Could not delete account object ${key}: ${(err as Error).message}`);
      }
    }

    return providerIds.length;
  }
}
