import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { ProviderFraudDetectionService } from '../trust-safety/provider-fraud-detection.service';
import { LICENCE_RENEWAL_DAYS, LICENSED_CATEGORIES, ProviderReviewService } from '../providers/provider-review.service';
import { VerificationService } from './verification.service';
import { SubmitLicenceDto } from './dto/submit-licence.dto';
import { addDays, addMonths } from './verification.constants';

const MAX_YEARS = 10;

/** A permit counts until the end of its last day in Rwanda (UTC+2). */
export function endOfPermitDay(day: string): Date {
  return new Date(`${day}T21:59:59.000Z`);
}

export function permitExpiry(day: string, now = new Date()): Date {
  const expiresAt = endOfPermitDay(day);
  if (Number.isNaN(expiresAt.getTime())) throw new BadRequestException('Enter the date the permit ends');
  if (expiresAt <= now) throw new BadRequestException('This permit has already ended. Add one that is still valid.');
  if (expiresAt > addMonths(now, MAX_YEARS * 12)) throw new BadRequestException('Check the date the permit ends');
  return expiresAt;
}

/** Permits for types of work the law asks one for. */
@Injectable()
export class LicencesService {
  private readonly logger = new Logger(LicencesService.name);

  constructor(
    private prisma: PrismaService,
    private notifications: NotificationsService,
    private review: ProviderReviewService,
    private verification: VerificationService,
    private fraud: ProviderFraudDetectionService,
  ) {}

  /** One entry for each licensed type of work this profile offers. */
  async mine(userId: string) {
    const provider = await this.verification.providerFor(userId);
    return this.review.licences(provider, await this.review.offeredCategories(provider.id, this.prisma, true));
  }

