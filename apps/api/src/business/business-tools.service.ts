import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, Provider } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditLogService } from '../common/services/audit-log.service';
import { SubscriptionsService } from '../subscriptions/subscriptions.service';
import { bookingAllowsContact } from '../bookings/booking-contact';
import { BranchDto, CustomerNoteDto, PlanBookingDto, SavedOfferDto } from './dto/business.dto';
import { monthStart } from './kigali-time';

const CUSTOMERS_PER_PAGE = 20;

/** Saved offers, branches, customers and how a booking is planned. */
@Injectable()
export class BusinessToolsService {
  constructor(
    private prisma: PrismaService,
    private subscriptions: SubscriptionsService,
    private auditLog: AuditLogService,
  ) {}

  /** The provider profile behind a workspace the guard already checked. */
  async providerFor(workspaceId: string): Promise<Provider> {
    const provider = await this.prisma.provider.findUnique({ where: { workspaceId } });
    if (!provider) throw new NotFoundException('Provider profile not found');
    return provider;
  }

  /** What this business may do, and how much of it is used. The web shows this; every action checks again. */
  async rules(workspaceId: string) {
    const provider = await this.providerFor(workspaceId);
    const { planName, rules } = await this.subscriptions.rulesFor(provider.id);
    const [people, managed, passed, branches, offers] = await Promise.all([
      this.peopleCount(workspaceId),
      this.prisma.providerTeamMember.count({ where: { providerId: provider.id, declinedAt: null } }),
      this.jobsPassedThisMonth(provider.id),
      this.prisma.branch.count({ where: { workspaceId } }),
      this.prisma.quoteTemplate.count({ where: { providerId: provider.id } }),
    ]);
    const used: Record<string, number> = {
      max_team_members: people,
      max_managed_providers: managed,
      jobs_passed_per_month: passed,
      branches,
      saved_offers: offers,
    };
    return { planName, type: provider.providerType, rules: rules.map((rule) => ({ ...rule, used: used[rule.key] ?? null })) };
  }

  /** People who can log in, plus invitations still waiting: both hold a place. */
  async peopleCount(workspaceId: string): Promise<number> {
    const [active, invited] = await Promise.all([
      this.prisma.workspaceMembership.count({ where: { workspaceId, status: 'ACTIVE' } }),
      this.prisma.workspaceInvitation.count({
        where: { workspaceId, acceptedAt: null, revokedAt: null, expiresAt: { gt: new Date() } },
      }),
    ]);
    return active + invited;
  }

  jobsPassedThisMonth(agencyId: string): Promise<number> {
    // Declined and withdrawn jobs do not use up the month.
    return this.prisma.jobDelegation.count({
      where: { agencyId, status: { in: ['PENDING', 'ACCEPTED'] }, createdAt: { gte: monthStart(new Date()) } },
    });
  }

  // --- Saved offers ---

  async savedOffers(workspaceId: string) {
    const provider = await this.providerFor(workspaceId);
    const rows = await this.prisma.quoteTemplate.findMany({ where: { providerId: provider.id }, orderBy: { name: 'asc' } });
    return rows.map((row) => ({ ...row, price: row.price === null ? null : Number(row.price) }));
  }

  async createOffer(workspaceId: string, dto: SavedOfferDto) {
    const provider = await this.providerFor(workspaceId);
    const used = await this.prisma.quoteTemplate.count({ where: { providerId: provider.id } });
    await this.subscriptions.assertWithinLimit(provider.id, 'saved_offers', used);
    return this.prisma.quoteTemplate.create({ data: { providerId: provider.id, ...offerData(dto) } });
  }

  async updateOffer(workspaceId: string, id: string, dto: SavedOfferDto) {
    const provider = await this.providerFor(workspaceId);
    const { count } = await this.prisma.quoteTemplate.updateMany({ where: { id, providerId: provider.id }, data: offerData(dto) });
    if (!count) throw new NotFoundException('Saved offer not found');
    return this.prisma.quoteTemplate.findUnique({ where: { id } });
  }

  async deleteOffer(workspaceId: string, id: string) {
    const provider = await this.providerFor(workspaceId);
    const { count } = await this.prisma.quoteTemplate.deleteMany({ where: { id, providerId: provider.id } });
    if (!count) throw new NotFoundException('Saved offer not found');
    return { success: true };
  }

  // --- Branches ---

  branches(workspaceId: string) {
    return this.prisma.branch.findMany({
      where: { workspaceId },
      include: { _count: { select: { members: { where: { status: 'ACTIVE' } }, bookings: true } } },
      orderBy: { name: 'asc' },
    });
  }

