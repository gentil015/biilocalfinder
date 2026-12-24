import { BadRequestException, ConflictException, ForbiddenException, Inject, Injectable, Logger, NotFoundException, Optional } from '@nestjs/common';
import { Prisma, Provider } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditLogService } from '../common/services/audit-log.service';
import { NotificationsService } from '../notifications/notifications.service';
import { EMAIL_SENDER, EmailSender } from '../notifications/channels/email-sender';
import { agencyInviteEmail } from '../auth/auth-email-templates';
import { SubscriptionsService } from '../subscriptions/subscriptions.service';
import { BusinessToolsService } from './business-tools.service';
import { AnswerDto, ManagedProviderDto, PassJobDto } from './dto/business.dto';

const OPEN = ['PENDING', 'ACCEPTED'] as const;
const PASSABLE = ['ACCEPTED', 'CONFIRMED', 'IN_PROGRESS'];

/**
 * An agency and the providers it manages.
 *
 * The client's agreement always stays with the agency. The provider sees the
 * job and their own share, never the price the client pays; and never the
 * client's phone or email, because the client did not share those with them.
 */
@Injectable()
export class AgencyService {
  private readonly logger = new Logger(AgencyService.name);

  constructor(
    private prisma: PrismaService,
    private tools: BusinessToolsService,
    private subscriptions: SubscriptionsService,
    private notifications: NotificationsService,
    private auditLog: AuditLogService,
    @Optional() @Inject(EMAIL_SENDER) private emailSender?: EmailSender,
  ) {}

  private async agencyFor(workspaceId: string): Promise<Provider> {
    const provider = await this.tools.providerFor(workspaceId);
    if (provider.providerType !== 'AGENCY') throw new ForbiddenException('Only an agency can do this');
    return provider;
  }

  // --- Agency side: the list of providers ---

  async managedProviders(workspaceId: string) {
    const agency = await this.agencyFor(workspaceId);
    const { rules } = await this.subscriptions.rulesFor(agency.id);
    const showResults = rules.some((rule) => rule.key === 'performance' && rule.allowed);
    const [rows, jobs] = await Promise.all([
      this.prisma.providerTeamMember.findMany({
        where: { providerId: agency.id },
        include: { linkedProvider: { select: { id: true, businessName: true, verificationStatus: true, availabilityStatus: true } } },
        orderBy: { createdAt: 'asc' },
      }),
      this.prisma.jobDelegation.findMany({
        where: { agencyId: agency.id },
        select: {
          providerId: true, status: true, finishedAt: true,
          booking: { select: { scheduledAt: true, status: true, review: { select: { rating: true } } } },
        },
        orderBy: { createdAt: 'desc' },
        take: 2000,
      }),
    ]);
    return {
      showResults,
      items: rows.map((row) => {
        const mine = jobs.filter((job) => job.providerId === row.linkedProviderId);
        const answered = mine.filter((job) => job.status === 'ACCEPTED' || job.status === 'DECLINED');
        const finished = mine.filter((job) => job.status === 'ACCEPTED' && job.finishedAt);
        const dated = finished.filter((job) => job.booking.scheduledAt);
        const ratings = mine.flatMap((job) => (job.status === 'ACCEPTED' && job.booking.review ? [job.booking.review.rating] : []));
        const share = (part: number, all: number) => (all ? Math.round((part / all) * 100) : null);
        return {
          id: row.id,
          name: row.linkedProvider?.businessName ?? row.name ?? row.email ?? row.phone,
          email: row.email,
          phone: row.phone,
          state: row.linkedProvider ? ('CONNECTED' as const) : row.declinedAt ? ('DECLINED' as const) : row.email ? ('INVITED' as const) : ('NO_EMAIL' as const),
          provider: row.linkedProvider,
          openJobs: mine.filter((job) => (OPEN as readonly string[]).includes(job.status) && !job.finishedAt && !['COMPLETED', 'CANCELLED'].includes(job.booking.status)).length,
          results: showResults
            ? {
                passed: mine.length,
                acceptedPercent: share(answered.filter((job) => job.status === 'ACCEPTED').length, answered.length),
                finished: finished.length,
                // Finished within a day of the planned date counts as on time.
                onTimePercent: share(
                  dated.filter((job) => job.finishedAt!.getTime() <= job.booking.scheduledAt!.getTime() + 24 * 60 * 60 * 1000).length,
                  dated.length,
                ),
                rating: ratings.length ? Math.round((ratings.reduce((a, b) => a + b, 0) / ratings.length) * 10) / 10 : null,
              }
            : null,
        };
      }),
    };
  }

