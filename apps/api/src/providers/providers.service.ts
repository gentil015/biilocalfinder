import { BadRequestException, ForbiddenException, Injectable, NotFoundException, Optional } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { AvailabilityService } from '../availability/availability.service';
import { ProviderContextService } from './provider-context.service';
import { ProviderReviewService, REVIEWED_TYPES } from './provider-review.service';
import { SubscriptionsService } from '../subscriptions/subscriptions.service';
import { UpdateProviderProfileDto } from './dto/update-provider-profile.dto';
import { SetLocationDto } from './dto/set-location.dto';
import { AddServiceAreaDto } from './dto/add-service-area.dto';
import { SelectProviderTypeDto } from './dto/select-provider-type.dto';
import { UpdateOnboardingProfileDto } from './dto/update-onboarding-profile.dto';
import { AddTeamMemberDto } from './dto/add-team-member.dto';
import { InteractionService } from '../personalization/interactions/interaction.service';
import { coversPoint, haversineKm } from '../common/utils/geo';
import { Prisma, Provider, ProviderOnboardingStep, ProviderType } from '@prisma/client';
import { BOOKING_CONTACT_VISIBLE_STATUSES } from '../bookings/booking-contact';
import { onlyCategory, withStyle } from '../portfolio/portfolio-styles';

// Only TEAM and AGENCY profiles keep a roster (spec: TEAM "allow team
// members to be added later", AGENCY "manage or invite multiple providers
// later"). INDIVIDUAL and BUSINESS have no use for it — a BUSINESS's
// single authorized representative is already captured on the Provider
// row itself (representativeName), not as a roster entry.
const TYPES_WITH_TEAM_ROSTER: ProviderType[] = ['TEAM', 'AGENCY'];

const PUBLIC_PROVIDER_INCLUDE = {
  location: true,
  // Each ServiceOffering carries its own category-specific attribute
  // values (spec: "do not mix attributes from unrelated services") —
  // never rendered from a shared Provider-level field.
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
  // Admin badge status only — reason and administrator identity are internal.
  adminBadge: { select: { status: true, grantedAt: true } },
  user: {
    select: {
      firstName: true,
      lastName: true,
      avatarUrl: true,
      adminBadge: { select: { status: true, grantedAt: true } },
    },
  },
} satisfies Prisma.ProviderInclude;

@Injectable()
export class ProvidersService {
  constructor(
    private prisma: PrismaService,
    private notifications: NotificationsService,
    private availability: AvailabilityService,
    private interactions: InteractionService,
    private providerContext: ProviderContextService,
    private review: ProviderReviewService,
    @Optional() private subscriptions?: SubscriptionsService,
  ) {}

  async getByUserId(userId: string) {
    // Was `findUnique({ where: { userId } })` — a PrismaClientValidationError
    // at runtime now that Provider.userId isn't @unique (manual-sql/010), so
    // this 500'd. ProviderContextService is the documented replacement.
    const resolved = await this.providerContext.resolveForUser(userId).catch(() => null);
    if (!resolved) throw new NotFoundException('Provider profile not found');

    const provider = await this.prisma.provider.findUnique({
      where: { id: resolved.id },
      include: PUBLIC_PROVIDER_INCLUDE,
    });
    if (!provider) throw new NotFoundException('Provider profile not found');
    return provider;
  }

