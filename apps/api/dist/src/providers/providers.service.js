"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ProvidersService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../prisma/prisma.service");
const notifications_service_1 = require("../notifications/notifications.service");
const availability_service_1 = require("../availability/availability.service");
const provider_context_service_1 = require("./provider-context.service");
const provider_review_service_1 = require("./provider-review.service");
const subscriptions_service_1 = require("../subscriptions/subscriptions.service");
const interaction_service_1 = require("../personalization/interactions/interaction.service");
const geo_1 = require("../common/utils/geo");
const booking_contact_1 = require("../bookings/booking-contact");
const portfolio_styles_1 = require("../portfolio/portfolio-styles");
const visible_provider_1 = require("../common/visible-provider");
const TYPES_WITH_TEAM_ROSTER = ['TEAM', 'AGENCY'];
const PUBLIC_PROVIDER_INCLUDE = {
    location: true,
    services: {
        where: { isActive: true },
        include: {
            service: { include: { category: true } },
            attributeValues: { include: { categoryAttribute: true } },
            images: { orderBy: { position: 'asc' }, take: 1 },
        },
    },
    serviceAreas: true,
    availabilities: true,
    experiences: { orderBy: [{ position: 'asc' }, { startDate: 'desc' }] },
    educations: { orderBy: [{ position: 'asc' }, { startDate: 'desc' }] },
    portfolios: {
        include: { images: { orderBy: { position: 'asc' } }, service: { include: { category: true } } },
        orderBy: { createdAt: 'desc' },
    },
    reviews: {
        where: { status: 'PUBLISHED', booking: { is: { status: 'COMPLETED' } } },
        take: 5,
        orderBy: { createdAt: 'desc' },
        include: { client: { include: { user: { select: { firstName: true, avatarUrl: true } } } } },
    },
    adminBadge: { select: { status: true, grantedAt: true } },
    user: {
        select: {
            firstName: true,
            lastName: true,
            avatarUrl: true,
            adminBadge: { select: { status: true, grantedAt: true } },
        },
    },
};
let ProvidersService = class ProvidersService {
    constructor(prisma, notifications, availability, interactions, providerContext, review, subscriptions) {
        this.prisma = prisma;
        this.notifications = notifications;
        this.availability = availability;
        this.interactions = interactions;
        this.providerContext = providerContext;
        this.review = review;
        this.subscriptions = subscriptions;
    }
    async getByUserId(userId) {
        const resolved = await this.providerContext.resolveForUser(userId).catch(() => null);
        if (!resolved)
            throw new common_1.NotFoundException('Provider profile not found');
        const provider = await this.prisma.provider.findUnique({
            where: { id: resolved.id },
            include: PUBLIC_PROVIDER_INCLUDE,
        });
        if (!provider)
            throw new common_1.NotFoundException('Provider profile not found');
        return provider;
    }
    async getPublicProfile(id, viewerUserId, coords) {
        const read = (select) => this.prisma.provider.findUnique({ where: { id }, select });
        const { services, portfolios, reviews, experiences, educations, ...rest } = PUBLIC_PROVIDER_INCLUDE;
        const [base, offered, work, said, history, visible, availability, reputation] = await Promise.all([
            this.prisma.provider.findUnique({ where: { id }, include: rest }),
            read({ services }),
            read({ portfolios }),
            read({ reviews }),
            read({ experiences, educations }),
            this.prisma.user.findFirst({
                where: { providers: { some: { id } }, ...(0, visible_provider_1.visibleOwner)() },
                select: { id: true },
            }),
            this.availability.summaryForProvider(id),
            this.reputationMetrics(id),
        ]);
        if (!base || !offered || !work || !said || !history)
            throw new common_1.NotFoundException('Provider not found');
        const provider = { ...base, ...offered, ...work, ...said, ...history };
        if (provider.userId !== viewerUserId && !visible)
            throw new common_1.NotFoundException('Provider not found');
        if (provider.onboardingStep !== 'COMPLETED' && provider.userId !== viewerUserId) {
            throw new common_1.NotFoundException('Provider not found');
        }
        if (viewerUserId)
            await this.interactions.record(viewerUserId, 'VIEW_PROVIDER', 'PROVIDER', id);
        let location = {
            distanceKm: null,
            servesQueriedLocation: null,
        };
        if (coords && Number.isFinite(coords.lat) && Number.isFinite(coords.lng)) {
            const distanceKm = provider.location
                ? (0, geo_1.haversineKm)(provider.location.latitude, provider.location.longitude, coords.lat, coords.lng)
                : null;
            const servesQueriedLocation = (0, geo_1.coversPoint)(provider.serviceAreas, coords);
            location = { distanceKm, servesQueriedLocation };
        }
        const { registrationNumber, representativeName, phone: _phone, responseRate: _storedResponseRate, responseTimeMinutes: _storedResponseTimeMinutes, ...publicFields } = provider;
        void registrationNumber;
        void representativeName;
        void _phone;
        void _storedResponseRate;
        void _storedResponseTimeMinutes;
        const adminVerified = provider.adminBadge?.status === 'ACTIVE' || provider.user.adminBadge?.status === 'ACTIVE';
        return {
            ...publicFields,
            portfolios: provider.portfolios.map((project) => (0, portfolio_styles_1.withStyle)(project, (0, portfolio_styles_1.onlyCategory)(provider.services))),
            adminVerified,
            ...reputation,
            location: provider.location
                ? {
                    id: provider.location.id,
                    label: provider.location.label,
                    city: provider.location.city,
                    country: provider.location.country,
                    latitude: Math.round(provider.location.latitude * 100) / 100,
                    longitude: Math.round(provider.location.longitude * 100) / 100,
                }
                : null,
            serviceAreas: provider.serviceAreas.map((area) => ({
                ...area,
                latitude: Math.round(area.latitude * 100) / 100,
                longitude: Math.round(area.longitude * 100) / 100,
            })),
            availability,
            ...location,
        };
    }
    async getContactForViewer(id, viewerUserId) {
        const provider = await this.prisma.provider.findUnique({
            where: { id },
            select: {
                id: true,
                phone: true,
                user: { select: { email: true, phone: true } },
            },
        });
        if (!provider)
            throw new common_1.NotFoundException('Provider not found');
        const isProviderSide = await this.providerContext.userHasAccessToProvider(viewerUserId, id);
        if (!isProviderSide) {
            const clientProfile = await this.prisma.clientProfile.findUnique({
                where: { userId: viewerUserId },
                select: { id: true },
            });
            if (!clientProfile)
                throw new common_1.ForbiddenException('Only clients with an accepted booking can view contact details');
            const booking = await this.prisma.booking.findFirst({
                where: {
                    providerId: id,
                    clientId: clientProfile.id,
                    status: { in: [...booking_contact_1.BOOKING_CONTACT_VISIBLE_STATUSES] },
                },
                select: { id: true },
            });
            if (!booking) {
                throw new common_1.ForbiddenException('Contact details unlock after a booking is accepted');
            }
        }
        return {
            phone: provider.phone ?? provider.user.phone ?? null,
            email: provider.user.email ?? null,
        };
    }
    async compare(ids) {
        const unique = Array.from(new Set(ids));
        if (unique.length < 2)
            throw new common_1.BadRequestException('Pick at least 2 providers to compare');
        if (unique.length > 3)
            throw new common_1.BadRequestException('You can compare up to 3 providers at a time');
        const providers = await this.prisma.provider.findMany({
            where: {
                id: { in: unique },
                onboardingStep: 'COMPLETED',
                user: (0, visible_provider_1.visibleOwner)(),
            },
            select: {
                id: true,
                businessName: true,
                logoUrl: true,
                rating: true,
                reviewCount: true,
                verifiedReviewCount: true,
                yearsOfExperience: true,
                verificationStatus: true,
                businessVerified: true,
                adminBadge: { select: { status: true } },
                user: {
                    select: {
                        avatarUrl: true,
                        adminBadge: { select: { status: true } },
                    },
                },
                location: { select: { city: true } },
                services: {
                    where: { isActive: true, basePrice: { not: null } },
                    select: { basePrice: true, currency: true },
                    orderBy: { basePrice: 'asc' },
                    take: 1,
                },
            },
        });
        if (providers.length !== unique.length)
            throw new common_1.NotFoundException('One or more providers were not found');
        const [availabilityById, reputationById] = await Promise.all([
            this.availability.summariesForProviders(unique),
            Promise.all(unique.map(async (id) => [id, await this.reputationMetrics(id)])),
        ]);
        const reputation = new Map(reputationById);
        const byId = new Map(providers.map((p) => [p.id, p]));
        return unique.map((id) => {
            const p = byId.get(id);
            return {
                id: p.id,
                businessName: p.businessName,
                avatarUrl: p.logoUrl ?? p.user?.avatarUrl,
                city: p.location?.city ?? null,
                rating: Number(p.rating),
                reviewCount: p.reviewCount,
                verifiedReviewCount: p.verifiedReviewCount,
                yearsOfExperience: p.yearsOfExperience,
                ...reputation.get(id),
                verificationStatus: p.verificationStatus,
                businessVerified: p.businessVerified,
                adminVerified: p.adminBadge?.status === 'ACTIVE' || p.user?.adminBadge?.status === 'ACTIVE',
                startingPrice: p.services?.[0] ? Number(p.services[0].basePrice) : null,
                currency: p.services?.[0]?.currency ?? 'RWF',
                availability: availabilityById.get(id) ?? null,
            };
        });
    }
    async reputationMetrics(providerId) {
        const requestWhere = { providerId, status: { not: 'CANCELLED' } };
        const [completedJobCount, totalRequests, answeredRequests] = await Promise.all([
            this.prisma.booking.count({ where: { providerId, status: 'COMPLETED' } }),
            this.prisma.serviceRequest.count({ where: requestWhere }),
            this.prisma.serviceRequest.count({
                where: { ...requestWhere, quotes: { some: { providerId } } },
            }),
        ]);
        return {
            completedJobCount,
            responseRateSummary: totalRequests > 0
                ? {
                    percentage: Math.round((answeredRequests / totalRequests) * 100),
                    answeredRequests,
                    totalRequests,
                }
                : null,
        };
    }
    async updateProfile(userId, dto) {
        const provider = await this.getByUserId(userId);
        const { phone, ...rest } = dto;
        const nextPhone = phone !== undefined ? phone?.trim() || null : undefined;
        const updated = await this.prisma.$transaction(async (tx) => {
            if (nextPhone !== undefined) {
                if (nextPhone) {
                    const existing = await tx.user.findFirst({
                        where: { phone: nextPhone, id: { not: userId } },
                        select: { id: true },
                    });
                    if (existing)
                        throw new common_1.BadRequestException('Phone number already in use');
                }
                await tx.user.update({
                    where: { id: userId },
                    data: { phone: nextPhone },
                });
            }
            const updated = await tx.provider.update({
                where: { id: provider.id },
                data: {
                    ...rest,
                    ...(nextPhone !== undefined ? { phone: nextPhone } : {}),
                    ...(rest.logoUrl !== undefined ? { logoUrl: rest.logoUrl.trim() || null } : {}),
                },
            });
            return updated;
        });
        return updated;
    }
    async setLocation(userId, dto) {
        const provider = await this.getByUserId(userId);
        const location = await this.prisma.location.create({
            data: {
                latitude: dto.latitude,
                longitude: dto.longitude,
                addressLine: dto.addressLine,
                city: dto.city,
                label: dto.label,
            },
        });
        return this.prisma.provider.update({
            where: { id: provider.id },
            data: { locationId: location.id },
            include: { location: true },
        });
    }
    async addServiceArea(userId, dto) {
        const provider = await this.getByUserId(userId);
        return this.prisma.serviceArea.create({
            data: { providerId: provider.id, ...dto },
        });
    }
    async removeServiceArea(userId, areaId) {
        const provider = await this.getByUserId(userId);
        const area = await this.prisma.serviceArea.findUnique({ where: { id: areaId } });
        if (!area || area.providerId !== provider.id)
            throw new common_1.NotFoundException('Not found');
        await this.prisma.serviceArea.delete({ where: { id: areaId } });
        return { success: true };
    }
    async getOwnProviderRow(userId) {
        return this.providerContext.resolveForUser(userId);
    }
    async getOnboardingState(userId) {
        const own = await this.providerContext.resolveForUser(userId);
        const provider = await this.prisma.provider.findUnique({
            where: { id: own.id },
            include: {
                location: true,
                teamMembers: { orderBy: { createdAt: 'asc' } },
                services: { where: { isActive: true }, select: { id: true }, take: 1 },
                user: { select: { phone: true, email: true, avatarUrl: true } },
            },
        });
        if (!provider)
            throw new common_1.NotFoundException('Provider profile not found');
        const review = provider.onboardingStep === 'COMPLETED' ? null : await this.review.latest(provider.id);
        return {
            licences: await this.review.licences(provider, await this.review.offeredCategories(provider.id, undefined, true)),
            review: provider.onboardingStep === 'VERIFICATION'
                ? { status: 'WAITING', note: null, sentAt: review?.createdAt ?? null }
                : review?.status === 'REJECTED'
                    ? { status: 'REJECTED', note: review.decisionNote, sentAt: review.createdAt }
                    : null,
            providerType: provider.providerType,
            onboardingStep: provider.onboardingStep,
            onboardingCompletedAt: provider.onboardingCompletedAt,
            businessName: provider.businessName,
            description: provider.description,
            bio: provider.bio,
            phone: provider.phone,
            registrationNumber: provider.registrationNumber,
            representativeName: provider.representativeName,
            teamSize: provider.teamSize,
            logoUrl: provider.logoUrl,
            location: provider.location,
            hasActiveOffering: provider.services.length > 0,
            teamMembers: provider.teamMembers,
            accountPhone: provider.user.phone,
            accountEmail: provider.user.email,
            accountAvatarUrl: provider.user.avatarUrl,
        };
    }
    async selectProviderType(userId, dto) {
        const provider = await this.getOwnProviderRow(userId);
        const isFirstSelection = provider.onboardingStep === 'TYPE_SELECTION';
        const isChangingType = !isFirstSelection && provider.providerType !== dto.providerType;
        const nextStep = isFirstSelection || isChangingType ? 'PROFILE_DETAILS' : provider.onboardingStep;
        return this.applyOnboardingChange(provider, {
            providerType: dto.providerType,
            onboardingStep: nextStep,
        }, async (tx) => {
            if (isChangingType)
                await this.review.withdraw(provider.id, tx);
        });
    }
    async applyOnboardingChange(provider, data, alongside) {
        const workspaceData = {};
        const providerType = typeof data.providerType === 'string' ? data.providerType : data.providerType?.set ?? undefined;
        if (providerType)
            workspaceData.type = providerType;
        if (data.onboardingStep)
            workspaceData.onboardingStep = data.onboardingStep;
        if (data.onboardingCompletedAt)
            workspaceData.onboardingCompletedAt = data.onboardingCompletedAt;
        return this.prisma.$transaction(async (tx) => {
            const updated = await tx.provider.update({ where: { id: provider.id }, data });
            await tx.workspace.update({ where: { id: provider.workspaceId }, data: workspaceData });
            await alongside?.(tx, updated);
            return updated;
        });
    }
    async updateOnboardingProfile(userId, dto) {
        const provider = await this.getOwnProviderRow(userId);
        if (!provider.providerType) {
            throw new common_1.BadRequestException('Choose a provider type before completing your profile');
        }
        const nextBusinessName = dto.businessName?.trim() ?? provider.businessName;
        if (!nextBusinessName) {
            throw new common_1.BadRequestException(provider.providerType === 'INDIVIDUAL' ? 'Full name is required' : 'Name is required');
        }
        if ((provider.providerType === 'BUSINESS' || provider.providerType === 'AGENCY') &&
            !(dto.representativeName?.trim() ?? provider.representativeName)) {
            throw new common_1.BadRequestException('Authorized representative name is required');
        }
        const shouldAdvance = provider.onboardingStep === 'PROFILE_DETAILS';
        return this.applyOnboardingChange(provider, {
            businessName: nextBusinessName,
            bio: dto.bio ?? provider.bio,
            phone: dto.phone ?? provider.phone,
            registrationNumber: dto.registrationNumber ?? provider.registrationNumber,
            representativeName: dto.representativeName ?? provider.representativeName,
            teamSize: dto.teamSize ?? provider.teamSize,
            logoUrl: dto.logoUrl ?? provider.logoUrl,
            ...(shouldAdvance ? { onboardingStep: 'SERVICES_SETUP' } : {}),
        }, async (tx, updated) => {
            if (updated.onboardingStep === 'VERIFICATION') {
                await this.review.request(updated, await this.review.offeredCategories(updated.id, tx), tx);
            }
        });
    }
    async completeOnboarding(userId) {
        const provider = await this.getOwnProviderRow(userId);
        if (!provider.providerType) {
            throw new common_1.BadRequestException('Choose a provider type before finishing setup');
        }
        if (provider.onboardingStep === 'COMPLETED') {
            return provider;
        }
        if (!provider.locationId) {
            throw new common_1.BadRequestException('Set your service location before finishing setup');
        }
        const offeringCount = await this.prisma.serviceOffering.count({
            where: { providerId: provider.id, isActive: true },
        });
        if (offeringCount === 0) {
            throw new common_1.BadRequestException('Add at least one service before finishing setup');
        }
        if (provider_review_service_1.REVIEWED_TYPES.includes(provider.providerType)) {
            if (!provider.representativeName?.trim()) {
                throw new common_1.BadRequestException('Authorized representative name is required');
            }
            if (!provider.registrationNumber?.trim()) {
                throw new common_1.BadRequestException('Enter your business registration number (TIN) before finishing setup');
            }
        }
        const categories = await this.review.offeredCategories(provider.id);
        if ((await this.review.missingLicences(provider, categories)).length) {
            throw new common_1.BadRequestException('Add your permit for electrical work, then finish setup.');
        }
        if (await this.review.isNeeded(provider, provider.providerType, categories)) {
            return this.applyOnboardingChange(provider, { onboardingStep: 'VERIFICATION' }, (tx, updated) => this.review.request(updated, categories, tx));
        }
        return this.applyOnboardingChange(provider, { onboardingStep: 'COMPLETED', onboardingCompletedAt: new Date() }, (tx) => this.review.withdraw(provider.id, tx));
    }
    async listTeamMembers(userId) {
        const provider = await this.getOwnProviderRow(userId);
        return this.prisma.providerTeamMember.findMany({
            where: { providerId: provider.id },
            orderBy: { createdAt: 'asc' },
        });
    }
    async addTeamMember(userId, dto) {
        const provider = await this.getOwnProviderRow(userId);
        if (!provider.providerType || !TYPES_WITH_TEAM_ROSTER.includes(provider.providerType)) {
            throw new common_1.BadRequestException('Only team and agency profiles can add team members');
        }
        if (!dto.name && !dto.email && !dto.phone) {
            throw new common_1.BadRequestException('Provide at least a name, email, or phone number for this team member');
        }
        if (provider.providerType === 'AGENCY' && this.subscriptions) {
            const used = await this.prisma.providerTeamMember.count({ where: { providerId: provider.id, declinedAt: null } });
            await this.subscriptions.assertWithinLimit(provider.id, 'max_managed_providers', used);
        }
        return this.prisma.providerTeamMember.create({
            data: { providerId: provider.id, ...dto },
        });
    }
    async removeTeamMember(userId, memberId) {
        const provider = await this.getOwnProviderRow(userId);
        const member = await this.prisma.providerTeamMember.findUnique({ where: { id: memberId } });
        if (!member || member.providerId !== provider.id)
            throw new common_1.NotFoundException('Team member not found');
        if (member.linkedProviderId) {
            throw new common_1.BadRequestException('Remove this provider on the Managed providers page, so open jobs are checked first');
        }
        await this.prisma.providerTeamMember.delete({ where: { id: memberId } });
        return { success: true };
    }
};
exports.ProvidersService = ProvidersService;
exports.ProvidersService = ProvidersService = __decorate([
    (0, common_1.Injectable)(),
    __param(6, (0, common_1.Optional)()),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        notifications_service_1.NotificationsService,
        availability_service_1.AvailabilityService,
        interaction_service_1.InteractionService,
        provider_context_service_1.ProviderContextService,
        provider_review_service_1.ProviderReviewService,
        subscriptions_service_1.SubscriptionsService])
], ProvidersService);
//# sourceMappingURL=providers.service.js.map