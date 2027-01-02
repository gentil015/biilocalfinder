import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import * as crypto from 'crypto';
import { Prisma, VerificationDocumentType, VerificationStatus, VerificationType } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { AuditLogService } from '../common/services/audit-log.service';
import { STORAGE_SERVICE, StorageService } from '../files/storage.interface';
import { ProviderReviewService } from '../providers/provider-review.service';
import { ProviderContextService } from '../providers/provider-context.service';
import { ProviderFraudDetectionService } from '../trust-safety/provider-fraud-detection.service';
import { SubmitVerificationDto } from './dto/submit-verification.dto';
import { LICENSED_CATEGORIES } from '../providers/provider-review.service';
import {
  ApproveVerificationDto,
  ReinstateVerificationDto,
  VerificationQueueQueryDto,
  VerificationReasonDto,
} from './dto/admin-verification.dto';
import {
  ACCEPTED_DOCUMENTS,
  DEFAULT_VALIDITY_MONTHS,
  EXPIRY_REMINDER_DAYS,
  PROVIDER_LEVEL_TYPES,
  RENEWAL_WINDOW_DAYS,
  REQUIRED_ANY_OF,
  SIGNED_URL_TTL_SECONDS,
  VERIFICATION_DOC_PREFIX,
  addDays,
  addMonths,
} from './verification.constants';
import { canTransition, computeProviderVerification, isLive } from './verification-status';
import { sniffMime } from './file-sniffer';
import { MAX_UPLOAD_BYTES } from '../files/storage.interface';

type Db = Prisma.TransactionClient | PrismaService;

const TYPE_LABEL: Record<VerificationType, string> = {
  IDENTITY: 'identity',
  BUSINESS: 'business',
  SERVICE: 'service',
  LICENCE: 'permit',
};

// What providers (and admins) see for a record. Document storage keys are
// never returned — files are only reachable via admin signed URLs.
const RECORD_INCLUDE = {
  documents: {
    select: { id: true, documentType: true, mimeType: true, sizeBytes: true, originalName: true, createdAt: true },
  },
  serviceOffering: { select: { id: true, title: true, service: { select: { name: true } } } },
} satisfies Prisma.VerificationRecordInclude;

@Injectable()
export class VerificationService {
  private readonly logger = new Logger(VerificationService.name);

  constructor(
    private prisma: PrismaService,
    private notifications: NotificationsService,
    private auditLog: AuditLogService,
    @Inject(STORAGE_SERVICE) private storage: StorageService,
    private providerContext: ProviderContextService,
    private providerFraudDetection: ProviderFraudDetectionService,
    private review: ProviderReviewService,
  ) {}

  // ---------------------------------------------------------------------
  // Derived badge state
  // ---------------------------------------------------------------------

  // Re-derives Provider.verificationStatus (+ flags/expiry) from the
  // provider's records. Every code path that changes a record funnels
  // through here.
  async recomputeProvider(db: Db, providerId: string, now = new Date()) {
    const provider = await db.provider.findUnique({
      where: { id: providerId },
      select: { id: true },
    });
    if (!provider) return null;

    const records = await db.verificationRecord.findMany({
      where: { providerId, type: { in: PROVIDER_LEVEL_TYPES } },
      select: { type: true, status: true, expiresAt: true, updatedAt: true },
    });

    const state = computeProviderVerification(records, { now });
    await db.provider.update({
      where: { id: providerId },
      data: {
        verificationStatus: state.status,
        identityVerified: state.identityVerified,
        businessVerified: state.businessVerified,
        verificationExpiresAt: state.expiresAt,
      },
    });
    return state;
  }

  async recomputeForUser(userId: string) {
    // Best-effort: this is called from flows where the caller isn't
    // necessarily sure the user still resolves to exactly one provider
    // (or a provider at all) — same "quietly do nothing" behavior as the
    // old `if (provider) ...` had for "no provider found", extended to
    // the new "more than one, ambiguous" case rather than letting either
    // throw out of a best-effort recompute.
    const provider = await this.providerContext.resolveForUser(userId).catch(() => null);
    if (provider) await this.recomputeProvider(this.prisma, provider.id);
  }

  // ---------------------------------------------------------------------
  // Provider side
  // ---------------------------------------------------------------------