  async createBranch(workspaceId: string, dto: BranchDto, actorId: string) {
    const provider = await this.providerFor(workspaceId);
    const used = await this.prisma.branch.count({ where: { workspaceId } });
    await this.subscriptions.assertWithinLimit(provider.id, 'branches', used);
    const branch = await this.uniqueName(() => this.prisma.branch.create({ data: { workspaceId, ...branchData(dto) } }));
    await this.auditLog.log(actorId, 'WORKSPACE_BRANCH_ADDED', 'Workspace', workspaceId, { name: branch.name });
    return branch;
  }

  async updateBranch(workspaceId: string, id: string, dto: BranchDto) {
    await this.assertBranch(workspaceId, id);
    return this.uniqueName(() => this.prisma.branch.update({ where: { id }, data: branchData(dto) }));
  }

  /** Bookings and people stay; they just no longer point at this branch. */
  async deleteBranch(workspaceId: string, id: string, actorId: string) {
    const branch = await this.assertBranch(workspaceId, id);
    await this.prisma.branch.delete({ where: { id } });
    await this.auditLog.log(actorId, 'WORKSPACE_BRANCH_REMOVED', 'Workspace', workspaceId, { name: branch.name });
    return { success: true };
  }

  async setMemberBranch(workspaceId: string, membershipId: string, branchId: string | null) {
    if (branchId) await this.assertBranch(workspaceId, branchId);
    const { count } = await this.prisma.workspaceMembership.updateMany({
      where: { id: membershipId, workspaceId, status: 'ACTIVE' },
      data: { branchId },
    });
    if (!count) throw new NotFoundException('This person is not in your team');
    return { success: true };
  }

  private async assertBranch(workspaceId: string, id: string) {
    const branch = await this.prisma.branch.findFirst({ where: { id, workspaceId } });
    if (!branch) throw new NotFoundException('Branch not found');
    return branch;
  }

