import { UsersService } from './users.service';
import { UpdateLocaleDto } from './dto/update-locale.dto';
import { UpdateMeDto } from './dto/update-me.dto';
import { DeleteAccountDto } from './dto/delete-account.dto';
export declare class UsersController {
    private usersService;
    constructor(usersService: UsersService);
    me(user: {
        id: string;
    }): Promise<{
        googleLinked: boolean;
        googleEmail: string;
        hasPassword: boolean;
        id: string;
        phone: string;
        countryCode: string;
        createdAt: Date;
        status: import(".prisma/client").$Enums.UserStatus;
        role: import(".prisma/client").$Enums.UserRole;
        email: string;
        firstName: string;
        lastName: string;
        avatarUrl: string;
        emailVerified: boolean;
        phoneVerified: boolean;
        locale: string;
        displayCurrency: string;
    }>;
    updateMe(user: {
        id: string;
    }, dto: UpdateMeDto): Promise<{
        googleLinked: boolean;
        googleEmail: string;
        hasPassword: boolean;
        id: string;
        phone: string;
        countryCode: string;
        createdAt: Date;
        status: import(".prisma/client").$Enums.UserStatus;
        role: import(".prisma/client").$Enums.UserRole;
        email: string;
        firstName: string;
        lastName: string;
        avatarUrl: string;
        emailVerified: boolean;
        phoneVerified: boolean;
        locale: string;
        displayCurrency: string;
    }>;
    updateLocale(user: {
        id: string;
    }, dto: UpdateLocaleDto): Promise<{
        googleLinked: boolean;
        googleEmail: string;
        hasPassword: boolean;
        id: string;
        phone: string;
        countryCode: string;
        createdAt: Date;
        status: import(".prisma/client").$Enums.UserStatus;
        role: import(".prisma/client").$Enums.UserRole;
        email: string;
        firstName: string;
        lastName: string;
        avatarUrl: string;
        emailVerified: boolean;
        phoneVerified: boolean;
        locale: string;
        displayCurrency: string;
    }>;
    exportMe(user: {
        id: string;
    }): Promise<{
        exportedAt: string;
        formatVersion: number;
        user: {
            id: string;
            phone: string;
            countryCode: string;
            createdAt: Date;
            updatedAt: Date;
            homeReminders: {
                id: string;
                userId: string;
                createdAt: Date;
                providerId: string | null;
                serviceId: string | null;
                title: string;
                everyMonths: number;
                nextAt: Date;
            }[];
            status: import(".prisma/client").$Enums.UserStatus;
            role: import(".prisma/client").$Enums.UserRole;
            email: string;
            firstName: string;
            lastName: string;
            avatarUrl: string;
            emailVerified: boolean;
            phoneVerified: boolean;
            locale: string;
            displayCurrency: string;
            clientProfile: {
                serviceRequests: ({
                    quotes: {
                        id: string;
                        description: string | null;
                        createdAt: Date;
                        updatedAt: Date;
                        providerId: string;
                        status: import(".prisma/client").$Enums.QuoteStatus;
                        currency: string;
                        requestId: string;
                        price: import("@prisma/client/runtime/library").Decimal;
                        estimatedDuration: string | null;
                        proposedDate: Date | null;
                        materials: string | null;
                        includedItems: string[];
                        excludedItems: string[];
                        expiresAt: Date | null;
                    }[];
                    booking: {
                        id: string;
                        createdAt: Date;
                        updatedAt: Date;
                        providerId: string;
                        serviceRequestId: string;
                        quoteId: string;
                        agreementId: string | null;
                        clientId: string;
                        status: import(".prisma/client").$Enums.BookingStatus;
                        agreedPrice: import("@prisma/client/runtime/library").Decimal;
                        currency: string;
                        paymentArrangementNote: string;
                        scheduledAt: Date | null;
                        reminderSentAt: Date | null;
                        reminder24hSentAt: Date | null;
                        reminder2hSentAt: Date | null;
                        reminder30mSentAt: Date | null;
                        pendingResponseReminderSentAt: Date | null;
                        reviewRequestSentAt: Date | null;
                        reviewFollowUpSentAt: Date | null;
                        completedAt: Date | null;
                        cancelledAt: Date | null;
                        assignedMembershipId: string | null;
                        assignedAt: Date | null;
                        assignedById: string | null;
                        expectedMinutes: number | null;
                        branchId: string | null;
                        clientPaidAt: Date | null;
                    };
                } & {
                    id: string;
                    description: string;
                    locationId: string | null;
                    createdAt: Date;
                    updatedAt: Date;
                    serviceOfferingId: string | null;
                    providerId: string | null;
                    serviceId: string;
                    title: string;
                    clientId: string;
                    status: import(".prisma/client").$Enums.ServiceRequestStatus;
                    assignedMembershipId: string | null;
                    assignedAt: Date | null;
                    assignedById: string | null;
                    isPublic: boolean;
                    locationNote: string | null;
                    preferredDate: Date | null;
                    preferredTime: string | null;
                    budgetMin: import("@prisma/client/runtime/library").Decimal | null;
                    budgetMax: import("@prisma/client/runtime/library").Decimal | null;
                    additionalNotes: string | null;
                    pendingReminderSentAt: Date | null;
                })[];
                bookings: {
                    id: string;
                    createdAt: Date;
                    updatedAt: Date;
                    providerId: string;
                    serviceRequestId: string;
                    quoteId: string;
                    agreementId: string | null;
                    clientId: string;
                    status: import(".prisma/client").$Enums.BookingStatus;
                    agreedPrice: import("@prisma/client/runtime/library").Decimal;
                    currency: string;
                    paymentArrangementNote: string;
                    scheduledAt: Date | null;
                    reminderSentAt: Date | null;
                    reminder24hSentAt: Date | null;
                    reminder2hSentAt: Date | null;
                    reminder30mSentAt: Date | null;
                    pendingResponseReminderSentAt: Date | null;
                    reviewRequestSentAt: Date | null;
                    reviewFollowUpSentAt: Date | null;
                    completedAt: Date | null;
                    cancelledAt: Date | null;
                    assignedMembershipId: string | null;
                    assignedAt: Date | null;
                    assignedById: string | null;
                    expectedMinutes: number | null;
                    branchId: string | null;
                    clientPaidAt: Date | null;
                }[];
                reviews: ({
                    images: {
                        id: string;
                        createdAt: Date;
                        position: number;
                        url: string;
                        storageKey: string;
                        reviewId: string;
                    }[];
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
                conversations: ({
                    conversation: {
                        messages: {
                            id: string;
                            createdAt: Date;
                            updatedAt: Date;
                            quoteId: string | null;
                            agreementId: string | null;
                            quoteRevisionId: string | null;
                            latitude: number | null;
                            longitude: number | null;
                            conversationId: string;
                            senderId: string;
                            kind: import(".prisma/client").$Enums.MessageKind;
                            body: string | null;
                            readAt: Date | null;
                            clientMessageId: string | null;
                            replyToId: string | null;
                            editedAt: Date | null;
                            deletedAt: Date | null;
                            locationLabel: string | null;
                        }[];
                    } & {
                        id: string;
                        createdAt: Date;
                        updatedAt: Date;
                        serviceRequestId: string | null;
                        unreadReminderSentAt: Date | null;
                    };
                } & {
                    id: string;
                    providerId: string | null;
                    clientId: string | null;
                    conversationId: string;
                    lastReadAt: Date | null;
                })[];
            } & {
                id: string;
                userId: string;
                bio: string | null;
                createdAt: Date;
                updatedAt: Date;
            };
            providers: ({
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
                services: {
                    id: string;
                    description: string | null;
                    createdAt: Date;
                    updatedAt: Date;
                    providerId: string;
                    serviceId: string;
                    title: string | null;
                    currency: string;
                    basePrice: import("@prisma/client/runtime/library").Decimal | null;
                    priceType: import(".prisma/client").$Enums.OfferingPriceType;
                    pricingMode: import(".prisma/client").$Enums.PricingMode;
                    duration: string | null;
                    isActive: boolean;
                    heldForLicence: boolean;
                    availabilityNote: string | null;
                }[];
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
                    details: import("@prisma/client/runtime/library").JsonValue | null;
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
                availabilityExceptions: {
                    id: string;
                    createdAt: Date;
                    providerId: string;
                    date: Date;
                    isAvailable: boolean;
                    note: string | null;
                }[];
                subscriptions: {
                    id: string;
                    createdAt: Date;
                    updatedAt: Date;
                    startDate: Date;
                    providerId: string;
                    status: import(".prisma/client").$Enums.SubscriptionStatus;
                    cancelledAt: Date | null;
                    endDate: Date | null;
                    planId: string;
                    renewalDate: Date | null;
                    autoRenew: boolean;
                    reminder7dSentAt: Date | null;
                    reminder3dSentAt: Date | null;
                    reminder1dSentAt: Date | null;
                    expiredNoticeSentAt: Date | null;
                    followUpSentAt: Date | null;
                }[];
                verifications: ({
                    documents: {
                        id: string;
                        createdAt: Date;
                        storageKey: string;
                        verificationId: string;
                        documentType: import(".prisma/client").$Enums.VerificationDocumentType;
                        mimeType: string;
                        sizeBytes: number;
                        originalName: string | null;
                        contentHash: string | null;
                        scanStatus: import(".prisma/client").$Enums.DocumentScanStatus;
                        scannedAt: Date | null;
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
                rating: import("@prisma/client/runtime/library").Decimal;
                reviewCount: number;
                verifiedReviewCount: number;
                responseRate: import("@prisma/client/runtime/library").Decimal;
                responseTimeMinutes: number | null;
                availabilityStatus: import(".prisma/client").$Enums.AvailabilityStatus;
                subscriptionStatus: import(".prisma/client").$Enums.SubscriptionStatus;
                createdAt: Date;
                updatedAt: Date;
            })[];
            notifications: {
                id: string;
                userId: string;
                createdAt: Date;
                title: string;
                type: import(".prisma/client").$Enums.NotificationType;
                data: import("@prisma/client/runtime/library").JsonValue | null;
                body: string | null;
                readAt: Date | null;
                archivedAt: Date | null;
                eventKey: string | null;
                campaignKey: string | null;
                openedAt: Date | null;
                clickedAt: Date | null;
                returnedAt: Date | null;
                attributedBookings: number;
            }[];
            favorites: {
                id: string;
                userId: string;
                createdAt: Date;
                providerId: string;
            }[];
            savedIdeas: {
                id: string;
                userId: string;
                createdAt: Date;
                imageId: string;
            }[];
            findSomeoneRequests: {
                phone: string;
                createdAt: Date;
                name: string;
                need: string;
                place: string;
            }[];
            sentMessages: ({
                attachments: {
                    id: string;
                    createdAt: Date;
                    url: string;
                    storageKey: string;
                    mimeType: string;
                    sizeBytes: number;
                    messageId: string;
                    fileName: string | null;
                    durationMs: number | null;
                }[];
            } & {
                id: string;
                createdAt: Date;
                updatedAt: Date;
                quoteId: string | null;
                agreementId: string | null;
                quoteRevisionId: string | null;
                latitude: number | null;
                longitude: number | null;
                conversationId: string;
                senderId: string;
                kind: import(".prisma/client").$Enums.MessageKind;
                body: string | null;
                readAt: Date | null;
                clientMessageId: string | null;
                replyToId: string | null;
                editedAt: Date | null;
                deletedAt: Date | null;
                locationLabel: string | null;
            })[];
            reportsFiled: {
                id: string;
                createdAt: Date;
                details: string | null;
                status: import(".prisma/client").$Enums.ReportStatus;
                targetType: import(".prisma/client").$Enums.ReportTargetType;
                reason: string;
                category: import(".prisma/client").$Enums.ReportCategory;
                resolution: string | null;
                resolvedAt: Date | null;
                resolvedById: string | null;
                targetId: string;
                reporterId: string;
            }[];
            disputesRaised: ({
                messages: {
                    id: string;
                    createdAt: Date;
                    body: string;
                    authorId: string;
                    disputeId: string;
                }[];
                evidence: {
                    id: string;
                    description: string | null;
                    createdAt: Date;
                    storageKey: string;
                    mimeType: string;
                    sizeBytes: number;
                    disputeId: string;
                    uploaderId: string;
                }[];
            } & {
                id: string;
                createdAt: Date;
                updatedAt: Date;
                details: string | null;
                status: import(".prisma/client").$Enums.DisputeStatus;
                bookingId: string;
                reason: string;
                category: import(".prisma/client").$Enums.DisputeCategory;
                respondedAt: Date | null;
                resolutionType: import(".prisma/client").$Enums.DisputeResolutionType | null;
                resolution: string | null;
                resolvedAt: Date | null;
                raisedById: string;
                respondentId: string;
                resolvedById: string | null;
            })[];
            disputesAgainst: ({
                messages: {
                    id: string;
                    createdAt: Date;
                    body: string;
                    authorId: string;
                    disputeId: string;
                }[];
                evidence: {
                    id: string;
                    description: string | null;
                    createdAt: Date;
                    storageKey: string;
                    mimeType: string;
                    sizeBytes: number;
                    disputeId: string;
                    uploaderId: string;
                }[];
            } & {
                id: string;
                createdAt: Date;
                updatedAt: Date;
                details: string | null;
                status: import(".prisma/client").$Enums.DisputeStatus;
                bookingId: string;
                reason: string;
                category: import(".prisma/client").$Enums.DisputeCategory;
                respondedAt: Date | null;
                resolutionType: import(".prisma/client").$Enums.DisputeResolutionType | null;
                resolution: string | null;
                resolvedAt: Date | null;
                raisedById: string;
                respondentId: string;
                resolvedById: string | null;
            })[];
            disputeEvidence: {
                id: string;
                description: string | null;
                createdAt: Date;
                storageKey: string;
                mimeType: string;
                sizeBytes: number;
                disputeId: string;
                uploaderId: string;
            }[];
            savedSearches: {
                id: string;
                userId: string;
                createdAt: Date;
                name: string;
                serviceId: string | null;
                city: string | null;
                isActive: boolean;
                categoryId: string | null;
                verifiedOnly: boolean;
                maxPrice: import("@prisma/client/runtime/library").Decimal | null;
                lastNotifiedAt: Date | null;
            }[];
            ownedWorkspaces: ({
                memberships: {
                    id: string;
                    workspaceId: string;
                    userId: string;
                    createdAt: Date;
                    updatedAt: Date;
                    status: import(".prisma/client").$Enums.WorkspaceMemberStatus;
                    branchId: string | null;
                    role: import(".prisma/client").$Enums.WorkspaceMemberRole;
                    invitedEmail: string | null;
                    invitedAt: Date | null;
                    joinedAt: Date | null;
                }[];
            } & {
                id: string;
                onboardingStep: import(".prisma/client").$Enums.ProviderOnboardingStep;
                onboardingCompletedAt: Date | null;
                createdAt: Date;
                updatedAt: Date;
                name: string;
                status: import(".prisma/client").$Enums.WorkspaceStatus;
                slug: string;
                type: import(".prisma/client").$Enums.ProviderType;
                ownerId: string;
            })[];
            workspaceMemberships: {
                id: string;
                workspaceId: string;
                userId: string;
                createdAt: Date;
                updatedAt: Date;
                status: import(".prisma/client").$Enums.WorkspaceMemberStatus;
                branchId: string | null;
                role: import(".prisma/client").$Enums.WorkspaceMemberRole;
                invitedEmail: string | null;
                invitedAt: Date | null;
                joinedAt: Date | null;
            }[];
            providerApplications: {
                id: string;
                userId: string;
                businessName: string;
                description: string | null;
                phone: string | null;
                yearsOfExperience: number | null;
                providerType: import(".prisma/client").$Enums.ProviderType;
                registrationNumber: string | null;
                createdAt: Date;
                updatedAt: Date;
                providerId: string | null;
                status: import(".prisma/client").$Enums.ProviderApplicationStatus;
                idNumber: string | null;
                websiteUrl: string | null;
                categories: string[];
                decisionNote: string | null;
                reviewedAt: Date | null;
                reviewedById: string | null;
            }[];
            referralCode: {
                id: string;
                userId: string;
                createdAt: Date;
                code: string;
            };
            aiConversations: ({
                messages: {
                    createdAt: Date;
                    role: string;
                    content: string;
                }[];
            } & {
                id: string;
                userId: string;
                createdAt: Date;
                updatedAt: Date;
                title: string;
                language: string;
                deletedAt: Date | null;
                archivedAt: Date | null;
            })[];
            ideaBoards: ({
                items: {
                    createdAt: Date;
                    savedIdeaId: string;
                    boardId: string;
                }[];
            } & {
                id: string;
                userId: string;
                createdAt: Date;
                name: string;
                shareToken: string | null;
            })[];
            eventPlans: ({
                items: {
                    id: string;
                    name: string | null;
                    position: number;
                    serviceRequestId: string | null;
                    key: string | null;
                    planId: string;
                    done: boolean;
                }[];
            } & {
                id: string;
                userId: string;
                createdAt: Date;
                date: Date | null;
                kind: string;
                place: string | null;
                guests: number | null;
            })[];
        };
        personalization: {
            preference: {
                id: string;
                userId: string;
                updatedAt: Date;
                preferredCategories: string[];
                preferredServices: string[];
                preferredPriceMin: import("@prisma/client/runtime/library").Decimal | null;
                preferredPriceMax: import("@prisma/client/runtime/library").Decimal | null;
                preferredSearchRadiusKm: number | null;
                personalizationEnabled: boolean;
                locationBasedEnabled: boolean;
                recentlyViewedEnabled: boolean;
            };
            interests: {
                id: string;
                userId: string;
                createdAt: Date;
                updatedAt: Date;
                serviceId: string | null;
                categoryId: string | null;
                score: number;
                interactionCount: number;
                lastInteractionAt: Date;
            }[];
            interactions: {
                id: string;
                userId: string;
                createdAt: Date;
                type: import(".prisma/client").$Enums.InteractionType;
                entityType: import(".prisma/client").$Enums.InteractionEntityType | null;
                entityId: string | null;
                metadata: import("@prisma/client/runtime/library").JsonValue | null;
            }[];
            recommendations: {
                id: string;
                userId: string;
                expiresAt: Date;
                type: string;
                entityIds: string[];
                generatedAt: Date;
            }[];
        };
    }>;
    deleteMe(user: {
        id: string;
    }, dto: DeleteAccountDto): Promise<{
        success: boolean;
    }>;
}