  async providerFor(userId: string) {
    // Was `prisma.provider.findUnique({ where: { userId } })`, which is a
    // PrismaClientValidationError at runtime now that Provider.userId isn't
    // @unique (manual-sql/010) — every call here 500'd. ProviderContextService
    // is the documented replacement: it resolves through WorkspaceMembership,
    // which also covers a workspace the user was *invited* into.
    const resolved = await this.providerContext.resolveForUser(userId).catch(() => null);
    if (!resolved) throw new ForbiddenException('Provider profile not found');

    return this.prisma.provider.findUniqueOrThrow({
      where: { id: resolved.id },
      include: { user: { select: { emailVerified: true, phone: true } } },
    });
  }

  // Uploads one document PRIVATELY and returns the key to reference it in
  // a submission. The key is namespaced by provider id, and submit()
  // refuses keys outside that namespace, so one provider can never attach
  // another's file.
  async uploadDocument(userId: string, file: Express.Multer.File | undefined) {
    if (!file) throw new BadRequestException('No file provided');
    if (file.size > MAX_UPLOAD_BYTES) throw new BadRequestException('File is too large (max 8 MB)');
    const mime = sniffMime(file.buffer);
    if (!mime) throw new BadRequestException('Only JPEG, PNG, WEBP images or PDF files are allowed');

    const provider = await this.providerFor(userId);
    const { key } = await this.storage.uploadPrivate(
      file.buffer,
      file.originalname,
      mime,
      `${VERIFICATION_DOC_PREFIX}/${provider.id}`,
    );
    return { storageKey: key, mimeType: mime, sizeBytes: file.size, originalName: file.originalname.slice(0, 200) };
  }

  /** Checks uploaded files belong to this provider and really exist, and
   * returns the rows to store for them. */
  async documentRows(providerId: string, documents: { storageKey: string; documentType: VerificationDocumentType }[]) {
    const ownPrefix = `${VERIFICATION_DOC_PREFIX}/${providerId}/`;
    const seen = new Set<string>();
    for (const { storageKey } of documents) {
      if (!storageKey.startsWith(ownPrefix) || storageKey.includes('..')) {
        throw new BadRequestException('Invalid document reference');
      }
      if (seen.has(storageKey)) throw new BadRequestException('The same document was attached twice');
      seen.add(storageKey);
    }
    // Trust the storage layer, not the client, for file metadata — and make
    // sure every referenced file was really uploaded.
    const [stats, contents] = await Promise.all([
      Promise.all(documents.map((d) => this.storage.statObject(d.storageKey))),
      Promise.all(documents.map((d) => this.storage.readPrivate(d.storageKey))),
    ]);
    if (stats.some((s) => !s) || contents.some((content) => !content)) {
      throw new BadRequestException('One or more documents were not found. Upload them again.');
    }
    return documents.map((d, i) => ({
      documentType: d.documentType,
      storageKey: d.storageKey,
      mimeType: stats[i]!.mimeType,
      sizeBytes: stats[i]!.sizeBytes,
      contentHash: crypto.createHash('sha256').update(contents[i]!).digest('hex'),
    }));
  }

  /** Permits, for the admin who decides on a profile. Hands out short-lived
   * links to private files, so every open is written to the audit trail. */
  async licencesForReview(providerId: string, adminId: string) {
    const records = await this.prisma.verificationRecord.findMany({
      where: { providerId, type: 'LICENCE' },
      include: { documents: true },
      orderBy: { submittedAt: 'desc' },
      take: 5,
    });
    if (!records.length) return [];
    await this.auditLog.log(adminId, 'VERIFICATION_DOCUMENTS_VIEWED', 'Provider', providerId, {
      recordIds: records.map((record) => record.id),
    });
    return Promise.all(
      records.map(async (record) => ({
        id: record.id,
        category: record.categorySlug,
        status: record.status,
        legalName: record.legalName,
        referenceNumber: record.referenceNumber,
        expiresAt: record.expiresAt,
        submittedAt: record.submittedAt,
        documents: await Promise.all(
          record.documents.map(async (d) => ({
            id: d.id,
            mimeType: d.mimeType,
            url: await this.storage.getSignedUrl(d.storageKey, SIGNED_URL_TTL_SECONDS),
          })),
        ),
      })),
    );
  }