  private async uniqueName<T>(write: () => Promise<T>): Promise<T> {
    try {
      return await write();
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('You already have a branch with this name');
      }
      throw error;
    }
  }

  // --- Planning one booking ---

  async planBooking(workspaceId: string, bookingId: string, dto: PlanBookingDto, actorId: string) {
    const provider = await this.providerFor(workspaceId);
    const booking = await this.prisma.booking.findFirst({ where: { id: bookingId, providerId: provider.id } });
    if (!booking) throw new NotFoundException('Booking not found');
    if (booking.status === 'CANCELLED') throw new BadRequestException('This booking was cancelled');
    if (dto.branchId) await this.assertBranch(workspaceId, dto.branchId);

    const updated = await this.prisma.booking.update({
      where: { id: bookingId },
      data: {
        branchId: dto.branchId,
        expectedMinutes: dto.expectedMinutes,
        ...(dto.clientPaid === undefined ? {} : { clientPaidAt: dto.clientPaid ? (booking.clientPaidAt ?? new Date()) : null }),
      },
      select: { id: true, branchId: true, expectedMinutes: true, clientPaidAt: true },
    });
    if (dto.clientPaid !== undefined) {
      await this.auditLog.log(actorId, dto.clientPaid ? 'BOOKING_MARKED_PAID' : 'BOOKING_MARKED_UNPAID', 'Booking', bookingId, { workspaceId });
    }
    return updated;
  }

  // --- Customers: everyone who booked this business ---

  async customers(workspaceId: string, search = '', page = 1) {
    const provider = await this.providerFor(workspaceId);
    await this.subscriptions.assertFeature(provider.id, 'customers');
    const term = search.trim().slice(0, 100);
    const where: Prisma.BookingWhereInput = {
      providerId: provider.id,
      ...(term
        ? {
            client: {
              user: {
                OR: [
                  { firstName: { contains: term, mode: 'insensitive' } },
                  { lastName: { contains: term, mode: 'insensitive' } },
                ],
              },
            },
          }
        : {}),
    };
    const skip = (Math.max(1, page) - 1) * CUSTOMERS_PER_PAGE;
    // One extra row says whether another page exists, without a second count.
    const groups = await this.prisma.booking.groupBy({
      by: ['clientId'],
      where,
      _count: { _all: true },
      _max: { createdAt: true },
      orderBy: { _max: { createdAt: 'desc' } },
      skip,
      take: CUSTOMERS_PER_PAGE + 1,
    });
    const shown = groups.slice(0, CUSTOMERS_PER_PAGE);
    const clientIds = shown.map((group) => group.clientId);
    const [clients, done] = await Promise.all([
      this.prisma.clientProfile.findMany({
        where: { id: { in: clientIds } },
        select: { id: true, user: { select: { firstName: true, lastName: true, avatarUrl: true } } },
      }),
      this.prisma.booking.groupBy({
        by: ['clientId'],
        where: { providerId: provider.id, clientId: { in: clientIds }, status: 'COMPLETED', currency: 'RWF' },
        _count: { _all: true },
        _sum: { agreedPrice: true },
      }),
    ]);
    return {
      page: Math.max(1, page),
      hasMore: groups.length > CUSTOMERS_PER_PAGE,
      items: shown.map((group) => {
        const client = clients.find((item) => item.id === group.clientId);
        const finished = done.find((item) => item.clientId === group.clientId);
        return {
          clientId: group.clientId,
          name: fullName(client?.user),
          avatarUrl: client?.user.avatarUrl ?? null,
          bookings: group._count._all,
          finished: finished?._count._all ?? 0,
          totalRwf: Number(finished?._sum.agreedPrice ?? 0),
          lastBookedAt: group._max.createdAt,
        };
      }),
    };
  }

  async customer(workspaceId: string, clientId: string) {
    const provider = await this.providerFor(workspaceId);
    await this.subscriptions.assertFeature(provider.id, 'customers');
    const bookings = await this.prisma.booking.findMany({
      where: { providerId: provider.id, clientId },
      select: {
        id: true, status: true, agreedPrice: true, currency: true, scheduledAt: true, completedAt: true, clientPaidAt: true, createdAt: true,
        serviceRequest: { select: { title: true, service: { select: { name: true } }, conversations: { where: { providerId: provider.id }, select: { id: true } } } },
        review: { select: { rating: true, comment: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    // No booking means this person is not a customer: do not reveal they exist.
    if (!bookings.length) throw new NotFoundException('Customer not found');
    const [client, notes] = await Promise.all([
      this.prisma.clientProfile.findUniqueOrThrow({
        where: { id: clientId },
        select: { user: { select: { firstName: true, lastName: true, avatarUrl: true, phone: true, email: true } } },
      }),
      this.prisma.customerNote.findMany({ where: { providerId: provider.id, clientId }, orderBy: { createdAt: 'desc' }, take: 50 }),
    ]);
    const authors = await this.prisma.user.findMany({
      where: { id: { in: [...new Set(notes.map((note) => note.authorId))] } },
      select: { id: true, firstName: true, lastName: true },
    });
    // Same rule as the booking page: contact details follow an agreed job.
    const mayContact = bookings.some((booking) => bookingAllowsContact(booking.status));
    return {
      clientId,
      name: fullName(client.user),
      avatarUrl: client.user.avatarUrl,
      contact: mayContact ? { phone: client.user.phone, email: client.user.email } : null,
      conversationId: bookings.flatMap((booking) => booking.serviceRequest.conversations)[0]?.id ?? null,
      bookings: bookings.map(({ serviceRequest, agreedPrice, ...booking }) => ({
        ...booking,
        agreedPrice: Number(agreedPrice),
        title: serviceRequest.title || serviceRequest.service.name,
      })),
      notes: notes.map((note) => ({
        id: note.id,
        body: note.body,
        createdAt: note.createdAt,
        author: fullName(authors.find((author) => author.id === note.authorId)),
      })),
    };
  }

  async addNote(workspaceId: string, clientId: string, dto: CustomerNoteDto, authorId: string) {
    const provider = await this.providerFor(workspaceId);
    await this.subscriptions.assertFeature(provider.id, 'customers');
    const known = await this.prisma.booking.findFirst({ where: { providerId: provider.id, clientId }, select: { id: true } });
    if (!known) throw new NotFoundException('Customer not found');
    return this.prisma.customerNote.create({ data: { providerId: provider.id, clientId, authorId, body: dto.body.trim() } });
  }

  /** Always allowed, even after a downgrade: people must be able to remove what they wrote. */
  async deleteNote(workspaceId: string, noteId: string) {
    const provider = await this.providerFor(workspaceId);
    const { count } = await this.prisma.customerNote.deleteMany({ where: { id: noteId, providerId: provider.id } });
    if (!count) throw new NotFoundException('Note not found');
    return { success: true };
  }
}

export function fullName(user?: { firstName: string | null; lastName: string | null } | null): string {
  return [user?.firstName, user?.lastName].filter(Boolean).join(' ').trim() || 'Client';
}

const clean = (value?: string) => value?.trim() || null;

function offerData(dto: SavedOfferDto) {
  return {
    name: dto.name.trim(),
    price: dto.price ?? null,
    estimatedDuration: clean(dto.estimatedDuration),
    description: clean(dto.description),
    materials: clean(dto.materials),
    includedItems: dto.includedItems ?? [],
    excludedItems: dto.excludedItems ?? [],
  };
}

function branchData(dto: BranchDto) {
  return { name: dto.name.trim(), address: clean(dto.address), phone: clean(dto.phone) };
}