  async invite(workspaceId: string, dto: ManagedProviderDto, actorId: string) {
    const agency = await this.agencyFor(workspaceId);
    const email = dto.email.trim().toLowerCase();
    const existing = await this.prisma.providerTeamMember.findFirst({
      where: { providerId: agency.id, email: { equals: email, mode: 'insensitive' } },
    });
    if (existing?.linkedProviderId) throw new ConflictException('This provider already works with you');
    if (!existing || existing.declinedAt) {
      const used = await this.prisma.providerTeamMember.count({ where: { providerId: agency.id, declinedAt: null } });
      await this.subscriptions.assertWithinLimit(agency.id, 'max_managed_providers', used);
    }
    const data = { name: dto.name?.trim() || existing?.name || null, email, phone: dto.phone?.trim() || existing?.phone || null, declinedAt: null };
    const row = existing
      ? await this.prisma.providerTeamMember.update({ where: { id: existing.id }, data })
      : await this.prisma.providerTeamMember.create({ data: { providerId: agency.id, ...data } });
    await this.auditLog.log(actorId, 'AGENCY_PROVIDER_INVITED', 'Workspace', workspaceId, { managedProviderId: row.id });
    return { id: row.id, emailSent: await this.sendInvitation(agency, email) };
  }

  /** Tells the provider in the app when they have an account, and by email either way. */
  private async sendInvitation(agency: Provider, email: string): Promise<boolean> {
    const user = await this.prisma.user.findUnique({
      where: { email },
      select: { id: true, workspaceMemberships: { where: { role: 'OWNER', status: 'ACTIVE' }, select: { workspaceId: true }, take: 1 } },
    });
    if (user) {
      await this.notifications.notify({
        userId: user.id,
        type: 'AGENCY_INVITATION',
        title: 'An agency wants to work with you',
        body: `${agency.businessName} wants to send you jobs. Open to accept or say no.`,
        data: { agencyName: agency.businessName, workspaceId: user.workspaceMemberships[0]?.workspaceId ?? null },
      });
    }
    if (!this.emailSender) return false;
    try {
      await this.emailSender.send(agencyInviteEmail(email, agency.businessName));
      return true;
    } catch (error) {
      this.logger.error(`Agency invitation email failed: ${(error as Error).message}`);
      return false;
    }
  }

  async removeManaged(workspaceId: string, id: string, actorId: string) {
    const agency = await this.agencyFor(workspaceId);
    const row = await this.prisma.providerTeamMember.findFirst({ where: { id, providerId: agency.id } });
    if (!row) throw new NotFoundException('Provider not found');
    if (row.linkedProviderId) await this.assertNoOpenJobs(agency.id, row.linkedProviderId);
    await this.prisma.providerTeamMember.delete({ where: { id } });
    await this.auditLog.log(actorId, 'AGENCY_PROVIDER_REMOVED', 'Workspace', workspaceId, { managedProviderId: id });
    return { success: true };
  }

  private async assertNoOpenJobs(agencyId: string, providerId: string) {
    const open = await this.prisma.jobDelegation.count({
      where: { agencyId, providerId, status: { in: [...OPEN] }, finishedAt: null, booking: { status: { notIn: ['COMPLETED', 'CANCELLED'] } } },
    });
    if (open) throw new BadRequestException('There are still open jobs between you. Finish them or take them back first.');
  }

  // --- Agency side: passing one job on ---