  async submit(userId: string, dto: SubmitVerificationDto, now = new Date()) {
    if (dto.type === 'LICENCE') throw new BadRequestException('Send a permit from the permit page');
    const provider = await this.providerFor(userId);

    // What is being verified
    if (dto.type === 'SERVICE') {
      if (!dto.serviceOfferingId) throw new BadRequestException('serviceOfferingId is required for a service verification');
      const offering = await this.prisma.serviceOffering.findUnique({ where: { id: dto.serviceOfferingId } });
      if (!offering || offering.providerId !== provider.id) throw new NotFoundException('Service offering not found');
    } else if (dto.serviceOfferingId) {
      throw new BadRequestException('serviceOfferingId is only valid for a service verification');
    }
    const offeringId = dto.type === 'SERVICE' ? dto.serviceOfferingId! : null;

    // Documents
    const accepted = ACCEPTED_DOCUMENTS[dto.type];
    for (const d of dto.documents) {
      if (!accepted.includes(d.documentType)) {
        throw new BadRequestException(`${d.documentType} is not accepted for a ${TYPE_LABEL[dto.type]} verification`);
      }
    }
    if (!dto.documents.some((d) => REQUIRED_ANY_OF[dto.type].includes(d.documentType))) {
      throw new BadRequestException(
        `Attach at least one of: ${REQUIRED_ANY_OF[dto.type].map((t) => t.replace(/_/g, ' ').toLowerCase()).join(', ')}`,
      );
    }

    const documents = await this.documentRows(provider.id, dto.documents);

    // Rules about what's already on file
    const existing = await this.prisma.verificationRecord.findMany({
      where: { providerId: provider.id, type: dto.type, serviceOfferingId: offeringId },
      select: { status: true, expiresAt: true },
    });
    if (existing.some((r) => r.status === 'SUSPENDED')) {
      throw new ForbiddenException('This verification is suspended. Please contact support.');
    }
    if (existing.some((r) => r.status === 'PENDING')) {
      throw new ConflictException('You already have a submission under review.');
    }
    const live = existing.find((r) => isLive(r, now));
    if (live?.expiresAt && live.expiresAt.getTime() - now.getTime() > RENEWAL_WINDOW_DAYS * 24 * 60 * 60 * 1000) {
      throw new ConflictException('This is already verified. You can renew it within 30 days of expiry.');
    }

    let created;
    try {
      created = await this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
        const record = await tx.verificationRecord.create({
          data: {
            providerId: provider.id,
            type: dto.type,
            serviceOfferingId: offeringId,
            legalName: dto.legalName,
            referenceNumber: dto.referenceNumber,
            submitterNote: dto.note,
            documents: { create: documents },
          },
          include: RECORD_INCLUDE,
        });
        await this.recomputeProvider(tx, provider.id, now);
        return record;
      });
    } catch (err) {
      // Partial unique index: one PENDING record per (provider, type, offering)
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        throw new ConflictException('You already have a submission under review.');
      }
      throw err;
    }

    await this.providerFraudDetection
      .screenUser(userId, 'verification_submitted')
      .catch((error: Error) => {
        this.logger.warn(`Automated provider screening failed after verification submission: ${error.message}`);
      });

    return created;
  }

  // Everything the provider's verification screen needs in one call.
  async myStatus(userId: string, now = new Date()) {
    const provider = await this.providerFor(userId);
    const [records, offerings] = await Promise.all([
      this.prisma.verificationRecord.findMany({
        // Permits have their own page (LicencesService).
        where: { providerId: provider.id, type: { not: 'LICENCE' } },
        include: RECORD_INCLUDE,
        orderBy: { submittedAt: 'desc' },
      }),
      this.prisma.serviceOffering.findMany({
        // Work that needs a permit sends it on the permit page.
        where: { providerId: provider.id, isActive: true, service: { category: { slug: { notIn: LICENSED_CATEGORIES } } } },
        select: { id: true, title: true, service: { select: { name: true } } },
      }),
    ]);

    const renewalCutoff = addDays(now, RENEWAL_WINDOW_DAYS);
    const nextSteps: string[] = [];
    if (!provider.user.emailVerified) nextSteps.push('VERIFY_EMAIL');
    const forType = (t: VerificationType) => records.filter((r) => r.type === t && r.serviceOfferingId === null);
    const identity = forType('IDENTITY');
    if (!identity.some((r) => r.status === 'PENDING' || r.status === 'SUSPENDED' || isLive(r, now))) {
      nextSteps.push('SUBMIT_IDENTITY');
    } else if (identity.some((r) => isLive(r, now) && r.expiresAt && r.expiresAt <= renewalCutoff) && !identity.some((r) => r.status === 'PENDING')) {
      nextSteps.push('RENEW_IDENTITY');
    }

    return {
      status: provider.verificationStatus,
      identityVerified: provider.identityVerified,
      businessVerified: provider.businessVerified,
      expiresAt: provider.verificationExpiresAt,
      emailVerified: provider.user.emailVerified,
      hasPhone: !!provider.user.phone,
      nextSteps,
      records: records.map((r) => this.toProviderView(r, now)),
      offerings: offerings.map((o) => ({ id: o.id, name: o.title || o.service.name })),
    };
  }

  private toProviderView(r: any, now: Date) {
    return {
      id: r.id,
      type: r.type,
      status: r.status as VerificationStatus,
      offering: r.serviceOffering ? { id: r.serviceOffering.id, name: r.serviceOffering.title || r.serviceOffering.service.name } : null,
      legalName: r.legalName,
      referenceNumber: r.referenceNumber,
      decisionNote: r.status === 'REJECTED' || r.status === 'SUSPENDED' ? r.decisionNote : null,
      submittedAt: r.submittedAt,
      verifiedAt: r.verifiedAt,
      expiresAt: r.expiresAt,
      expiringSoon: isLive(r, now) && !!r.expiresAt && r.expiresAt <= addDays(now, EXPIRY_REMINDER_DAYS),
      documents: r.documents,
    };
  }

  // ---------------------------------------------------------------------
  // Admin workflow
  // ---------------------------------------------------------------------

  async queue(query: VerificationQueueQueryDto) {
    const page = Number(query.page) || 1;
    const limit = 20;
    const where: Prisma.VerificationRecordWhereInput = {
      status: query.status ?? 'PENDING',
      ...(query.type ? { type: query.type } : {}),
      // A waiting permit is decided together with its profile, in Provider applications.
      ...((query.status ?? 'PENDING') === 'PENDING' ? { NOT: { type: 'LICENCE' } } : {}),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.verificationRecord.findMany({
        where,
        // oldest first: the queue is worked in submission order
        orderBy: { submittedAt: 'asc' },
        skip: (page - 1) * limit,
        take: limit,
        include: {
          ...RECORD_INCLUDE,
          provider: {
            select: { id: true, businessName: true, user: { select: { firstName: true, lastName: true, emailVerified: true } } },
          },
        },
      }),
      this.prisma.verificationRecord.count({ where }),
    ]);
    return { items, total, page, limit };
  }

  // Opening a record for review hands out short-lived signed links to the
  // private documents, so every open is written to the audit trail.
  async getForReview(id: string, adminId: string) {
    const record = await this.prisma.verificationRecord.findUnique({
      where: { id },
      include: {
        documents: true,
        serviceOffering: { select: { id: true, title: true, service: { select: { name: true } } } },
        provider: {
          select: {
            id: true,
            businessName: true,
            verificationStatus: true,
            user: { select: { firstName: true, lastName: true, email: true, phone: true, emailVerified: true } },
          },
        },
      },
    });
    if (!record) throw new NotFoundException('Verification record not found');

    const [documents, history, openReports] = await Promise.all([
      Promise.all(
        record.documents.map(async (d) => ({
          id: d.id,
          documentType: d.documentType,
          mimeType: d.mimeType,
          sizeBytes: d.sizeBytes,
          url: await this.storage.getSignedUrl(d.storageKey, SIGNED_URL_TTL_SECONDS),
        })),
      ),
      this.prisma.verificationRecord.findMany({
        where: { providerId: record.providerId, id: { not: id } },
        orderBy: { submittedAt: 'desc' },
        take: 10,
        select: { id: true, type: true, status: true, submittedAt: true, expiresAt: true, decisionNote: true },
      }),
      this.prisma.report.count({
        where: { targetType: 'PROVIDER', targetId: record.providerId, resolvedAt: null },
      }),
    ]);

    await this.auditLog.log(adminId, 'VERIFICATION_DOCUMENTS_VIEWED', 'VerificationRecord', id, {
      providerId: record.providerId,
      documentCount: documents.length,
    });

    return { ...record, documents, documentLinksExpireInSeconds: SIGNED_URL_TTL_SECONDS, history, openReports };
  }

  private assertNotLicence(type: VerificationType) {
    if (type === 'LICENCE') throw new BadRequestException('Decide on this permit in Provider applications');
  }

  private async loadForDecision(id: string) {
    const record = await this.prisma.verificationRecord.findUnique({
      where: { id },
      include: { provider: { select: { id: true, userId: true } } },
    });
    if (!record) throw new NotFoundException('Verification record not found');
    return record;
  }

  private assertTransition(from: VerificationStatus, to: VerificationStatus) {
    if (!canTransition(from, to)) {
      throw new BadRequestException(`A ${from.toLowerCase()} verification cannot be changed to ${to.toLowerCase()}`);
    }
  }

  async approve(
    id: string,
    adminId: string,
    dto: ApproveVerificationDto,
    now = new Date(),
  ) {
    const record = await this.loadForDecision(id);
    this.assertNotLicence(record.type);
    this.assertTransition(record.status, 'VERIFIED');
    const expiresAt = addMonths(now, dto.validityMonths ?? DEFAULT_VALIDITY_MONTHS);

    const updated = await this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      // Renewal: retire whatever this replaces so there's one live record per subject.
      await tx.verificationRecord.updateMany({
        where: {
          providerId: record.providerId,
          type: record.type,
          serviceOfferingId: record.serviceOfferingId,
          status: 'VERIFIED',
          id: { not: id },
        },
        data: { status: 'EXPIRED', decisionNote: 'Replaced by a renewed verification', reviewedAt: now },
      });
      const r = await tx.verificationRecord.update({
        where: { id },
        data: {
          status: 'VERIFIED',
          verifiedAt: now,
          expiresAt,
          reviewedAt: now,
          reviewedById: adminId,
          decisionNote: dto.note ?? null,
          expiryReminderSentAt: null,
        },
      });
      await this.recomputeProvider(tx, record.providerId, now);
      return r;
    });

    await this.auditLog.log(adminId, 'VERIFICATION_APPROVED', 'VerificationRecord', id, {
      providerId: record.providerId,
      type: record.type,
      expiresAt: expiresAt.toISOString(),
    });
    await this.notifyProvider(record.provider.userId, record.type, `Your ${TYPE_LABEL[record.type]} verification was approved`, `Valid until ${expiresAt.toISOString().slice(0, 10)}.`, id);
    if (record.type === 'SERVICE' && record.serviceOfferingId) {
      await this.notifications.notify({
        userId: record.provider.userId,
        type: 'SERVICE_LISTING_APPROVED',
        title: 'Your service listing was approved',
        body: `Valid until ${expiresAt.toISOString().slice(0, 10)}.`,
        data: {
          verificationId: id,
          serviceOfferingId: record.serviceOfferingId,
          providerId: record.providerId,
          status: 'VERIFIED',
          decisionNote: dto.note,
          expiresAt: expiresAt.toISOString(),
        },
        dedupeKey: `service-listing:${id}:VERIFIED`,
      });
    }
    return updated;
  }

  async reject(id: string, adminId: string, dto: VerificationReasonDto, now = new Date()) {
    const record = await this.loadForDecision(id);
    this.assertNotLicence(record.type);
    this.assertTransition(record.status, 'REJECTED');

    const updated = await this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const r = await tx.verificationRecord.update({
        where: { id },
        data: { status: 'REJECTED', reviewedAt: now, reviewedById: adminId, decisionNote: dto.reason },
      });
      await this.recomputeProvider(tx, record.providerId, now);
      return r;
    });

    await this.auditLog.log(adminId, 'VERIFICATION_REJECTED', 'VerificationRecord', id, {
      providerId: record.providerId,
      type: record.type,
      reason: dto.reason,
    });
    await this.notifyProvider(record.provider.userId, record.type, `Your ${TYPE_LABEL[record.type]} verification was not approved`, dto.reason, id);
    if (record.type === 'SERVICE' && record.serviceOfferingId) {
      await this.notifications.notify({
        userId: record.provider.userId,
        type: 'SERVICE_LISTING_REJECTED',
        title: 'Your service listing was not approved',
        body: dto.reason,
        data: {
          verificationId: id,
          serviceOfferingId: record.serviceOfferingId,
          providerId: record.providerId,
          status: 'REJECTED',
          decisionNote: dto.reason,
        },
        dedupeKey: `service-listing:${id}:REJECTED`,
      });
    }
    return updated;
  }

  // Pulls a badge that was granted — e.g. a document turned out to be
  // forged. A SUSPENDED identity/business record also hides the provider
  // from search (see PostgresProviderSearchService).
  async suspend(id: string, adminId: string, dto: VerificationReasonDto, now = new Date()) {
    const record = await this.loadForDecision(id);
    this.assertTransition(record.status, 'SUSPENDED');

    const updated = await this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const r = await tx.verificationRecord.update({
        where: { id },
        data: { status: 'SUSPENDED', reviewedAt: now, reviewedById: adminId, decisionNote: dto.reason },
      });
      if (record.type === 'LICENCE') await this.review.hold(record.providerId, record.categorySlug!, tx);
      await this.recomputeProvider(tx, record.providerId, now);
      return r;
    });

    await this.auditLog.log(adminId, 'VERIFICATION_SUSPENDED', 'VerificationRecord', id, {
      providerId: record.providerId,
      type: record.type,
      reason: dto.reason,
    });
    await this.notifyProvider(record.provider.userId, record.type, `Your ${TYPE_LABEL[record.type]} verification was suspended`, dto.reason, id);
    return updated;
  }

  async reinstate(id: string, adminId: string, dto: ReinstateVerificationDto, now = new Date()) {
    const record = await this.loadForDecision(id);
    if (record.status !== 'SUSPENDED') throw new BadRequestException('Only a suspended verification can be reinstated');
    // Suspension doesn't stop the clock: if it ran out meanwhile, it lapses instead.
    const stillValid = !record.expiresAt || record.expiresAt.getTime() > now.getTime();
    const target: VerificationStatus = stillValid ? 'VERIFIED' : 'EXPIRED';
    this.assertTransition(record.status, target);

    const updated = await this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const r = await tx.verificationRecord.update({
        where: { id },
        data: { status: target, reviewedAt: now, reviewedById: adminId, decisionNote: dto.note ?? null },
      });
      await this.recomputeProvider(tx, record.providerId, now);
      return r;
    });

    await this.auditLog.log(adminId, 'VERIFICATION_REINSTATED', 'VerificationRecord', id, {
      providerId: record.providerId,
      type: record.type,
      result: target,
    });
    await this.notifyProvider(
      record.provider.userId,
      record.type,
      stillValid ? `Your ${TYPE_LABEL[record.type]} verification was reinstated` : `Your ${TYPE_LABEL[record.type]} verification has expired`,
      undefined,
      id,
    );
    return updated;
  }

  // ---------------------------------------------------------------------
  // Admin override from the user detail screen
  // ---------------------------------------------------------------------

  // Grants the provider-level badge without a document submission, for cases
  // an admin has already checked offline. A suspended record must still be
  // reinstated first.
  async adminVerifyProvider(adminId: string, providerId: string, note?: string, now = new Date()) {
    const provider = await this.prisma.provider.findUnique({
      where: { id: providerId },
      select: { id: true, userId: true },
    });
    if (!provider) throw new NotFoundException('Provider not found');

    const records = await this.prisma.verificationRecord.findMany({
      where: { providerId, type: { in: PROVIDER_LEVEL_TYPES }, serviceOfferingId: null },
      orderBy: { submittedAt: 'desc' },
    });

    if (records.some((r) => r.status === 'SUSPENDED')) {
      throw new BadRequestException('This provider has a suspended verification. Reinstate that record instead.');
    }

    const liveIdentity = records.find((r) => r.type === 'IDENTITY' && isLive(r, now));
    const pendingIdentity = records.find((r) => r.type === 'IDENTITY' && r.status === 'PENDING');

    // A real submission waiting in the queue should be reviewed through the
    // normal flow so its documents and recorded decision stay consistent.
    if (pendingIdentity) {
      await this.approve(pendingIdentity.id, adminId, { note }, now);
      return this.recomputeProvider(this.prisma, providerId, now);
    }
    if (liveIdentity) {
      return this.recomputeProvider(this.prisma, providerId, now);
    }

    const expiresAt = addMonths(now, DEFAULT_VALIDITY_MONTHS);
    const record = await this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const created = await tx.verificationRecord.create({
        data: {
          providerId,
          type: 'IDENTITY',
          status: 'VERIFIED',
          submitterNote: 'Manually verified by an administrator',
          decisionNote: note ?? null,
          verifiedAt: now,
          expiresAt,
          reviewedAt: now,
          reviewedById: adminId,
        },
      });
      await this.recomputeProvider(tx, providerId, now);
      return created;
    });

    await this.auditLog.log(adminId, 'VERIFICATION_MANUALLY_VERIFIED', 'Provider', providerId, {
      recordId: record.id,
      expiresAt: expiresAt.toISOString(),
      note: note ?? null,
    });
    await this.notifyProvider(
      provider.userId,
      'IDENTITY',
      'Your provider verification was approved',
      `An administrator verified your account. Valid until ${expiresAt.toISOString().slice(0, 10)}.`,
      record.id,
    );

    return this.recomputeProvider(this.prisma, providerId, now);
  }

  // Withdraws the provider-level badge. Suspends every live identity/business
  // record so the derived status can't immediately flip back to VERIFIED.
  async adminUnverifyProvider(adminId: string, providerId: string, reason: string, now = new Date()) {
    const provider = await this.prisma.provider.findUnique({
      where: { id: providerId },
      select: { id: true, userId: true },
    });
    if (!provider) throw new NotFoundException('Provider not found');

    const live = await this.prisma.verificationRecord.findMany({
      where: {
        providerId,
        type: { in: PROVIDER_LEVEL_TYPES },
        status: 'VERIFIED',
        OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
      },
      select: { id: true, type: true },
    });
    if (live.length === 0) {
      throw new BadRequestException('This provider has no active verification badge to remove');
    }

    await this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      await tx.verificationRecord.updateMany({
        where: { id: { in: live.map((r) => r.id) } },
        data: { status: 'SUSPENDED', reviewedAt: now, reviewedById: adminId, decisionNote: reason },
      });
      await this.recomputeProvider(tx, providerId, now);
    });

    await this.auditLog.log(adminId, 'VERIFICATION_MANUALLY_SUSPENDED', 'Provider', providerId, {
      recordIds: live.map((r) => r.id),
      reason,
    });
    await this.notifyProvider(
      provider.userId,
      'IDENTITY',
      'Your provider verification was suspended',
      reason,
      live[0]!.id,
    );

    return this.recomputeProvider(this.prisma, providerId, now);
  }

  // ---------------------------------------------------------------------
  // Expiry (run daily by VerificationSweepProcessor; also callable by an admin)
  // ---------------------------------------------------------------------

  async sweepExpired(now = new Date()) {
    const due = await this.prisma.verificationRecord.findMany({
      where: { type: { not: 'LICENCE' }, status: 'VERIFIED', expiresAt: { lte: now } },
      include: { provider: { select: { userId: true } } },
    });

    let expired = 0;
    for (const record of due) {
      const changed = await this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
        // updateMany + status guard = idempotent if two sweeps overlap
        const res = await tx.verificationRecord.updateMany({
          where: { id: record.id, status: 'VERIFIED' },
          data: { status: 'EXPIRED', decisionNote: 'Verification period ended', reviewedAt: now },
        });
        if (res.count > 0) await this.recomputeProvider(tx, record.providerId, now);
        return res.count > 0;
      });
      if (changed) {
        expired++;
        await this.notifyProvider(
          record.provider.userId,
          record.type,
          `Your ${TYPE_LABEL[record.type]} verification has expired`,
          'Submit your documents again to get your badge back.',
          record.id,
        );
      }
    }

    const soon = await this.prisma.verificationRecord.findMany({
      where: {
        type: { not: 'LICENCE' },
        status: 'VERIFIED',
        expiresAt: { gt: now, lte: addDays(now, EXPIRY_REMINDER_DAYS) },
        expiryReminderSentAt: null,
      },
      include: { provider: { select: { userId: true } } },
    });
    let reminded = 0;
    for (const record of soon) {
      const res = await this.prisma.verificationRecord.updateMany({
        where: { id: record.id, expiryReminderSentAt: null },
        data: { expiryReminderSentAt: now },
      });
      if (res.count === 0) continue;
      reminded++;
      await this.notifications.notify({
        userId: record.provider.userId,
        type: 'VERIFICATION_EXPIRING',
        title: `Your ${TYPE_LABEL[record.type]} verification expires soon`,
        body: `It ends on ${record.expiresAt!.toISOString().slice(0, 10)}. Renew it to keep your badge.`,
        data: { verificationId: record.id },
      });
    }

    this.logger.log(`Verification sweep: ${expired} expired, ${reminded} reminders sent`);
    return { expired, reminded };
  }

  private async notifyProvider(userId: string, type: VerificationType, title: string, body: string | undefined, verificationId: string) {
    await this.notifications.notify({
      userId,
      type: 'VERIFICATION_UPDATED',
      title,
      body,
      data: { verificationId, verificationType: type },
    });
  }
}
