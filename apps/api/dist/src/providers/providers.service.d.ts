import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { AvailabilityService } from '../availability/availability.service';
import { ProviderContextService } from './provider-context.service';
import { ProviderReviewService } from './provider-review.service';
import { SubscriptionsService } from '../subscriptions/subscriptions.service';
import { UpdateProviderProfileDto } from './dto/update-provider-profile.dto';
import { SetLocationDto } from './dto/set-location.dto';
import { AddServiceAreaDto } from './dto/add-service-area.dto';
import { SelectProviderTypeDto } from './dto/select-provider-type.dto';
import { UpdateOnboardingProfileDto } from './dto/update-onboarding-profile.dto';
import { AddTeamMemberDto } from './dto/add-team-member.dto';
import { InteractionService } from '../personalization/interactions/interaction.service';
import { Prisma } from '@prisma/client';
export declare class ProvidersService {
    private prisma;
    private notifications;
    private availability;
    private interactions;
    private providerContext;
    private review;
    private subscriptions?;
    constructor(prisma: PrismaService, notifications: NotificationsService, availability: AvailabilityService, interactions: InteractionService, providerContext: ProviderContextService, review: ProviderReviewService, subscriptions?: SubscriptionsService);
    getByUserId(userId: string): Promise<{
        user: {
            adminBadge: {
                status: import(".prisma/client").$Enums.AdminBadgeStatus;
                grantedAt: Date;
            };
            firstName: string;
            lastName: string;
            avatarUrl: string;
        };
        location: {
            id: string;
            createdAt: Date;
            label: string | null;
            addressLine: string | null;
            city: string | null;
            country: string | null;
            latitude: number;
            longitude: number;
        };
        services: ({
            service: {
                category: {
                    id: string;
                    createdAt: Date;
                    name: string;
                    isActive: boolean;
                    slug: string;
                    parentId: string | null;
                    icon: string | null;
                };
            } & {
                id: string;
                description: string | null;
                createdAt: Date;
                name: string;
                isActive: boolean;
                categoryId: string;
                slug: string;
            };
            images: {
                id: string;
                createdAt: Date;
                position: number;
                serviceOfferingId: string;
                url: string;
                storageKey: string;
            }[];
            attributeValues: ({
                categoryAttribute: {
                    id: string;
                    description: string | null;
                    createdAt: Date;
                    updatedAt: Date;
                    name: string;
                    isPublic: boolean;
                    isActive: boolean;
                    categoryId: string;
                    slug: string;
                    type: import(".prisma/client").$Enums.AttributeType;
                    isRequired: boolean;
                    isFilterable: boolean;
                    isSearchable: boolean;
                    displayOrder: number;
                    options: Prisma.JsonValue | null;
                };
            } & {
                id: string;
                createdAt: Date;
                updatedAt: Date;
                serviceOfferingId: string;
                categoryAttributeId: string;
                textValue: string | null;
                numberValue: number | null;
                booleanValue: boolean | null;
                jsonValue: Prisma.JsonValue | null;
            })[];
        } & {
            id: string;
            description: string | null;
            createdAt: Date;
            updatedAt: Date;
            providerId: string;
            serviceId: string;
            title: string | null;
            currency: string;
            basePrice: Prisma.Decimal | null;
            priceType: import(".prisma/client").$Enums.OfferingPriceType;
            pricingMode: import(".prisma/client").$Enums.PricingMode;
            duration: string | null;
            isActive: boolean;
            heldForLicence: boolean;
            availabilityNote: string | null;
        })[];
        serviceAreas: {
            id: string;
            createdAt: Date;
            providerId: string;
            label: string;
            latitude: number;
            longitude: number;
            radiusKm: number;
        }[];
        portfolios: ({
            service: {
                category: {
                    id: string;
                    createdAt: Date;
                    name: string;
                    isActive: boolean;
                    slug: string;
                    parentId: string | null;
                    icon: string | null;
                };
            } & {
                id: string;
                description: string | null;
                createdAt: Date;
                name: string;
                isActive: boolean;
                categoryId: string;
                slug: string;
            };
            images: {
                id: string;
                createdAt: Date;
                position: number;
                url: string;
                storageKey: string;
                portfolioId: string;
                mediaType: import(".prisma/client").$Enums.PortfolioMediaType;
                beforeAfterRole: import(".prisma/client").$Enums.BeforeAfterRole | null;
                beforeAfterGroup: string | null;
                caption: string | null;
            }[];
        } & {
            id: string;
            description: string | null;
            createdAt: Date;
            providerId: string;
            serviceId: string | null;
            title: string;
            projectDate: Date | null;
            details: Prisma.JsonValue | null;
            link: string | null;
            followersToldAt: Date | null;
        })[];
        availabilities: {
            id: string;
            providerId: string;
            isActive: boolean;
            dayOfWeek: number;
            startTime: string;
            endTime: string;
        }[];
        reviews: ({
            client: {
                user: {
                    firstName: string;
                    avatarUrl: string;
                };
            } & {
                id: string;
                userId: string;
                bio: string | null;
                createdAt: Date;
                updatedAt: Date;
            };
        } & {
            id: string;
            rating: number;
            createdAt: Date;
            updatedAt: Date;
            providerId: string;
            clientId: string;
            status: import(".prisma/client").$Enums.ReviewStatus;
            bookingId: string;
            qualityRating: number | null;
            communicationRating: number | null;
            professionalismRating: number | null;
            valueRating: number | null;
            comment: string | null;
            verifiedBooking: boolean;
            integrityFlags: string[];
            hiddenReason: string | null;
            hiddenAt: Date | null;
            hiddenById: string | null;
            providerResponse: string | null;
            providerRespondedAt: Date | null;
        })[];
        adminBadge: {
            status: import(".prisma/client").$Enums.AdminBadgeStatus;
            grantedAt: Date;
        };
        experiences: {
            id: string;
            description: string | null;
            createdAt: Date;
            updatedAt: Date;
            location: string | null;
            position: number;
            startDate: Date;
            providerId: string;
            title: string;
            organization: string;
            endDate: Date | null;
            isCurrent: boolean;
        }[];
        educations: {
            id: string;
            description: string | null;
            createdAt: Date;
            updatedAt: Date;
            position: number;
            startDate: Date | null;
            providerId: string;
            endDate: Date | null;
            school: string;
            degree: string | null;
            fieldOfStudy: string | null;
            skills: string[];
        }[];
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
    getPublicProfile(id: string, viewerUserId?: string, coords?: {
        lat: number;
        lng: number;
    }): Promise<{
        distanceKm: number | null;
        servesQueriedLocation: boolean | null;
        location: {
            id: string;
            label: string;
            city: string;
            country: string;
            latitude: number;
            longitude: number;
        };
        serviceAreas: {
            latitude: number;
            longitude: number;
            id: string;
            createdAt: Date;
            providerId: string;
            label: string;
            radiusKm: number;
        }[];
        availability: {
            weekly: {
                day: string;
                dayOfWeek: number;
                hours: string;
            }[];
            manualStatus: import(".prisma/client").$Enums.AvailabilityStatus;
            paused: boolean;
            availableToday: boolean;
            availableTomorrow: boolean;
            nextAvailableDate: string | null;
            nextAvailableLabel: string;
            hoursShared: boolean;
            todayHours: {
                startTime: string;
                endTime: string;
            } | null;
        };
        completedJobCount: number;
        responseRateSummary: {
            percentage: number;
            answeredRequests: number;
            totalRequests: number;
        };
        portfolios: ({
            service: {
                category: {
                    id: string;
                    createdAt: Date;
                    name: string;
                    isActive: boolean;
                    slug: string;
                    parentId: string | null;
                    icon: string | null;
                };
            } & {
                id: string;
                description: string | null;
                createdAt: Date;
                name: string;
                isActive: boolean;
                categoryId: string;
                slug: string;
            };
            images: {
                id: string;
                createdAt: Date;
                position: number;
                url: string;
                storageKey: string;
                portfolioId: string;
                mediaType: import(".prisma/client").$Enums.PortfolioMediaType;
                beforeAfterRole: import(".prisma/client").$Enums.BeforeAfterRole | null;
                beforeAfterGroup: string | null;
                caption: string | null;
            }[];
        } & {
            id: string;
            description: string | null;
            createdAt: Date;
            providerId: string;
            serviceId: string | null;
            title: string;
            projectDate: Date | null;
            details: Prisma.JsonValue | null;
            link: string | null;
            followersToldAt: Date | null;
        } & {
            style: import("../portfolio/portfolio-styles").PortfolioStyle;
            details: import("../portfolio/portfolio-styles").PortfolioDetails;
            link: string;
        })[];
        adminVerified: boolean;
        experiences: {
            id: string;
            description: string | null;
            createdAt: Date;
            updatedAt: Date;
            location: string | null;
            position: number;
            startDate: Date;
            providerId: string;
            title: string;
            organization: string;
            endDate: Date | null;
            isCurrent: boolean;
        }[];
        educations: {
            id: string;
            description: string | null;
            createdAt: Date;
            updatedAt: Date;
            position: number;
            startDate: Date | null;
            providerId: string;
            endDate: Date | null;
            school: string;
            degree: string | null;
            fieldOfStudy: string | null;
            skills: string[];
        }[];
        reviews: ({
            client: {
                user: {
                    firstName: string;
                    avatarUrl: string;
                };
            } & {
                id: string;
                userId: string;
                bio: string | null;
                createdAt: Date;
                updatedAt: Date;
            };
        } & {
            id: string;
            rating: number;
            createdAt: Date;
            updatedAt: Date;
            providerId: string;
            clientId: string;
            status: import(".prisma/client").$Enums.ReviewStatus;
            bookingId: string;
            qualityRating: number | null;
            communicationRating: number | null;
            professionalismRating: number | null;
            valueRating: number | null;
            comment: string | null;
            verifiedBooking: boolean;
            integrityFlags: string[];
            hiddenReason: string | null;
            hiddenAt: Date | null;
            hiddenById: string | null;
            providerResponse: string | null;
            providerRespondedAt: Date | null;
        })[];
        services: ({
            service: {
                category: {
                    id: string;
                    createdAt: Date;
                    name: string;
                    isActive: boolean;
                    slug: string;
                    parentId: string | null;
                    icon: string | null;
                };
            } & {
                id: string;
                description: string | null;
                createdAt: Date;
                name: string;
                isActive: boolean;
                categoryId: string;
                slug: string;
            };
            images: {
                id: string;
                createdAt: Date;
                position: number;
                serviceOfferingId: string;
                url: string;
                storageKey: string;
            }[];
            attributeValues: ({
                categoryAttribute: {
                    id: string;
                    description: string | null;
                    createdAt: Date;
                    updatedAt: Date;
                    name: string;
                    isPublic: boolean;
                    isActive: boolean;
                    categoryId: string;
                    slug: string;
                    type: import(".prisma/client").$Enums.AttributeType;
                    isRequired: boolean;
                    isFilterable: boolean;
                    isSearchable: boolean;
                    displayOrder: number;
                    options: Prisma.JsonValue | null;
                };
            } & {
                id: string;
                createdAt: Date;
                updatedAt: Date;
                serviceOfferingId: string;
                categoryAttributeId: string;
                textValue: string | null;
                numberValue: number | null;
                booleanValue: boolean | null;
                jsonValue: Prisma.JsonValue | null;
            })[];
        } & {
            id: string;
            description: string | null;
            createdAt: Date;
            updatedAt: Date;
            providerId: string;
            serviceId: string;
            title: string | null;
            currency: string;
            basePrice: Prisma.Decimal | null;
            priceType: import(".prisma/client").$Enums.OfferingPriceType;
            pricingMode: import(".prisma/client").$Enums.PricingMode;
            duration: string | null;
            isActive: boolean;
            heldForLicence: boolean;
            availabilityNote: string | null;
        })[];
        user: {
            adminBadge: {
                status: import(".prisma/client").$Enums.AdminBadgeStatus;
                grantedAt: Date;
            };
            firstName: string;
            lastName: string;
            avatarUrl: string;
        };
        availabilities: {
            id: string;
            providerId: string;
            isActive: boolean;
            dayOfWeek: number;
            startTime: string;
            endTime: string;
        }[];
        adminBadge: {
            status: import(".prisma/client").$Enums.AdminBadgeStatus;
            grantedAt: Date;
        };
        id: string;
        workspaceId: string;
        userId: string;
        businessName: string;
        description: string | null;
        bio: string | null;
        countryCode: string;
        locationId: string | null;
        serviceRadiusKm: number;
        yearsOfExperience: number;
        providerType: import(".prisma/client").$Enums.ProviderType | null;
        onboardingStep: import(".prisma/client").$Enums.ProviderOnboardingStep;
        onboardingCompletedAt: Date | null;
        licenceGraceUntil: Date | null;
        logoUrl: string | null;
        teamSize: number | null;
        verificationStatus: import(".prisma/client").$Enums.VerificationStatus;
        identityVerified: boolean;
        businessVerified: boolean;
        verificationExpiresAt: Date | null;
        rating: Prisma.Decimal;
        reviewCount: number;
        verifiedReviewCount: number;
        availabilityStatus: import(".prisma/client").$Enums.AvailabilityStatus;
        subscriptionStatus: import(".prisma/client").$Enums.SubscriptionStatus;
        createdAt: Date;
        updatedAt: Date;
    }>;
    getContactForViewer(id: string, viewerUserId: string): Promise<{
        phone: string;
        email: string;
    }>;
    compare(ids: string[]): Promise<{
        verificationStatus: any;
        businessVerified: any;
        adminVerified: boolean;
        startingPrice: number;
        currency: any;
        availability: import("../availability/availability-summary").AvailabilitySummary;
        completedJobCount: number;
        responseRateSummary: {
            percentage: number;
            answeredRequests: number;
            totalRequests: number;
        };
        id: any;
        businessName: any;
        avatarUrl: any;
        city: any;
        rating: number;
        reviewCount: any;
        verifiedReviewCount: any;
        yearsOfExperience: any;
    }[]>;
    private reputationMetrics;
    updateProfile(userId: string, dto: UpdateProviderProfileDto): Promise<{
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
    setLocation(userId: string, dto: SetLocationDto): Promise<{
        location: {
            id: string;
            createdAt: Date;
            label: string | null;
            addressLine: string | null;
            city: string | null;
            country: string | null;
            latitude: number;
            longitude: number;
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
    addServiceArea(userId: string, dto: AddServiceAreaDto): Promise<{
        id: string;
        createdAt: Date;
        providerId: string;
        label: string;
        latitude: number;
        longitude: number;
        radiusKm: number;
    }>;
    removeServiceArea(userId: string, areaId: string): Promise<{
        success: boolean;
    }>;
    private getOwnProviderRow;
    getOnboardingState(userId: string): Promise<{
        licences: import("./provider-review.service").LicenceState[];
        review: {
            status: "WAITING";
            note: any;
            sentAt: Date;
        } | {
            status: "REJECTED";
            note: string;
            sentAt: Date;
        };
        providerType: import(".prisma/client").$Enums.ProviderType;
        onboardingStep: import(".prisma/client").$Enums.ProviderOnboardingStep;
        onboardingCompletedAt: Date;
        businessName: string;
        description: string;
        bio: string;
        phone: string;
        registrationNumber: string;
        representativeName: string;
        teamSize: number;
        logoUrl: string;
        location: {
            id: string;
            createdAt: Date;
            label: string | null;
            addressLine: string | null;
            city: string | null;
            country: string | null;
            latitude: number;
            longitude: number;
        };
        hasActiveOffering: boolean;
        teamMembers: {
            id: string;
            phone: string | null;
            createdAt: Date;
            updatedAt: Date;
            name: string | null;
            providerId: string;
            status: import(".prisma/client").$Enums.TeamMemberStatus;
            role: string | null;
            email: string | null;
            linkedProviderId: string | null;
            declinedAt: Date | null;
        }[];
        accountPhone: string;
        accountEmail: string;
        accountAvatarUrl: string;
    }>;
    selectProviderType(userId: string, dto: SelectProviderTypeDto): Promise<{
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
    private applyOnboardingChange;
    updateOnboardingProfile(userId: string, dto: UpdateOnboardingProfileDto): Promise<{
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
    completeOnboarding(userId: string): Promise<{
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
    listTeamMembers(userId: string): Promise<{
        id: string;
        phone: string | null;
        createdAt: Date;
        updatedAt: Date;
        name: string | null;
        providerId: string;
        status: import(".prisma/client").$Enums.TeamMemberStatus;
        role: string | null;
        email: string | null;
        linkedProviderId: string | null;
        declinedAt: Date | null;
    }[]>;
    addTeamMember(userId: string, dto: AddTeamMemberDto): Promise<{
        id: string;
        phone: string | null;
        createdAt: Date;
        updatedAt: Date;
        name: string | null;
        providerId: string;
        status: import(".prisma/client").$Enums.TeamMemberStatus;
        role: string | null;
        email: string | null;
        linkedProviderId: string | null;
        declinedAt: Date | null;
    }>;
    removeTeamMember(userId: string, memberId: string): Promise<{
        success: boolean;
    }>;
}
