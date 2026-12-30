import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { MessageKind } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { refreshChatCards } from '../messaging/refresh-cards';
import { MessagingService } from '../messaging/messaging.service';
import { InteractionService } from '../personalization/interactions/interaction.service';
import { ProviderContextService } from '../providers/provider-context.service';
import { WorkspaceContextService } from '../common/workspace/workspace-context.service';
import { BookingStateMachine } from './booking-state-machine';
import { bookingAllowsContact } from './booking-contact';
import { UpdateBookingStatusDto } from './dto/update-booking-status.dto';
import { RescheduleBookingDto } from './dto/reschedule-booking.dto';

const BOOKING_INCLUDE = {
  serviceRequest: { include: { service: true } },
  provider: { select: { id: true, businessName: true } },
  client: { include: { user: { select: { firstName: true, lastName: true } } } },
  assignedMembership: {
    select: {
      id: true,
      userId: true,
      role: true,
      user: { select: { firstName: true, lastName: true, email: true } },
    },
  },
  statusHistory: { orderBy: { createdAt: 'asc' as const } },
  agreement: true,
  quote: { select: { place: true } },
};

@Injectable()
export class BookingsService {
  constructor(
    private prisma: PrismaService,
    private stateMachine: BookingStateMachine,
    private notifications: NotificationsService,
    private messaging: MessagingService,
    private interactions: InteractionService,
    private providerContext: ProviderContextService,
    private workspaceContext?: WorkspaceContextService,
  ) {}

