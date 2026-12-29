import { Prisma, VerificationDocumentType, VerificationStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { AuditLogService } from '../common/services/audit-log.service';
import { StorageService } from '../files/storage.interface';
import { ProviderReviewService } from '../providers/provider-review.service';
import { ProviderContextService } from '../providers/provider-context.service';
import { ProviderFraudDetectionService } from '../trust-safety/provider-fraud-detection.service';
import { SubmitVerificationDto } from './dto/submit-verification.dto';
import { ApproveVerificationDto, ReinstateVerificationDto, VerificationQueueQueryDto, VerificationReasonDto } from './dto/admin-verification.dto';
type Db = Prisma.TransactionClient | PrismaService;
export declare class VerificationService {
    private prisma;
    private notifications;
    private auditLog;
    private storage;
    private providerContext;
    private providerFraudDetection;
    private review;
    private readonly logger;
    constructor(prisma: PrismaService, notifications: NotificationsService, auditLog: AuditLogService, storage: StorageService, providerContext: ProviderContextService, providerFraudDetection: ProviderFraudDetectionService, review: ProviderReviewService);
    recomputeProvider(db: Db, providerId: string, now?: Date): Promise<import("./verification-status").ProviderVerificationState>;
    recomputeForUser(userId: string): Promise<void>;
    providerFor(userId: string): Promise<{
        user: {
            phone: string;
            emailVerified: boolean;
        };
    } & {
        id: string;
        workspaceId: string;
        userId: string;
        businessName: string;
        description: string | null;
        bio: string | null;
        phone: string | null;
        countryCode: string;
        locationId: string | null;
        serviceRadiusKm: number;
        yearsOfExperience: number;
        providerType: import(".prisma/client").$Enums.ProviderType | null;
        onboardingStep: import(".prisma/client").$Enums.ProviderOnboardingStep;
        onboardingCompletedAt: Date | null;
        licenceGraceUntil: Date | null;
        logoUrl: string | null;
        registrationNumber: string | null;
        representativeName: string | null;
        teamSize: number | null;
        verificationStatus: import(".prisma/client").$Enums.VerificationStatus;
        identityVerified: boolean;
        businessVerified: boolean;
        verificationExpiresAt: Date | null;
        rating: Prisma.Decimal;
        reviewCount: number;
        verifiedReviewCount: number;
        responseRate: Prisma.Decimal;
        responseTimeMinutes: number | null;
        availabilityStatus: import(".prisma/client").$Enums.AvailabilityStatus;
        subscriptionStatus: import(".prisma/client").$Enums.SubscriptionStatus;
        createdAt: Date;
        updatedAt: Date;
    }>;
    uploadDocument(userId: string, file: Express.Multer.File | undefined): Promise<{
        storageKey: string;
        mimeType: import("./file-sniffer").SniffedMime;
        sizeBytes: number;
        originalName: string;
    }>;
    documentRows(providerId: string, documents: {
        storageKey: string;
        documentType: VerificationDocumentType;
    }[]): Promise<{
        documentType: import(".prisma/client").$Enums.VerificationDocumentType;
        storageKey: string;
        mimeType: string;
        sizeBytes: number;
        contentHash: string;
    }[]>;
    licencesForReview(providerId: string, adminId: string): Promise<{
        id: string;
        category: string;
        status: import(".prisma/client").$Enums.VerificationStatus;
        legalName: string;
        referenceNumber: string;
        expiresAt: Date;
        submittedAt: Date;
        documents: {
            id: string;
            mimeType: string;
            url: string;
        }[];
    }[]>;
    submit(userId: string, dto: SubmitVerificationDto, now?: Date): Promise<any>;
    myStatus(userId: string, now?: Date): Promise<{
        status: import(".prisma/client").$Enums.VerificationStatus;
        identityVerified: boolean;
        businessVerified: boolean;
        expiresAt: Date;
        emailVerified: boolean;
        hasPhone: boolean;
        nextSteps: string[];
        records: {
            id: any;
            type: any;
            status: VerificationStatus;
            offering: {
                id: any;
                name: any;
            };
            legalName: any;
            referenceNumber: any;
            decisionNote: any;
            submittedAt: any;
            verifiedAt: any;
            expiresAt: any;
            expiringSoon: boolean;
            documents: any;
        }[];
        offerings: {
            id: string;
            name: string;
        }[];
    }>;
    private toProviderView;
    queue(query: VerificationQueueQueryDto): Promise<{
        items: ({
            provider: {
                id: string;
                businessName: string;
                user: {
                    firstName: string;
                    lastName: string;
                    emailVerified: boolean;
                };
            };
            serviceOffering: {
                id: string;
                title: string;
                service: {
                    name: string;
                };
            };
            documents: {
                id: string;
                createdAt: Date;
                documentType: import(".prisma/client").$Enums.VerificationDocumentType;
                mimeType: string;
                sizeBytes: number;
                originalName: string;
            }[];
        } & {
            id: string;
            createdAt: Date;
            updatedAt: Date;
            serviceOfferingId: string | null;
            providerId: string;
            status: import(".prisma/client").$Enums.VerificationStatus;
            expiresAt: Date | null;
            type: import(".prisma/client").$Enums.VerificationType;
            decisionNote: string | null;
            reviewedAt: Date | null;
            reviewedById: string | null;
            categorySlug: string | null;
            legalName: string | null;
            referenceNumber: string | null;
            submitterNote: string | null;
            submittedAt: Date;
            verifiedAt: Date | null;
            expiryReminderSentAt: Date | null;
        })[];
        total: number;
        page: number;
        limit: number;
    }>;
    getForReview(id: string, adminId: string): Promise<{
        documents: {
            id: string;
            documentType: import(".prisma/client").$Enums.VerificationDocumentType;
            mimeType: string;
            sizeBytes: number;
            url: string;
        }[];
        documentLinksExpireInSeconds: number;
        history: {
            id: string;
            status: import(".prisma/client").$Enums.VerificationStatus;
            expiresAt: Date;
            type: import(".prisma/client").$Enums.VerificationType;
            decisionNote: string;
            submittedAt: Date;
        }[];
        openReports: number;
        provider: {
            id: string;
            businessName: string;
            verificationStatus: import(".prisma/client").$Enums.VerificationStatus;
            user: {
                phone: string;
                email: string;
                firstName: string;
                lastName: string;
                emailVerified: boolean;
            };
        };
        serviceOffering: {
            id: string;
            title: string;
            service: {
                name: string;
            };
        };
        id: string;
        createdAt: Date;
        updatedAt: Date;
        serviceOfferingId: string | null;
        providerId: string;
        status: import(".prisma/client").$Enums.VerificationStatus;
        expiresAt: Date | null;
        type: import(".prisma/client").$Enums.VerificationType;
        decisionNote: string | null;
        reviewedAt: Date | null;
        reviewedById: string | null;
        categorySlug: string | null;
        legalName: string | null;
        referenceNumber: string | null;
        submitterNote: string | null;
        submittedAt: Date;
        verifiedAt: Date | null;
        expiryReminderSentAt: Date | null;
    }>;
    private assertNotLicence;
    private loadForDecision;
    private assertTransition;
    approve(id: string, adminId: string, dto: ApproveVerificationDto, now?: Date): Promise<{
        id: string;
        createdAt: Date;
        updatedAt: Date;
        serviceOfferingId: string | null;
        providerId: string;
        status: import(".prisma/client").$Enums.VerificationStatus;
        expiresAt: Date | null;
        type: import(".prisma/client").$Enums.VerificationType;
        decisionNote: string | null;
        reviewedAt: Date | null;
        reviewedById: string | null;
        categorySlug: string | null;
        legalName: string | null;
        referenceNumber: string | null;
        submitterNote: string | null;
        submittedAt: Date;
        verifiedAt: Date | null;
        expiryReminderSentAt: Date | null;
    }>;
    reject(id: string, adminId: string, dto: VerificationReasonDto, now?: Date): Promise<{
        id: string;
        createdAt: Date;
        updatedAt: Date;
        serviceOfferingId: string | null;
        providerId: string;
        status: import(".prisma/client").$Enums.VerificationStatus;
        expiresAt: Date | null;
        type: import(".prisma/client").$Enums.VerificationType;
        decisionNote: string | null;
        reviewedAt: Date | null;
        reviewedById: string | null;
        categorySlug: string | null;
        legalName: string | null;
        referenceNumber: string | null;
        submitterNote: string | null;
        submittedAt: Date;
        verifiedAt: Date | null;
        expiryReminderSentAt: Date | null;
    }>;
    suspend(id: string, adminId: string, dto: VerificationReasonDto, now?: Date): Promise<{
        id: string;
        createdAt: Date;
        updatedAt: Date;
        serviceOfferingId: string | null;
        providerId: string;
        status: import(".prisma/client").$Enums.VerificationStatus;
        expiresAt: Date | null;
        type: import(".prisma/client").$Enums.VerificationType;
        decisionNote: string | null;
        reviewedAt: Date | null;
        reviewedById: string | null;
        categorySlug: string | null;
        legalName: string | null;
        referenceNumber: string | null;
        submitterNote: string | null;
        submittedAt: Date;
        verifiedAt: Date | null;
        expiryReminderSentAt: Date | null;
    }>;
    reinstate(id: string, adminId: string, dto: ReinstateVerificationDto, now?: Date): Promise<{
        id: string;
        createdAt: Date;
        updatedAt: Date;
        serviceOfferingId: string | null;
        providerId: string;
        status: import(".prisma/client").$Enums.VerificationStatus;
        expiresAt: Date | null;
        type: import(".prisma/client").$Enums.VerificationType;
        decisionNote: string | null;
        reviewedAt: Date | null;
        reviewedById: string | null;
        categorySlug: string | null;
        legalName: string | null;
        referenceNumber: string | null;
        submitterNote: string | null;
        submittedAt: Date;
        verifiedAt: Date | null;
        expiryReminderSentAt: Date | null;
    }>;
    adminVerifyProvider(adminId: string, providerId: string, note?: string, now?: Date): Promise<import("./verification-status").ProviderVerificationState>;
    adminUnverifyProvider(adminId: string, providerId: string, reason: string, now?: Date): Promise<import("./verification-status").ProviderVerificationState>;
    sweepExpired(now?: Date): Promise<{
        expired: number;
        reminded: number;
    }>;
    private notifyProvider;
}
export {};
