import { ConflictException, Injectable } from '@nestjs/common';
import { Prisma, Provider, ProviderType } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditLogService } from '../common/services/audit-log.service';

// A person approves these before they go public. Everyone else goes live as
// soon as setup is finished. The rule is the same for every way in: sign-up,
// "Become a provider" and adding another business.
export const REVIEWED_TYPES: ProviderType[] = ['BUSINESS', 'AGENCY'];

// Work that needs a permit an admin has checked. Before adding a second one,
// widen the index verification_records_one_pending_per_subject: it allows one
// waiting LICENCE record per provider.
export const LICENSED_CATEGORIES = ['home-services-electrical'];

// A new permit can be sent this many days before the current one ends.
export const LICENCE_RENEWAL_DAYS = 30;
const DAY = 24 * 60 * 60 * 1000;

export function licensedCategories(slugs: string[]): string[] {
  return LICENSED_CATEGORIES.filter((slug) => slugs.includes(slug));
}

export function needsTypeReview(type: ProviderType, approvals: { providerType: ProviderType }[] = []): boolean {
  return REVIEWED_TYPES.includes(type) && !approvals.some((a) => a.providerType === type);
}

export type LicenceStatus = 'MISSING' | 'WAITING' | 'VALID' | 'EXPIRED' | 'REJECTED' | 'SUSPENDED';

export interface LicenceState {
  category: string;
  status: LicenceStatus;
  /** Clients may see this work now. */
  allowed: boolean;
  /** A new permit can be sent now. */
  canSend: boolean;
  /** Why we said no. */
  note: string | null;
  expiresAt: Date | null;
  /** Last day to send a permit, for providers who were live before the rule. */
  dueAt: Date | null;
}

interface LicenceRecord {
  status: string;
  expiresAt: Date | null;
  decisionNote: string | null;
}

/** The one place that decides whether licensed work may be offered. `records`
 * is newest first and holds one category only. Expiry is read from the date,
 * so it is right even when the sweep has not run. */
export function licenceState(
  category: string,
  records: LicenceRecord[],
  graceUntil: Date | null,
  now = new Date(),
): LicenceState {
  const live = records.find((r) => r.status === 'VERIFIED' && r.expiresAt && r.expiresAt > now);
  const suspended = records.find((r) => r.status === 'SUSPENDED');
  const waiting = records.some((r) => r.status === 'PENDING');
  const last = records.find((r) => r.status !== 'PENDING');
  const status: LicenceStatus = suspended
    ? 'SUSPENDED'
    : waiting
      ? 'WAITING'
      : live
        ? 'VALID'
        : last?.status === 'REJECTED'
          ? 'REJECTED'
          : last
            ? 'EXPIRED'
            : 'MISSING';
  // Someone who sent a permit in time is not switched off while we decide.
  const inGrace = !!graceUntil && (graceUntil > now || waiting);
  return {
    category,
    status,
    allowed: !suspended && (!!live || inGrace),
    canSend: !suspended && !(live && live.expiresAt!.getTime() - now.getTime() > LICENCE_RENEWAL_DAYS * DAY),
    // A renewal we said no to matters even while the old permit still runs.
    note: suspended?.decisionNote ?? (last?.status === 'REJECTED' && !waiting ? last.decisionNote : null),
    expiresAt: live?.expiresAt ?? (status === 'EXPIRED' ? (last?.expiresAt ?? null) : null),
    dueAt: live ? null : graceUntil,
  };
}

type Db = Prisma.TransactionClient;
type LicensedProvider = Pick<Provider, 'id' | 'licenceGraceUntil'>;

@Injectable()
export class ProviderReviewService {
  constructor(
    private prisma: PrismaService,
    private auditLog: AuditLogService,
  ) {}

  /** Whether a person must decide before this profile goes public. Call
   * `missingLicences` first: without a permit there is nothing to decide. */
  async isNeeded(provider: LicensedProvider, type: ProviderType, categories: string[], db: Db = this.prisma) {
    if (needsTypeReview(type)) {
      const approvals = await db.providerApplication.findMany({
        where: { providerId: provider.id, status: 'APPROVED' },
        select: { providerType: true },
      });
      if (needsTypeReview(type, approvals)) return true;
    }
    return (await this.licences(provider, categories, db)).some((licence) => !licence.allowed);
  }