  async passed(workspaceId: string, bookingId: string) {
    const agency = await this.agencyFor(workspaceId);
    const rows = await this.prisma.jobDelegation.findMany({
      where: { agencyId: agency.id, bookingId },
      include: { provider: { select: { id: true, businessName: true, phone: true } } },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((row) => ({ ...row, providerShare: row.providerShare === null ? null : Number(row.providerShare) }));
  }

  async passJob(workspaceId: string, bookingId: string, dto: PassJobDto, actorId: string) {
    const agency = await this.agencyFor(workspaceId);
    const [booking, managed] = await Promise.all([
      this.prisma.booking.findFirst({
        where: { id: bookingId, providerId: agency.id },
        include: { serviceRequest: { select: { title: true } } },
      }),
      this.prisma.providerTeamMember.findFirst({
        where: { id: dto.managedProviderId, providerId: agency.id },
        include: { linkedProvider: { include: { user: { select: { id: true, status: true } } } } },
      }),
    ]);
    if (!booking) throw new NotFoundException('Booking not found');
    if (!PASSABLE.includes(booking.status)) throw new BadRequestException('Only an agreed job that is not finished can be passed on');
    const target = managed?.linkedProvider;
    if (!target) throw new BadRequestException('This provider has not accepted your invitation yet');
    if (target.user.status !== 'ACTIVE') throw new BadRequestException('This provider cannot take jobs right now');
    if (dto.providerShare !== undefined && dto.providerShare > Number(booking.agreedPrice)) {
      throw new BadRequestException('The provider share cannot be more than the price the client pays');
    }
    await this.subscriptions.assertWithinLimit(agency.id, 'jobs_passed_per_month', await this.tools.jobsPassedThisMonth(agency.id));

    let row;
    try {
      row = await this.prisma.jobDelegation.create({
        data: {
          bookingId, agencyId: agency.id, providerId: target.id, createdById: actorId,
          providerShare: dto.providerShare, note: dto.note?.trim() || null,
        },
      });
    } catch (error) {
      // The partial unique index: another open row already exists for this job.
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('This job is already with a provider. Take it back first.');
      }
      throw error;
    }
    await this.auditLog.log(actorId, 'JOB_PASSED_ON', 'Booking', bookingId, { workspaceId, delegationId: row.id, providerId: target.id });
    await this.notifications.notify({
      userId: target.userId,
      type: 'JOB_PASSED_ON',
      title: `New job from ${agency.businessName}`,
      body: `${booking.serviceRequest.title}. Open to accept or say no.`,
      data: { agencyName: agency.businessName, jobTitle: booking.serviceRequest.title, workspaceId: target.workspaceId, delegationId: row.id },
      eventKey: `delegation:${row.id}:created`,
    });
    return { id: row.id };
  }

  async takeBack(workspaceId: string, id: string, actorId: string) {
    const agency = await this.agencyFor(workspaceId);
    const row = await this.prisma.jobDelegation.findFirst({
      where: { id, agencyId: agency.id },
      include: { provider: { select: { userId: true, workspaceId: true } }, booking: { select: { serviceRequest: { select: { title: true } } } } },
    });
    if (!row) throw new NotFoundException('Job not found');
    const { count } = await this.prisma.jobDelegation.updateMany({
      where: { id, status: { in: [...OPEN] }, finishedAt: null },
      data: { status: 'CANCELLED' },
    });
    if (!count) throw new BadRequestException('This job can no longer be taken back');
    await this.auditLog.log(actorId, 'JOB_TAKEN_BACK', 'Booking', row.bookingId, { workspaceId, delegationId: id });
    await this.notifications.notify({
      userId: row.provider.userId,
      type: 'JOB_PASSED_ON_UPDATE',
      title: `${agency.businessName} took back a job`,
      body: `You no longer need to do "${row.booking.serviceRequest.title}".`,
      data: { workspaceId: row.provider.workspaceId, view: 'agency-jobs' },
      eventKey: `delegation:${id}:cancelled`,
    });
    return { success: true };
  }

  async setProviderPaid(workspaceId: string, id: string, paid: boolean, actorId: string) {
    const agency = await this.agencyFor(workspaceId);
    await this.subscriptions.assertFeature(agency.id, 'commissions');
    const { count } = await this.prisma.jobDelegation.updateMany({
      where: { id, agencyId: agency.id, status: 'ACCEPTED' },
      data: { providerPaidAt: paid ? new Date() : null },
    });
    if (!count) throw new NotFoundException('Job not found');
    await this.auditLog.log(actorId, paid ? 'PROVIDER_SHARE_PAID' : 'PROVIDER_SHARE_UNPAID', 'Workspace', workspaceId, { delegationId: id });
    return { success: true };
  }

  // --- Provider side ---

  /** Invitations are matched by the account's own, verified email. */
  private async invitationsFor(userId: string, provider: Provider) {
    if (provider.providerType === 'AGENCY') return { verified: true, rows: [] };
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { email: true, emailVerified: true } });
    // Without this, an account with no email would match list rows with no email.
    if (!user.email) return { verified: false, rows: [] };
    const rows = await this.prisma.providerTeamMember.findMany({
      where: {
        email: { equals: user.email, mode: 'insensitive' },
        linkedProviderId: null,
        declinedAt: null,
        providerId: { not: provider.id },
        provider: { providerType: 'AGENCY' },
      },
      include: { provider: { select: { id: true, businessName: true, verificationStatus: true, userId: true, workspaceId: true } } },
      orderBy: { createdAt: 'desc' },
    });
    return { verified: user.emailVerified, rows };
  }

  async agencyJobs(workspaceId: string, userId: string) {
    const provider = await this.tools.providerFor(workspaceId);
    const [invitations, link, jobs] = await Promise.all([
      this.invitationsFor(userId, provider),
      this.prisma.providerTeamMember.findFirst({
        where: { linkedProviderId: provider.id },
        include: { provider: { select: { id: true, businessName: true, phone: true } } },
      }),
      this.prisma.jobDelegation.findMany({
        where: { providerId: provider.id, status: { not: 'CANCELLED' } },
        include: {
          agency: { select: { businessName: true, phone: true } },
          booking: {
            select: {
              status: true, scheduledAt: true, currency: true,
              client: { select: { user: { select: { firstName: true } } } },
              serviceRequest: {
                select: {
                  title: true, description: true, preferredTime: true, locationNote: true,
                  service: { select: { name: true } },
                  location: { select: { city: true, addressLine: true, latitude: true, longitude: true } },
                },
              },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        take: 100,
      }),
    ]);
    return {
      emailVerified: invitations.verified,
      invitations: invitations.rows.map((row) => ({ id: row.id, agencyName: row.provider.businessName, agencyId: row.provider.id, verified: row.provider.verificationStatus === 'VERIFIED' })),
      agency: link ? { name: link.provider.businessName, phone: link.provider.phone } : null,
      jobs: jobs.map((job) => {
        const request = job.booking.serviceRequest;
        const accepted = job.status === 'ACCEPTED';
        return {
          id: job.id,
          status: job.status,
          bookingStatus: job.booking.status,
          title: request.title,
          service: request.service.name,
          description: request.description,
          note: job.note,
          share: job.providerShare === null ? null : Number(job.providerShare),
          currency: job.booking.currency,
          scheduledAt: job.booking.scheduledAt,
          preferredTime: request.preferredTime,
          city: request.location?.city ?? null,
          // The exact place and the client's first name only once the job is theirs.
          address: accepted ? { line: request.location?.addressLine ?? null, note: request.locationNote, latitude: request.location?.latitude ?? null, longitude: request.location?.longitude ?? null } : null,
          clientFirstName: accepted ? job.booking.client.user.firstName : null,
          agencyName: job.agency.businessName,
          agencyPhone: accepted ? job.agency.phone : null,
          finishedAt: job.finishedAt,
          paidAt: job.providerPaidAt,
          createdAt: job.createdAt,
        };
      }),
    };
  }

  async answerInvitation(workspaceId: string, id: string, accept: boolean, userId: string) {
    const provider = await this.tools.providerFor(workspaceId);
    const { verified, rows } = await this.invitationsFor(userId, provider);
    const row = rows.find((item) => item.id === id);
    if (!row) throw new NotFoundException('This invitation is no longer open');
    // Anyone can sign up with someone else's address, so it must be proven first.
    if (!verified) throw new ForbiddenException('Verify your email address before answering this invitation');
    if (accept) {
      const already = await this.prisma.providerTeamMember.findUnique({ where: { linkedProviderId: provider.id } });
      if (already) throw new ConflictException('You already work with an agency. Leave it before joining another.');
      await this.prisma.providerTeamMember.update({ where: { id }, data: { linkedProviderId: provider.id, status: 'ACTIVE' } });
    } else {
      await this.prisma.providerTeamMember.update({ where: { id }, data: { declinedAt: new Date() } });
    }
    await this.auditLog.log(userId, accept ? 'AGENCY_INVITATION_ACCEPTED' : 'AGENCY_INVITATION_DECLINED', 'Workspace', workspaceId, { agencyId: row.provider.id });
    await this.notifications.notify({
      userId: row.provider.userId,
      type: 'JOB_PASSED_ON_UPDATE',
      title: accept ? `${provider.businessName} joined your agency` : `${provider.businessName} said no`,
      body: accept ? 'You can now pass jobs to them.' : 'They do not want to receive jobs from you.',
      data: { workspaceId: row.provider.workspaceId, view: 'managed-providers' },
    });
    return { success: true };
  }

  async leaveAgency(workspaceId: string, userId: string) {
    const provider = await this.tools.providerFor(workspaceId);
    const link = await this.prisma.providerTeamMember.findUnique({
      where: { linkedProviderId: provider.id },
      include: { provider: { select: { id: true, userId: true, workspaceId: true } } },
    });
    if (!link) throw new NotFoundException('You do not work with an agency');
    await this.assertNoOpenJobs(link.provider.id, provider.id);
    await this.prisma.providerTeamMember.update({ where: { id: link.id }, data: { linkedProviderId: null, status: 'INVITED', declinedAt: new Date() } });
    await this.auditLog.log(userId, 'AGENCY_LEFT', 'Workspace', workspaceId, { agencyId: link.provider.id });
    await this.notifications.notify({
      userId: link.provider.userId,
      type: 'JOB_PASSED_ON_UPDATE',
      title: `${provider.businessName} left your agency`,
      body: 'You can no longer pass jobs to them.',
      data: { workspaceId: link.provider.workspaceId, view: 'managed-providers' },
    });
    return { success: true };
  }

  async answerJob(workspaceId: string, id: string, dto: AnswerDto, userId: string) {
    const { provider, job } = await this.receivedJob(workspaceId, id);
    if (dto.accept && !PASSABLE.includes(job.booking.status)) throw new BadRequestException('This job is no longer open');
    const { count } = await this.prisma.jobDelegation.updateMany({
      where: { id, status: 'PENDING' },
      data: { status: dto.accept ? 'ACCEPTED' : 'DECLINED', respondedAt: new Date(), declineReason: dto.accept ? null : dto.reason?.trim() || null },
    });
    if (!count) throw new BadRequestException('You already answered this job, or the agency took it back');
    await this.auditLog.log(userId, dto.accept ? 'AGENCY_JOB_ACCEPTED' : 'AGENCY_JOB_DECLINED', 'Workspace', workspaceId, { delegationId: id });
    await this.tellAgency(job, id, dto.accept ? 'accepted' : 'declined',
      dto.accept ? `${provider.businessName} accepted the job` : `${provider.businessName} cannot do the job`,
      dto.accept ? job.booking.serviceRequest.title : `${job.booking.serviceRequest.title}. ${dto.reason?.trim() || 'Pass it to someone else.'}`);
    return { success: true };
  }

  async finishJob(workspaceId: string, id: string, userId: string) {
    const { provider, job } = await this.receivedJob(workspaceId, id);
    const { count } = await this.prisma.jobDelegation.updateMany({ where: { id, status: 'ACCEPTED', finishedAt: null }, data: { finishedAt: new Date() } });
    if (!count) throw new BadRequestException('This job is not open any more');
    await this.auditLog.log(userId, 'AGENCY_JOB_FINISHED', 'Workspace', workspaceId, { delegationId: id });
    await this.tellAgency(job, id, 'finished', `${provider.businessName} finished the job`, `${job.booking.serviceRequest.title}. Check it, then mark the booking as completed.`);
    return { success: true };
  }

  private async receivedJob(workspaceId: string, id: string) {
    const provider = await this.tools.providerFor(workspaceId);
    const job = await this.prisma.jobDelegation.findFirst({
      where: { id, providerId: provider.id },
      include: {
        agency: { select: { userId: true } },
        booking: { select: { id: true, status: true, serviceRequest: { select: { title: true } } } },
      },
    });
    if (!job) throw new NotFoundException('Job not found');
    return { provider, job };
  }

  private tellAgency(job: { agency: { userId: string }; booking: { id: string } }, id: string, event: string, title: string, body: string) {
    return this.notifications.notify({
      userId: job.agency.userId,
      type: 'JOB_PASSED_ON_UPDATE',
      title,
      body,
      data: { bookingId: job.booking.id },
      eventKey: `delegation:${id}:${event}`,
    });
  }
}