  async submit(userId: string, dto: SubmitLicenceDto, now = new Date()) {
    const provider = await this.verification.providerFor(userId);
    const expiresAt = permitExpiry(dto.expiresOn, now);
    const offered = await this.review.offeredCategories(provider.id, this.prisma, true);
    if (!offered.includes(dto.category)) {
      throw new BadRequestException('Add a service of this kind first, then send the permit.');
    }
    const [current] = await this.review.licences(provider, [dto.category]);
    if (current.status === 'SUSPENDED') {
      throw new ForbiddenException('This permit is suspended. Please contact support.');
    }
    if (!current.canSend) {
      throw new ConflictException(
        `Your permit is already approved. You can send a new one ${LICENCE_RENEWAL_DAYS} days before it ends.`,
      );
    }
    const documents = await this.verification.documentRows(
      provider.id,
      dto.documents.map((storageKey) => ({ storageKey, documentType: 'PROFESSIONAL_LICENSE' as const })),
    );

    try {
      await this.prisma.$transaction(async (tx) => {
        // Sending again before we decide replaces what was sent.
        await tx.verificationRecord.deleteMany({
          where: { providerId: provider.id, type: 'LICENCE', categorySlug: dto.category, status: 'PENDING' },
        });
        await tx.verificationRecord.create({
          data: {
            providerId: provider.id,
            type: 'LICENCE',
            categorySlug: dto.category,
            legalName: dto.legalName.trim(),
            referenceNumber: dto.referenceNumber.trim(),
            expiresAt,
            documents: { create: documents },
          },
        });
        // During setup the profile is sent when setup is finished.
        if (provider.onboardingStep === 'COMPLETED') {
          await this.review.request(provider, [dto.category], tx);
        } else if (provider.onboardingStep === 'VERIFICATION') {
          await this.review.request(provider, await this.review.offeredCategories(provider.id, tx), tx);
        }
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('You already have a submission under review.');
      }
      throw error;
    }

    await this.fraud.screenUser(userId, 'verification_submitted').catch((error: Error) => {
      this.logger.warn(`Automated provider screening failed after a permit was sent: ${error.message}`);
    });
    return this.mine(userId);
  }

  /**
   * Hides work whose permit ended or never came, and says so in good time.
   * Runs on the daily queue and at every API start, because the queue depends
   * on Redis and permits must not. Safe to run many times, and at once.
   */
  async sweep(now = new Date()) {
    let ended = 0;
    let held = 0;

    const due = await this.prisma.verificationRecord.findMany({
      where: { type: 'LICENCE', status: 'VERIFIED', expiresAt: { lte: now } },
      include: { provider: { select: { id: true, userId: true, licenceGraceUntil: true } } },
    });
    for (const record of due) {
      const changed = await this.prisma.$transaction(async (tx) => {
        const claimed = await tx.verificationRecord.updateMany({
          where: { id: record.id, status: 'VERIFIED' },
          data: { status: 'EXPIRED', reviewedAt: now },
        });
        if (!claimed.count) return false;
        if (!(await this.review.mayOffer(record.provider, record.categorySlug!, tx))) {
          await this.review.hold(record.providerId, record.categorySlug!, tx);
        }
        return true;
      });
      if (!changed) continue;
      ended++;
      await this.notifications.notify({
        userId: record.provider.userId,
        type: 'VERIFICATION_UPDATED',
        title: 'Your electrical permit has ended',
        body: 'Clients cannot see your electrical services now. Send your new permit to show them again.',
        data: { verificationId: record.id, verificationType: 'LICENCE' },
        dedupeKey: `licence-ended:${record.id}`,
      });
    }

    const ending = await this.prisma.verificationRecord.findMany({
      where: {
        type: 'LICENCE',
        status: 'VERIFIED',
        expiresAt: { gt: now, lte: addDays(now, LICENCE_RENEWAL_DAYS) },
        expiryReminderSentAt: null,
      },
      include: { provider: { select: { userId: true } } },
    });
    for (const record of ending) {
      const claimed = await this.prisma.verificationRecord.updateMany({
        where: { id: record.id, expiryReminderSentAt: null },
        data: { expiryReminderSentAt: now },
      });
      if (!claimed.count) continue;
      await this.notifications.notify({
        userId: record.provider.userId,
        type: 'VERIFICATION_EXPIRING',
        title: 'Your electrical permit ends soon',
        body: 'Send your new permit now, so clients keep seeing your electrical services.',
        data: { verificationId: record.id, verificationType: 'LICENCE' },
      });
    }

    // Providers who were live before we asked for permits.
    const inGrace = await this.prisma.provider.findMany({
      where: { licenceGraceUntil: { not: null } },
      select: { id: true, userId: true, licenceGraceUntil: true },
    });
    for (const provider of inGrace) {
      const until = provider.licenceGraceUntil!;
      const licences = await this.review.licences(provider, LICENSED_CATEGORIES);
      const open = licences.filter((l) => l.status !== 'WAITING' && l.status !== 'VALID');
      if (until <= now) {
        if (licences.some((l) => l.status === 'WAITING')) continue;
        const count = await this.prisma.$transaction(async (tx) => {
          let off = 0;
          for (const licence of open) off += (await this.review.hold(provider.id, licence.category, tx)).count;
          await tx.provider.update({ where: { id: provider.id }, data: { licenceGraceUntil: null } });
          return off;
        });
        held += count;
        if (count) {
          await this.notifications.notify({
            userId: provider.userId,
            type: 'VERIFICATION_UPDATED',
            title: 'Your electrical services are hidden',
            body: 'We did not get your electrical permit. Send it to show them again.',
            data: { verificationType: 'LICENCE' },
            dedupeKey: `licence-missing:${provider.id}`,
          });
        }
      } else if (open.length) {
        const lastWeek = until <= addDays(now, 7);
        await this.notifications.notify({
          userId: provider.userId,
          type: 'VERIFICATION_EXPIRING',
          title: 'Send your electrical permit',
          body: lastWeek
            ? 'Less than 7 days left. After that, clients will not see your electrical services.'
            : 'We now ask electricians for their permit. You have 30 days to send it.',
          data: { verificationType: 'LICENCE' },
          dedupeKey: `licence-due:${provider.id}:${lastWeek ? 'week' : 'start'}`,
        });
      }
    }

    if (ended || held) this.logger.log(`Permit sweep: ${ended} ended, ${held} services hidden`);
    return { ended, held };
  }
}