  async licences(provider: LicensedProvider, categories: string[], db: Db = this.prisma): Promise<LicenceState[]> {
    const slugs = licensedCategories(categories);
    if (!slugs.length) return [];
    const records = await db.verificationRecord.findMany({
      where: { providerId: provider.id, type: 'LICENCE', categorySlug: { in: slugs } },
      orderBy: { submittedAt: 'desc' },
      select: { categorySlug: true, status: true, expiresAt: true, decisionNote: true },
    });
    return slugs.map((slug) =>
      licenceState(
        slug,
        records.filter((record) => record.categorySlug === slug),
        provider.licenceGraceUntil,
      ),
    );
  }

  /** Licensed work this profile offers with no permit sent or approved. */
  async missingLicences(provider: LicensedProvider, categories: string[], db: Db = this.prisma) {
    return (await this.licences(provider, categories, db)).filter((l) => !l.allowed && l.status !== 'WAITING');
  }

  async mayOffer(provider: LicensedProvider, categorySlug: string, db: Db = this.prisma): Promise<boolean> {
    return (await this.licences(provider, [categorySlug], db)).every((licence) => licence.allowed);
  }

  /** Hides this work until a permit is approved. */
  async hold(providerId: string, categorySlug: string, db: Db = this.prisma) {
    return db.serviceOffering.updateMany({
      where: { providerId, isActive: true, service: { category: { slug: categorySlug } } },
      data: { isActive: false, heldForLicence: true },
    });
  }

  /** Categories of this profile's services: switched on, or all of them. */
  async offeredCategories(providerId: string, db: Db = this.prisma, all = false): Promise<string[]> {
    const offerings = await db.serviceOffering.findMany({
      where: { providerId, ...(all ? {} : { isActive: true }) },
      select: { service: { select: { category: { select: { slug: true } } } } },
    });
    return [...new Set(offerings.map((offering) => offering.service.category.slug))];
  }

  /**
   * Puts this profile in the admin queue, or refreshes the entry already there
   * so the admin decides on what the profile says now. Work with a permit
   * waiting is always included. The database allows one waiting entry per person.
   */
  async request(provider: Provider, offered: string[], db: Db = this.prisma) {
    const waiting = await db.providerApplication.findFirst({ where: { userId: provider.userId, status: 'PENDING' } });
    if (waiting?.providerId && waiting.providerId !== provider.id) {
      throw new ConflictException('Another business of yours is waiting for approval. Try again after we decide on it.');
    }
    const permits = await db.verificationRecord.findMany({
      where: { providerId: provider.id, type: 'LICENCE', status: 'PENDING' },
      select: { categorySlug: true },
    });
    const categories = [...new Set([...offered, ...permits.map((permit) => permit.categorySlug!)])];
    const data = {
      providerId: provider.id,
      providerType: provider.providerType ?? 'INDIVIDUAL',
      businessName: provider.businessName,
      description: provider.description ?? provider.bio,
      phone: provider.phone,
      yearsOfExperience: provider.yearsOfExperience,
      registrationNumber: provider.registrationNumber,
      categories,
    };
    if (waiting) return db.providerApplication.update({ where: { id: waiting.id }, data });
    const created = await db.providerApplication.create({ data: { userId: provider.userId, ...data } });
    await this.auditLog.log(provider.userId, 'PROVIDER_REVIEW_REQUESTED', 'ProviderApplication', created.id, {
      providerId: provider.id,
      categories,
    });
    return created;
  }

  /** The profile changed so that nobody needs to approve it any more. */
  async withdraw(providerId: string, db: Db = this.prisma) {
    await db.providerApplication.deleteMany({ where: { providerId, status: 'PENDING' } });
  }

  /** What an unfinished profile is told about its review. */
  async latest(providerId: string) {
    return this.prisma.providerApplication.findFirst({
      where: { providerId },
      orderBy: { createdAt: 'desc' },
      select: { status: true, decisionNote: true, createdAt: true },
    });
  }
}