  async getPublicProfile(id: string, viewerUserId?: string, coords?: { lat: number; lng: number }) {
    const provider = await this.prisma.provider.findUnique({
      where: { id },
      include: PUBLIC_PROVIDER_INCLUDE,
    });
    if (!provider) throw new NotFoundException('Provider not found');
    if (provider.userId !== viewerUserId) {
      const visibilityRestriction = await this.prisma.accountRestriction.findFirst({
        where: {
          userId: provider.userId,
          status: 'ACTIVE',
          restrictionType: {
            in: ['PROVIDER_VISIBILITY_RESTRICTED', 'TEMPORARY_SUSPENSION', 'PERMANENT_SUSPENSION'],
          },
          OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
        },
        select: { id: true },
      });
      if (visibilityRestriction) throw new NotFoundException('Provider not found');
    }
    // Incomplete profiles (still mid-onboarding) are never shown publicly
    // (spec: "Prevent incomplete provider profiles from being published
    // publicly") — except to the provider themself, who needs to see their
    // own profile while still finishing setup.
    if (provider.onboardingStep !== 'COMPLETED' && provider.userId !== viewerUserId) {
      throw new NotFoundException('Provider not found');
    }
    // "Available today" / "Next available: Friday" (spec §3) — derived
    // from the weekly schedule + exceptions, not just the manual status
    // badge shown elsewhere on the card.
    const [availability, reputation] = await Promise.all([
      this.availability.summaryForProvider(id),
      this.reputationMetrics(id),
      viewerUserId ? this.interactions.record(viewerUserId, 'VIEW_PROVIDER', 'PROVIDER', id) : undefined,
    ]);

    // "Serves your area" / distance (spec §12) — only computed when the
    // caller passed coordinates (e.g. the client's browser geolocation).
    // Same coversPoint() rule PostgresProviderSearchService uses for
    // servesArea, so this page and search results never disagree.
    let location: { distanceKm: number | null; servesQueriedLocation: boolean | null } = {
      distanceKm: null,
      servesQueriedLocation: null,
    };
    if (coords && Number.isFinite(coords.lat) && Number.isFinite(coords.lng)) {
      const distanceKm = provider.location
        ? haversineKm(provider.location.latitude, provider.location.longitude, coords.lat, coords.lng)
        : null;
      const servesQueriedLocation = coversPoint(provider.serviceAreas, coords);
      location = { distanceKm, servesQueriedLocation };
    }

    const {
      registrationNumber,
      representativeName,
      phone: _phone,
      responseRate: _storedResponseRate,
      responseTimeMinutes: _storedResponseTimeMinutes,
      ...publicFields
    } = provider;
    void registrationNumber;
    void representativeName;
    void _phone;
    void _storedResponseRate;
    void _storedResponseTimeMinutes;
    const adminVerified =
      provider.adminBadge?.status === 'ACTIVE' || provider.user.adminBadge?.status === 'ACTIVE';
    return {
      ...publicFields,
      portfolios: provider.portfolios.map((project) => withStyle(project, onlyCategory(provider.services))),
      // Explicitly separate from verificationStatus. An admin-granted badge
      // can be present while the normal document verification is not, and
      // vice versa.
      adminVerified,
      ...reputation,
      // Exact home/workshop coordinates and the street address are not part
      // of a public marketplace profile. The map still works at roughly
      // neighbourhood precision (~1 km at two decimal places).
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

  // Contact details are deliberately absent from the public profile. A client
  // receives them only after the provider has accepted a quote and a booking
  // exists; provider-side team members can always read their own contact card.
  async getContactForViewer(id: string, viewerUserId: string) {
    const provider = await this.prisma.provider.findUnique({
      where: { id },
      select: {
        id: true,
        phone: true,
        user: { select: { email: true, phone: true } },
      },
    });
    if (!provider) throw new NotFoundException('Provider not found');

    const isProviderSide = await this.providerContext.userHasAccessToProvider(viewerUserId, id);
    if (!isProviderSide) {
      const clientProfile = await this.prisma.clientProfile.findUnique({
        where: { userId: viewerUserId },
        select: { id: true },
      });
      if (!clientProfile) throw new ForbiddenException('Only clients with an accepted booking can view contact details');

      const booking = await this.prisma.booking.findFirst({
        where: {
          providerId: id,
          clientId: clientProfile.id,
          status: { in: [...BOOKING_CONTACT_VISIBLE_STATUSES] },
        },
        select: { id: true },
      });
      if (!booking) {
        throw new ForbiddenException('Contact details unlock after a booking is accepted');
      }
    }

    return {
      phone: provider.phone ?? provider.user.phone ?? null,
      email: provider.user.email ?? null,
    };
  }

  // Side-by-side comparison (spec §11) — 2 to 3 providers, the fields a
  // client actually weighs against each other: rating, experience,
  // starting price, verification, response time, and computed
  // availability (reuses AvailabilityService, same source of truth as the
  // profile page and search cards).
  async compare(ids: string[]) {
    const unique = Array.from(new Set(ids));
    if (unique.length < 2) throw new BadRequestException('Pick at least 2 providers to compare');
    if (unique.length > 3) throw new BadRequestException('You can compare up to 3 providers at a time');

    const providers = await this.prisma.provider.findMany({
      where: {
        id: { in: unique },
        onboardingStep: 'COMPLETED',
        user: {
          is: {
            accountRestrictions: {
              none: {
                status: 'ACTIVE',
                restrictionType: {
                  in: ['PROVIDER_VISIBILITY_RESTRICTED', 'TEMPORARY_SUSPENSION', 'PERMANENT_SUSPENSION'],
                },
                OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
              },
            },
          },
        },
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
    if (providers.length !== unique.length) throw new NotFoundException('One or more providers were not found');

    const [availabilityById, reputationById] = await Promise.all([
      this.availability.summariesForProviders(unique),
      Promise.all(unique.map(async (id) => [id, await this.reputationMetrics(id)] as const)),
    ]);
    const reputation = new Map(reputationById);

    // Preserve the order the client asked for rather than however
    // Postgres happened to return rows, so the comparison table's column
    // order matches the order providers were added to the tray.
    const byId = new Map((providers as any[]).map((p) => [p.id, p]));
    return unique.map((id) => {
      const p: any = byId.get(id)!;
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

  private async reputationMetrics(providerId: string) {
    const requestWhere = { providerId, status: { not: 'CANCELLED' as const } };
    const [completedJobCount, totalRequests, answeredRequests] = await Promise.all([
      this.prisma.booking.count({ where: { providerId, status: 'COMPLETED' } }),
      this.prisma.serviceRequest.count({ where: requestWhere }),
      this.prisma.serviceRequest.count({
        where: { ...requestWhere, quotes: { some: { providerId } } },
      }),
    ]);

    return {
      completedJobCount,
      responseRateSummary:
        totalRequests > 0
          ? {
              percentage: Math.round((answeredRequests / totalRequests) * 100),
              answeredRequests,
              totalRequests,
            }
          : null,
    };
  }

  async updateProfile(userId: string, dto: UpdateProviderProfileDto) {
    const provider = await this.getByUserId(userId);
    const { phone, ...rest } = dto as any;
    const nextPhone = phone !== undefined ? phone?.trim() || null : undefined;

    const updated = await this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      if (nextPhone !== undefined) {
        if (nextPhone) {
          const existing = await tx.user.findFirst({
            where: { phone: nextPhone, id: { not: userId } },
            select: { id: true },
          });
          if (existing) throw new BadRequestException('Phone number already in use');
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
          // An empty logo means "clear it", not "store an empty string".
          ...(rest.logoUrl !== undefined ? { logoUrl: rest.logoUrl.trim() || null } : {}),
        },
      });

      return updated;
    });

    return updated;
  }

  // Service offerings (with category-specific attributes) now live in
  // their own module — see src/service-offerings — since they outgrew a
  // simple add/remove pair once each offering needed its own price type,
  // duration, and dynamic attribute values.

  // --- Location ---

  async setLocation(userId: string, dto: SetLocationDto) {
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
    // NOTE: a DB trigger (added in the Phase 3 PostGIS migration) keeps
    // `locations.geom` (geography point) in sync with lat/lng automatically.

    return this.prisma.provider.update({
      where: { id: provider.id },
      data: { locationId: location.id },
      include: { location: true },
    });
  }

  // --- Service areas ---

  async addServiceArea(userId: string, dto: AddServiceAreaDto) {
    const provider = await this.getByUserId(userId);
    return this.prisma.serviceArea.create({
      data: { providerId: provider.id, ...dto },
    });
  }

  async removeServiceArea(userId: string, areaId: string) {
    const provider = await this.getByUserId(userId);
    const area = await this.prisma.serviceArea.findUnique({ where: { id: areaId } });
    if (!area || area.providerId !== provider.id) throw new NotFoundException('Not found');
    await this.prisma.serviceArea.delete({ where: { id: areaId } });
    return { success: true };
  }

  // ---------- Onboarding (Provider Type Selection + conditional setup) ----------

  // Lightweight fetch for the onboarding endpoints — none of them need the
  // heavy PUBLIC_PROVIDER_INCLUDE join that getByUserId/getPublicProfile
  // use for rendering a full profile.
  //
  // Every workspace goes through setup, also the second one. The workspace
  // header says which one; without it, a person with several gets an error.
  private async getOwnProviderRow(userId: string) {
    return this.providerContext.resolveForUser(userId);
  }

  // Everything the onboarding UI needs to render the right step and
  // prefill previously-saved answers, so a user can leave and resume later
  // (spec: "Persist onboarding progress so users can leave and resume").
  async getOnboardingState(userId: string) {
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
    if (!provider) throw new NotFoundException('Provider profile not found');
    const review = provider.onboardingStep === 'COMPLETED' ? null : await this.review.latest(provider.id);

    return {
      // Licensed work this profile offers, and what we have for each.
      licences: await this.review.licences(provider, await this.review.offeredCategories(provider.id, undefined, true)),
      // WAITING hides the profile until an admin decides. REJECTED carries the
      // reason, and finishing setup again asks for a new decision.
      review:
        provider.onboardingStep === 'VERIFICATION'
          ? { status: 'WAITING' as const, note: null, sentAt: review?.createdAt ?? null }
          : review?.status === 'REJECTED'
            ? { status: 'REJECTED' as const, note: review.decisionNote, sentAt: review.createdAt }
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
      // So the frontend doesn't re-ask for contact info already collected
      // at registration (spec: "Avoid asking for information already
      // collected during authentication").
      accountPhone: provider.user.phone,
      accountEmail: provider.user.email,
      accountAvatarUrl: provider.user.avatarUrl,
    };
  }

  // Step 1. Idempotent: re-selecting the SAME type never moves the step
  // backward. Selecting a DIFFERENT type after already entering
  // type-specific details (spec: "change their selection before completing
  // onboarding") resets to PROFILE_DETAILS, since fields collected for the
  // old type (e.g. a BUSINESS registrationNumber) don't apply to the new
  // one — nothing is deleted, it's just no longer authoritative until
  // profile_details is redone.
  async selectProviderType(userId: string, dto: SelectProviderTypeDto) {
    const provider = await this.getOwnProviderRow(userId);

    const isFirstSelection = provider.onboardingStep === 'TYPE_SELECTION';
    const isChangingType = !isFirstSelection && provider.providerType !== dto.providerType;
    // Advance past type_selection the first time through; if the user
    // comes back later and picks a DIFFERENT type, drop back to
    // profile_details (the old type's answers no longer apply) rather
    // than staying wherever they'd already gotten to.
    const nextStep: ProviderOnboardingStep =
      isFirstSelection || isChangingType ? 'PROFILE_DETAILS' : provider.onboardingStep;

    // Two writes, one transaction — see applyOnboardingChange for why the
    // workspace row is updated alongside the provider row.
    return this.applyOnboardingChange(provider, {
      providerType: dto.providerType,
      onboardingStep: nextStep,
    }, async (tx) => {
      // The waiting review was about the old type. Finishing setup asks again.
      if (isChangingType) await this.review.withdraw(provider.id, tx);
    });
  }

  // Provider and Workspace each carry an onboarding step and a type, and
  // they are the same facts about the same thing — but they are separate rows
  // that used to be written independently, which let them drift:
  //
  //  - AuthService.register creates the workspace with a hardcoded
  //    INDIVIDUAL type (the real type isn't known until the type-selection
  //    step) and never touches its onboardingStep.
  //  - Each onboarding step advanced only the provider row.
  //
  // So a user who picked TEAM and got as far as profile_details still had a
  // workspace saying INDIVIDUAL / TYPE_SELECTION — which is what the workspace
  // switcher renders. Routing every onboarding write through here keeps both
  // rows identical in one transaction, so they can't half-apply.
  private async applyOnboardingChange(
    provider: { id: string; workspaceId: string },
    data: Prisma.ProviderUpdateInput,
    alongside?: (tx: Prisma.TransactionClient, updated: Provider) => Promise<unknown>,
  ) {
    const workspaceData: Prisma.WorkspaceUpdateInput = {};
    // Provider.providerType is nullable and can also arrive as a Prisma field
    // operation ({ set: ... }); Workspace.type is neither. Only a concrete
    // value is mirrored, so a null/operation never leaks into the workspace.
    const providerType =
      typeof data.providerType === 'string' ? data.providerType : data.providerType?.set ?? undefined;
    if (providerType) workspaceData.type = providerType;
    if (data.onboardingStep) workspaceData.onboardingStep = data.onboardingStep;
    if (data.onboardingCompletedAt) workspaceData.onboardingCompletedAt = data.onboardingCompletedAt;

    return this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const updated = await tx.provider.update({ where: { id: provider.id }, data });
      await tx.workspace.update({ where: { id: provider.workspaceId }, data: workspaceData });
      await alongside?.(tx, updated);
      return updated;
    });
  }

  // Step 2. Requiredness depends on the TYPE ALREADY STORED for this
  // provider — never on anything the client claims about its own type in
  // this same request — so a client can't, say, submit BUSINESS-shaped
  // validation while actually being registered as INDIVIDUAL (spec:
  // "Validate all inputs on the backend, not just the frontend").
  async updateOnboardingProfile(userId: string, dto: UpdateOnboardingProfileDto) {
    const provider = await this.getOwnProviderRow(userId);
    if (!provider.providerType) {
      throw new BadRequestException('Choose a provider type before completing your profile');
    }

    const nextBusinessName = dto.businessName?.trim() ?? provider.businessName;
    if (!nextBusinessName) {
      throw new BadRequestException(
        provider.providerType === 'INDIVIDUAL' ? 'Full name is required' : 'Name is required',
      );
    }
    if (
      (provider.providerType === 'BUSINESS' || provider.providerType === 'AGENCY') &&
      !(dto.representativeName?.trim() ?? provider.representativeName)
    ) {
      throw new BadRequestException('Authorized representative name is required');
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
      ...(shouldAdvance ? { onboardingStep: 'SERVICES_SETUP' as ProviderOnboardingStep } : {}),
    }, async (tx, updated) => {
      // The admin must decide on the details as they are now.
      if (updated.onboardingStep === 'VERIFICATION') {
        await this.review.request(updated, await this.review.offeredCategories(updated.id, tx), tx);
      }
    });
  }

  // Step 3 -> completed, or -> waiting for approval (see
  // provider-review.service.ts for who is approved by hand). Gates what "Prevent incomplete provider profiles
  // from being published publicly" actually means: a location and at
  // least one active, sellable offering. Verification is deliberately NOT
  // required here — it's an independent, ongoing workflow (the existing
  // verification module), not a gate on finishing onboarding.
  async completeOnboarding(userId: string) {
    const provider = await this.getOwnProviderRow(userId);
    if (!provider.providerType) {
      throw new BadRequestException('Choose a provider type before finishing setup');
    }
    if (provider.onboardingStep === 'COMPLETED') {
      return provider; // idempotent
    }
    if (!provider.locationId) {
      throw new BadRequestException('Set your service location before finishing setup');
    }
    const offeringCount = await this.prisma.serviceOffering.count({
      where: { providerId: provider.id, isActive: true },
    });
    if (offeringCount === 0) {
      throw new BadRequestException('Add at least one service before finishing setup');
    }

    if (REVIEWED_TYPES.includes(provider.providerType)) {
      if (!provider.representativeName?.trim()) {
        throw new BadRequestException('Authorized representative name is required');
      }
      if (!provider.registrationNumber?.trim()) {
        throw new BadRequestException('Enter your business registration number (TIN) before finishing setup');
      }
    }

    const categories = await this.review.offeredCategories(provider.id);
    if ((await this.review.missingLicences(provider, categories)).length) {
      throw new BadRequestException('Add your permit for electrical work, then finish setup.');
    }
    if (await this.review.isNeeded(provider, provider.providerType, categories)) {
      return this.applyOnboardingChange(provider, { onboardingStep: 'VERIFICATION' }, (tx, updated) =>
        this.review.request(updated, categories, tx),
      );
    }

    return this.applyOnboardingChange(
      provider,
      { onboardingStep: 'COMPLETED', onboardingCompletedAt: new Date() },
      (tx) => this.review.withdraw(provider.id, tx),
    );
  }

  // --- Team roster (TEAM members / AGENCY-managed providers) ---

  async listTeamMembers(userId: string) {
    const provider = await this.getOwnProviderRow(userId);
    return this.prisma.providerTeamMember.findMany({
      where: { providerId: provider.id },
      orderBy: { createdAt: 'asc' },
    });
  }

  async addTeamMember(userId: string, dto: AddTeamMemberDto) {
    const provider = await this.getOwnProviderRow(userId);
    if (!provider.providerType || !TYPES_WITH_TEAM_ROSTER.includes(provider.providerType)) {
      throw new BadRequestException('Only team and agency profiles can add team members');
    }
    if (!dto.name && !dto.email && !dto.phone) {
      throw new BadRequestException('Provide at least a name, email, or phone number for this team member');
    }
    if (provider.providerType === 'AGENCY' && this.subscriptions) {
      const used = await this.prisma.providerTeamMember.count({ where: { providerId: provider.id, declinedAt: null } });
      await this.subscriptions.assertWithinLimit(provider.id, 'max_managed_providers', used);
    }
    return this.prisma.providerTeamMember.create({
      data: { providerId: provider.id, ...dto },
    });
  }

  async removeTeamMember(userId: string, memberId: string) {
    const provider = await this.getOwnProviderRow(userId);
    const member = await this.prisma.providerTeamMember.findUnique({ where: { id: memberId } });
    if (!member || member.providerId !== provider.id) throw new NotFoundException('Team member not found');
    if (member.linkedProviderId) {
      throw new BadRequestException('Remove this provider on the Managed providers page, so open jobs are checked first');
    }
    await this.prisma.providerTeamMember.delete({ where: { id: memberId } });
    return { success: true };
  }

}