  async findMine(userId: string, role: 'CLIENT' | 'PROVIDER') {
    if (role === 'CLIENT') {
      const clientProfile = await this.prisma.clientProfile.findUnique({ where: { userId } });
      // A provider who has never hired anyone simply has no bookings as a client.
      if (!clientProfile) return [];
      return this.prisma.booking.findMany({
        where: { clientId: clientProfile.id },
        include: BOOKING_INCLUDE,
        orderBy: { createdAt: 'desc' },
        take: 100,
      });
    }

    const providerIds = await this.providerContext.getProviderIdsForUser(userId);
    if (providerIds.length === 0) throw new ForbiddenException('Provider profile not found');
    const active = this.workspaceContext?.getForUser(userId);
    return this.prisma.booking.findMany({
      where: {
        providerId: { in: providerIds },
        ...(active?.role === 'MEMBER' ? { assignedMembershipId: active.membershipId } : {}),
      },
      include: BOOKING_INCLUDE,
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  async findOne(id: string, userId: string) {
    const booking = await this.prisma.booking.findUnique({ where: { id }, include: BOOKING_INCLUDE });
    if (!booking) throw new NotFoundException('Booking not found');
    const { role } = await this.assertParticipant(booking, userId);
    const contact = bookingAllowsContact(booking.status)
      ? await this.contactForBooking(booking, role)
      : null;
    // The client should know who will come. Only the name: the share the agency
    // pays is between the agency and the provider.
    const passed = await this.prisma.jobDelegation.findFirst({
      where: { bookingId: id, status: 'ACCEPTED' },
      select: { provider: { select: { id: true, businessName: true, verificationStatus: true } } },
    });
    // The regular booking this job belongs to, or the last one that started from it.
    const regular = await this.prisma.regularBooking.findFirst({
      where: booking.regularId ? { id: booking.regularId } : { firstBookingId: id },
      select: { id: true, every: true, status: true, startAt: true, nextAt: true, price: true, currency: true, firstBookingId: true },
      orderBy: { createdAt: 'desc' },
    });
    // The provider's own planning is not the client's business.
    const { branchId, expectedMinutes, clientPaidAt, ...shared } = booking;
    return {
      ...shared,
      ...(role === 'PROVIDER' ? { branchId, expectedMinutes, clientPaidAt } : {}),
      viewerRole: role,
      contact,
      doneBy: passed?.provider ?? null,
      regular,
    };
  }

  async reschedule(id: string, userId: string, dto: RescheduleBookingDto) {
    const booking = await this.prisma.booking.findUnique({ where: { id }, include: { serviceRequest: { select: { title: true, service: { select: { name: true } } } } } });
    if (!booking) throw new NotFoundException('Booking not found');
    const { role } = await this.assertParticipant(booking, userId);
    if (!['REQUESTED', 'CONFIRMED'].includes(booking.status)) {
      throw new BadRequestException('Only requested or confirmed bookings can be rescheduled');
    }
    const scheduledAt = new Date(dto.scheduledAt);
    if (Number.isNaN(scheduledAt.getTime())) throw new BadRequestException('Invalid scheduled date');
    if (scheduledAt.getTime() < Date.now() - 5 * 60 * 1000) throw new BadRequestException('Scheduled time must be in the future');

    const updated = await this.prisma.$transaction(async (tx) => {
      const b = await tx.booking.update({
        where: { id },
        data: {
          scheduledAt,
          // Reset reminder markers so new time gets fresh reminders.
          reminder24hSentAt: null,
          reminder2hSentAt: null,
          reminder30mSentAt: null,
          reminderSentAt: null,
          onTheWayAt: null,
          arriveBy: null,
          arrivedAt: null,
        },
      });
      await tx.bookingStatusHistory.create({
        data: {
          bookingId: id,
          fromStatus: booking.status,
          toStatus: booking.status,
          note: dto.note ? `Rescheduled: ${dto.note}` : 'Rescheduled',
        },
      });
      if (dto.preferredTime || dto.note) {
        await tx.serviceRequest.update({
          where: { id: booking.serviceRequestId },
          data: {
            preferredDate: scheduledAt,
            ...(dto.preferredTime ? { preferredTime: dto.preferredTime } : {}),
          },
        }).catch(() => undefined);
      }
      await refreshChatCards(tx, booking.serviceRequestId);
      return b;
    });

    const [client, provider] = await Promise.all([
      this.prisma.clientProfile.findUniqueOrThrow({ where: { id: booking.clientId }, include: { user: { select: { firstName: true, lastName: true } } } }),
      this.prisma.provider.findUniqueOrThrow({ where: { id: booking.providerId } }),
    ]);
    const otherUserId = role === 'CLIENT' ? provider.userId : client.userId;
    const service = booking.serviceRequest?.service?.name ?? booking.serviceRequest?.title ?? 'your booking';
    const when = scheduledAt.toLocaleString('en-RW', { timeZone: 'Africa/Kigali' });

    await this.notifications.notify({
      userId: otherUserId,
      type: 'BOOKING_RESCHEDULED',
      title: 'Booking rescheduled',
      body: `Your ${service} booking was rescheduled to ${when}.${dto.note ? ` Note: ${dto.note}` : ''}`,
      data: { bookingId: id, scheduledAt: scheduledAt.toISOString(), note: dto.note ?? null, previousScheduledAt: booking.scheduledAt?.toISOString() ?? null },
      eventKey: `booking:${id}:rescheduled:${scheduledAt.toISOString()}`,
      dedupeKey: `booking:${id}:rescheduled:${scheduledAt.toISOString()}`,
    });
    await this.tellPassedOnProvider(id, 'A job moved to another time', `"${service}" is now on ${when}.`, scheduledAt.toISOString());
    return updated;
  }

  /** The provider's own word, not a position: we never follow a phone. Pressing again changes the time. */
  async onTheWay(id: string, userId: string, minutes: number) {
    const booking = await this.travelling(id, userId);
    if (booking.arrivedAt) throw new BadRequestException('You already said that you arrived');
    const now = new Date();
    // The same press twice must not send two messages.
    const claimed = await this.prisma.booking.updateMany({
      where: { id, status: 'CONFIRMED', arrivedAt: null, OR: [{ onTheWayAt: null }, { onTheWayAt: { lt: new Date(now.getTime() - 60_000) } }] },
      data: { onTheWayAt: now, arriveBy: new Date(now.getTime() + minutes * 60_000) },
    });
    if (!claimed.count) throw new BadRequestException('You just told the client. Wait a minute to change the time.');
    const arriveBy = new Date(now.getTime() + minutes * 60_000);
    const arriveTime = arriveBy.toLocaleTimeString('en-GB', { timeZone: 'Africa/Kigali', hour: '2-digit', minute: '2-digit' });
    const { businessName } = booking.provider;
    await this.notifications.notify({
      userId: booking.client.userId,
      type: 'BOOKING_ON_THE_WAY',
      title: `${businessName} is on the way`,
      body: `They should be there at about ${arriveTime}.`,
      data: { bookingId: id, providerName: businessName, arriveTime },
      eventKey: `booking:${id}:on-the-way:${now.toISOString()}`,
    });
    return { onTheWayAt: now, arriveBy };
  }

  async arrived(id: string, userId: string) {
    const booking = await this.travelling(id, userId);
    const now = new Date();
    const claimed = await this.prisma.booking.updateMany({ where: { id, status: 'CONFIRMED', arrivedAt: null }, data: { arrivedAt: now } });
    if (claimed.count) {
      const { businessName } = booking.provider;
      await this.notifications.notify({
        userId: booking.client.userId,
        type: 'BOOKING_ARRIVED',
        title: `${businessName} has arrived`,
        body: 'They are at the place of the job.',
        data: { bookingId: id, providerName: businessName },
        eventKey: `booking:${id}:arrived:${now.toISOString()}`,
      });
    }
    return { arrivedAt: booking.arrivedAt ?? now };
  }

  private async travelling(id: string, userId: string) {
    const booking = await this.prisma.booking.findUnique({
      where: { id },
      include: { provider: { select: { businessName: true } }, client: { select: { userId: true } } },
    });
    if (!booking) throw new NotFoundException('Booking not found');
    const { role } = await this.assertParticipant(booking, userId);
    if (role !== 'PROVIDER') throw new ForbiddenException('Only the provider can say this');
    if (booking.status !== 'CONFIRMED') throw new BadRequestException('This works for a confirmed job that has not started');
    return booking;
  }

  /** A job passed on by an agency: its provider hears about changes too. */
  private async tellPassedOnProvider(bookingId: string, title: string, body: string, event: string) {
    const open = await this.prisma.jobDelegation.findFirst({
      where: { bookingId, status: { in: ['PENDING', 'ACCEPTED'] } },
      select: { id: true, provider: { select: { userId: true, workspaceId: true } } },
    });
    if (!open) return;
    await this.notifications.notify({
      userId: open.provider.userId,
      type: 'JOB_PASSED_ON_UPDATE',
      title,
      body,
      data: { workspaceId: open.provider.workspaceId, view: 'agency-jobs' },
      eventKey: `delegation:${open.id}:${event}`,
    });
  }

  /** `quiet`: the caller tells the other side itself. */
  async updateStatus(id: string, userId: string, dto: UpdateBookingStatusDto, { quiet = false } = {}) {
    const booking = await this.prisma.booking.findUnique({ where: { id } });
    if (!booking) throw new NotFoundException('Booking not found');
    const { role } = await this.assertParticipant(booking, userId);

    if (!this.stateMachine.canTransition(booking.status, dto.status)) {
      throw new BadRequestException(`Cannot move a booking from ${booking.status} to ${dto.status}`);
    }
    if (!this.stateMachine.actorAllowed(booking.status, dto.status, role)) {
      throw new ForbiddenException(`A ${role.toLowerCase()} cannot perform this transition`);
    }

    const extra: Record<string, unknown> = {};
    if (dto.status === 'COMPLETED') extra.completedAt = new Date();
    if (dto.status === 'CANCELLED') extra.cancelledAt = new Date();
    // Cancel/complete invalidates pending reminder windows.
    if (dto.status === 'CANCELLED' || dto.status === 'COMPLETED') {
      extra.reminder24hSentAt = null;
      extra.reminder2hSentAt = null;
      extra.reminder30mSentAt = null;
      extra.pendingResponseReminderSentAt = null;
    }

    const [updated] = await this.prisma.$transaction([
      this.prisma.booking.update({ where: { id }, data: { status: dto.status, ...extra } }),
      this.prisma.bookingStatusHistory.create({
        data: { bookingId: id, fromStatus: booking.status, toStatus: dto.status, note: dto.note },
      }),
    ]);

    const [client, provider] = await Promise.all([
      this.prisma.clientProfile.findUniqueOrThrow({
        where: { id: booking.clientId },
        include: { user: { select: { firstName: true, lastName: true } } },
      }),
      this.prisma.provider.findUniqueOrThrow({ where: { id: booking.providerId } }),
    ]);
    const otherUserId = role === 'CLIENT' ? provider.userId : client.userId;
    const serviceName = await this.serviceName(booking.serviceRequestId);
    const statusLabel = BOOKING_STATUS_LABELS[dto.status] ?? dto.status.toLowerCase();
    const type =
      dto.status === 'COMPLETED'
        ? 'BOOKING_COMPLETED'
        : dto.status === 'CANCELLED'
          ? 'BOOKING_CANCELLED'
          : dto.status === 'IN_PROGRESS'
            ? 'BOOKING_STARTED'
            : 'BOOKING_UPDATED';
    const title =
      dto.status === 'COMPLETED'
        ? 'Booking completed'
        : dto.status === 'CANCELLED'
          ? 'Booking cancelled'
          : dto.status === 'IN_PROGRESS'
            ? 'Booking started'
            : `Booking ${statusLabel}`;
    const counterpart = counterpartName(role, provider.businessName, client);
    const body =
      dto.status === 'COMPLETED'
        ? `Your booking for ${serviceName} with ${counterpart} has been marked complete.`
        : dto.status === 'CANCELLED'
          ? `Your booking for ${serviceName} with ${counterpart} has been cancelled.`
          : `Your booking for ${serviceName} with ${counterpart} is now ${statusLabel}.`;
    const data: Record<string, unknown> = {
      bookingId: id,
      fromStatus: booking.status,
      toStatus: dto.status,
    };
    if (dto.status === 'CANCELLED') {
      if (dto.note) data.note = dto.note;
      if (updated.cancelledAt) data.cancelledAt = updated.cancelledAt;
    }
    if (!quiet) await this.notifications.notify({
      userId: otherUserId,
      type,
      title,
      body,
      data,
      eventKey: `booking:${id}:status:${dto.status}:${updated.updatedAt.toISOString()}`,
      dedupeKey: `booking-status:${id}:${dto.status}:${updated.updatedAt.toISOString()}`,
    });

    if (dto.status === 'CONFIRMED') {
      await this.messaging.createConversationEvent({
        requestId: booking.serviceRequestId,
        providerId: booking.providerId,
        senderId: userId,
        kind: MessageKind.BOOKING_CONFIRMED,
        quoteId: booking.quoteId,
        ...(booking.agreementId ? { agreementId: booking.agreementId } : {}),
        body: null,
      });
    } else {
      await refreshChatCards(this.prisma, booking.serviceRequestId);
    }

    if (dto.status === 'CANCELLED') {
      await this.tellPassedOnProvider(id, 'A job was cancelled', `You no longer need to do "${serviceName}".`, 'booking-cancelled');
      await this.prisma.jobDelegation.updateMany({
        where: { bookingId: id, status: { in: ['PENDING', 'ACCEPTED'] } },
        data: { status: 'CANCELLED' },
      });
    }

    if (dto.status === 'COMPLETED') {
      await this.interactions.record(client.userId, 'COMPLETE_BOOKING', 'BOOKING', id);
    } else if (dto.status === 'CANCELLED') {
      await this.interactions.record(client.userId, 'CANCEL_BOOKING', 'BOOKING', id);
    }

    return updated;
  }

  private async contactForBooking(
    booking: { providerId: string; clientId: string },
    viewerRole: 'CLIENT' | 'PROVIDER',
  ) {
    if (viewerRole === 'CLIENT') {
      const provider = await this.prisma.provider.findUnique({
        where: { id: booking.providerId },
        select: {
          phone: true,
          user: { select: { email: true, phone: true } },
        },
      });
      if (!provider) return null;
      return {
        phone: provider.phone ?? provider.user.phone ?? null,
        email: provider.user.email ?? null,
      };
    }

    const client = await this.prisma.clientProfile.findUnique({
      where: { id: booking.clientId },
      select: { user: { select: { email: true, phone: true } } },
    });
    if (!client) return null;
    return {
      phone: client.user.phone ?? null,
      email: client.user.email ?? null,
    };
  }

  async assertParticipant(
    booking: { clientId: string; providerId: string; assignedMembershipId?: string | null },
    userId: string,
  ): Promise<{ role: 'CLIENT' | 'PROVIDER' }> {
    const clientProfile = await this.prisma.clientProfile.findUnique({ where: { userId } });
    if (clientProfile && booking.clientId === clientProfile.id) return { role: 'CLIENT' };
    if (await this.providerContext.userHasAccessToProvider(userId, booking.providerId)) {
      const active = this.workspaceContext?.getForUser(userId);
      if (active?.role === 'MEMBER' && booking.assignedMembershipId !== active.membershipId) {
        throw new ForbiddenException('This booking is not assigned to you');
      }
      return { role: 'PROVIDER' };
    }
    throw new ForbiddenException('Not authorized for this booking');
  }

  private async serviceName(serviceRequestId: string): Promise<string> {
    const request = await this.prisma.serviceRequest.findUnique({
      where: { id: serviceRequestId },
      select: { service: { select: { name: true } } },
    });
    return request?.service?.name ?? 'your service';
  }
}

// Plain-language labels for the status a booking just moved into, used in the
// notification title/body so the recipient reads "Booking confirmed" rather
// than the raw enum ("CONFIRMED").
const BOOKING_STATUS_LABELS: Record<string, string> = {
  ACCEPTED: 'accepted',
  CONFIRMED: 'confirmed',
  IN_PROGRESS: 'in progress',
  COMPLETED: 'completed',
  CANCELLED: 'cancelled',
};

// Names the party the *recipient* cares about. The actor performed the
// transition, so the recipient is the other side: a client acting means the
// provider is notified (and should see the client's name), and vice versa.
function counterpartName(
  actorRole: 'CLIENT' | 'PROVIDER',
  providerBusinessName: string,
  client: { user: { firstName: string; lastName: string } },
): string {
  if (actorRole === 'CLIENT') return clientName(client);
  return providerBusinessName;
}

function clientName(client: { user: { firstName: string; lastName: string } }): string {
  const name = `${client.user.firstName ?? ''} ${client.user.lastName ?? ''}`.trim();
  return name || 'your client';
}
