import { BadRequestException, Injectable } from '@nestjs/common';
import { WorkspaceMembership } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { SubscriptionsService } from '../subscriptions/subscriptions.service';
import { BusinessToolsService, fullName } from './business-tools.service';
import { kigaliDay, monthRange } from './kigali-time';

const DEFAULT_MINUTES = 120;
const MAX_RANGE_DAYS = 45;
const DAY_MS = 24 * 60 * 60 * 1000;

export interface CalendarJob {
  id: string;
  /** BOOKING: this business's own. AGENCY_JOB: passed on to it by an agency. */
  kind: 'BOOKING' | 'AGENCY_JOB';
  bookingId: string | null;
  title: string;
  status: string;
  startsAt: Date | null;
  /** False when only a day was agreed. */
  timeKnown: boolean;
  minutes: number;
  minutesAreGuess: boolean;
  /** Who does it: a team member, or a managed provider the job was passed to. */
  person: { id: string; name: string } | null;
  branchId: string | null;
  place: string | null;
  clash: boolean;
}

/** Offers carry a day without a time, stored as midnight UTC. Nobody plans a job for 02:00 in Kigali. */
export function hasTime(date: Date | null): boolean {
  return !!date && date.getTime() % (24 * 60 * 60 * 1000) !== 0;
}

/** Marks jobs that overlap another job of the same person. */
export function markClashes(jobs: CalendarJob[]): CalendarJob[] {
  const byPerson = new Map<string, CalendarJob[]>();
  for (const job of jobs) {
    if (!job.person || !job.startsAt) continue;
    // "Some time that day" cannot clash, unless the job takes whole days.
    if (!job.timeKnown && job.minutes < 24 * 60) continue;
    byPerson.set(job.person.id, [...(byPerson.get(job.person.id) ?? []), job]);
  }
  for (const list of byPerson.values()) {
    list.sort((a, b) => a.startsAt!.getTime() - b.startsAt!.getTime());
    let latest: CalendarJob | null = null;
    for (const job of list) {
      const start = job.startsAt!.getTime();
      const latestEnd = latest ? latest.startsAt!.getTime() + latest.minutes * 60_000 : 0;
      if (latest && start < latestEnd) {
        latest.clash = true;
        job.clash = true;
      }
      if (!latest || start + job.minutes * 60_000 > latestEnd) latest = job;
    }
  }
  return jobs;
}

/** A cell that starts like a formula would run in Excel, so it is made plain text. */
export function csvCell(value: unknown): string {
  let text = value === null || value === undefined ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(text) && typeof value !== 'number') text = `'${text}`;
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

@Injectable()
export class PlanningService {
  constructor(
    private prisma: PrismaService,
    private subscriptions: SubscriptionsService,
    private tools: BusinessToolsService,
  ) {}

  async calendar(workspaceId: string, membership: WorkspaceMembership, fromText: string, toText: string) {
    const from = new Date(fromText);
    const to = new Date(toText);
    if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime()) || to <= from || to.getTime() - from.getTime() > MAX_RANGE_DAYS * DAY_MS) {
      throw new BadRequestException('Choose a period of up to 45 days');
    }
    const provider = await this.tools.providerFor(workspaceId);
    await this.subscriptions.assertFeature(provider.id, 'team_calendar');
    const ownOnly = membership.role === 'MEMBER';

    const [bookings, received, members, branches, daysOff] = await Promise.all([
      this.prisma.booking.findMany({
        where: {
          providerId: provider.id,
          status: { not: 'CANCELLED' },
          ...(ownOnly ? { assignedMembershipId: membership.id } : {}),
          OR: [
            // A long job that began earlier can still reach into this period.
            { scheduledAt: { gte: new Date(from.getTime() - 14 * DAY_MS), lt: to } },
            { scheduledAt: null, status: { not: 'COMPLETED' } },
          ],
        },
        include: {
          serviceRequest: { select: { title: true, service: { select: { name: true } }, location: { select: { city: true, addressLine: true } } } },
          assignedMembership: { select: { id: true, user: { select: { firstName: true, lastName: true } } } },
          delegations: {
            where: { status: { in: ['PENDING', 'ACCEPTED'] } },
            select: { status: true, provider: { select: { id: true, businessName: true } } },
          },
        },
        orderBy: { scheduledAt: 'asc' },
        take: 500,
      }),
      ownOnly
        ? []
        : this.prisma.jobDelegation.findMany({
            where: {
              providerId: provider.id,
              status: 'ACCEPTED',
              finishedAt: null,
              booking: { scheduledAt: { gte: new Date(from.getTime() - 14 * DAY_MS), lt: to } },
            },
            include: {
              agency: { select: { businessName: true } },
              booking: { select: { status: true, scheduledAt: true, expectedMinutes: true, serviceRequest: { select: { title: true, location: { select: { city: true } } } } } },
            },
            take: 200,
          }),
      this.prisma.workspaceMembership.findMany({
        where: { workspaceId, status: 'ACTIVE', ...(ownOnly ? { id: membership.id } : {}) },
        select: { id: true, branchId: true, user: { select: { firstName: true, lastName: true } } },
      }),
      this.prisma.branch.findMany({ where: { workspaceId }, select: { id: true, name: true }, orderBy: { name: 'asc' } }),
      this.prisma.availabilityException.findMany({ where: { providerId: provider.id, date: { gte: from, lt: to } } }),
    ]);

    const solo = provider.providerType === 'INDIVIDUAL' ? members[0] : undefined;
    const all: CalendarJob[] = bookings.map((booking) => {
      const passed = booking.delegations.find((item) => item.status === 'ACCEPTED');
      const member = booking.assignedMembership ?? solo;
      return {
        id: booking.id,
        kind: 'BOOKING',
        bookingId: booking.id,
        title: booking.serviceRequest.title || booking.serviceRequest.service.name,
        status: booking.status,
        startsAt: booking.scheduledAt,
        timeKnown: hasTime(booking.scheduledAt),
        minutes: booking.expectedMinutes ?? DEFAULT_MINUTES,
        minutesAreGuess: booking.expectedMinutes === null,
        person: passed
          ? { id: passed.provider.id, name: passed.provider.businessName }
          : member
            ? { id: member.id, name: fullName(member.user) }
            : null,
        branchId: booking.branchId,
        place: booking.serviceRequest.location?.addressLine ?? booking.serviceRequest.location?.city ?? null,
        clash: false,
      };
    });
    for (const job of received) {
      all.push({
        id: job.id,
        kind: 'AGENCY_JOB',
        bookingId: null,
        title: `${job.booking.serviceRequest.title} (${job.agency.businessName})`,
        status: job.booking.status,
        startsAt: job.booking.scheduledAt,
        timeKnown: hasTime(job.booking.scheduledAt),
        minutes: job.booking.expectedMinutes ?? DEFAULT_MINUTES,
        minutesAreGuess: job.booking.expectedMinutes === null,
        person: solo ? { id: solo.id, name: fullName(solo.user) } : null,
        branchId: null,
        place: job.booking.serviceRequest.location?.city ?? null,
        clash: false,
      });
    }
    markClashes(all);
    const reaches = (job: CalendarJob) => job.startsAt! < to && job.startsAt!.getTime() + job.minutes * 60_000 > from.getTime();
    return {
      jobs: all.filter((job) => job.startsAt && reaches(job)).sort((a, b) => a.startsAt!.getTime() - b.startsAt!.getTime()),
      withoutDate: all.filter((job) => !job.startsAt),
      people: members.map((item) => ({ id: item.id, name: fullName(item.user), branchId: item.branchId })),
      branches,
      closedDays: daysOff.filter((day) => !day.isAvailable).map((day) => day.date.toISOString().slice(0, 10)),
    };
  }

  async report(workspaceId: string, month: string) {
    const provider = await this.tools.providerFor(workspaceId);
    await this.subscriptions.assertFeature(provider.id, 'monthly_report');
    const { rules } = await this.subscriptions.rulesFor(provider.id);
    const can = (key: string) => rules.some((rule) => rule.key === key && rule.allowed);
    const { from, to } = this.range(month);
    const inMonth = { gte: from, lt: to };

    const [requests, offers, accepted, cancelled, jobs] = await Promise.all([
      this.prisma.serviceRequest.count({ where: { providerId: provider.id, createdAt: inMonth } }),
      this.prisma.quote.count({ where: { providerId: provider.id, createdAt: inMonth } }),
      this.prisma.quote.count({ where: { providerId: provider.id, createdAt: inMonth, status: 'ACCEPTED' } }),
      this.prisma.booking.count({ where: { providerId: provider.id, cancelledAt: inMonth } }),
      this.finishedJobs(provider.id, from, to),
    ]);
    const rwf = jobs.filter((job) => job.currency === 'RWF');
    const sum = (rows: typeof jobs, pick: (job: (typeof jobs)[number]) => number) => rows.reduce((total, job) => total + pick(job), 0);
    const group = (name: (job: (typeof jobs)[number]) => string | null) => {
      const totals = new Map<string, { name: string; jobs: number; value: number; share: number }>();
      for (const job of rwf) {
        const key = name(job);
        if (!key) continue;
        const row = totals.get(key) ?? { name: key, jobs: 0, value: 0, share: 0 };
        row.jobs += 1;
        row.value += job.price;
        row.share += job.providerShare ?? 0;
        totals.set(key, row);
      }
      return [...totals.values()].sort((a, b) => b.value - a.value);
    };
    const passedOn = rwf.filter((job) => job.providerShare !== null);
    return {
      month,
      requests,
      offers,
      accepted,
      cancelled,
      finished: jobs.length,
      otherCurrencies: jobs.length - rwf.length,
      value: sum(rwf, (job) => job.price),
      paid: sum(rwf.filter((job) => job.paidAt), (job) => job.price),
      waiting: sum(rwf.filter((job) => !job.paidAt), (job) => job.price),
      byService: group((job) => job.service).slice(0, 10),
      byBranch: provider.providerType === 'BUSINESS' ? group((job) => job.branch) : null,
      // null = not in this plan; the page says so instead of showing an empty list.
      byPerson: can('performance') ? group((job) => job.doneBy) : null,
      commission: can('commissions')
        ? {
            clientTotal: sum(passedOn, (job) => job.price),
            providerTotal: sum(passedOn, (job) => job.providerShare ?? 0),
            kept: sum(passedOn, (job) => job.price - (job.providerShare ?? 0)),
            stillToPay: sum(passedOn.filter((job) => !job.providerPaidAt), (job) => job.providerShare ?? 0),
          }
        : null,
      canExport: can('report_export'),
    };
  }

  async reportCsv(workspaceId: string, month: string): Promise<string> {
    const provider = await this.tools.providerFor(workspaceId);
    await this.subscriptions.assertFeature(provider.id, 'report_export');
    const { from, to } = this.range(month);
    const jobs = await this.finishedJobs(provider.id, from, to);
    const agency = provider.providerType === 'AGENCY';
    const header = ['Finished on', 'Job', 'Service', 'Client', 'Done by', 'Branch', 'Price', 'Currency', 'Client paid on', ...(agency ? ['Provider share', 'Provider paid on'] : [])];
    const rows = jobs.map((job) => [
      kigaliDay(job.completedAt), job.title, job.service, job.client, job.doneBy ?? '', job.branch ?? '', job.price, job.currency,
      job.paidAt ? kigaliDay(job.paidAt) : '',
      ...(agency ? [job.providerShare ?? '', job.providerPaidAt ? kigaliDay(job.providerPaidAt) : ''] : []),
    ]);
    // The mark at the start makes Excel read accents correctly.
    return `\uFEFF${[header, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n')}\r\n`;
  }

  private range(month: string) {
    const range = monthRange(month);
    if (!range) throw new BadRequestException('Choose a month, like 2026-12');
    return range;
  }

  private async finishedJobs(providerId: string, from: Date, to: Date) {
    const bookings = await this.prisma.booking.findMany({
      where: { providerId, status: 'COMPLETED', completedAt: { gte: from, lt: to } },
      include: {
        serviceRequest: { select: { title: true, service: { select: { name: true } } } },
        client: { select: { user: { select: { firstName: true, lastName: true } } } },
        assignedMembership: { select: { user: { select: { firstName: true, lastName: true } } } },
        branch: { select: { name: true } },
        delegations: { where: { status: 'ACCEPTED' }, include: { provider: { select: { businessName: true } } } },
      },
      orderBy: { completedAt: 'asc' },
      take: 5000,
    });
    return bookings.map((booking) => {
      const passed = booking.delegations[0];
      return {
        completedAt: booking.completedAt!,
        title: booking.serviceRequest.title,
        service: booking.serviceRequest.service.name,
        client: fullName(booking.client.user),
        doneBy: passed?.provider.businessName ?? (booking.assignedMembership ? fullName(booking.assignedMembership.user) : null),
        branch: booking.branch?.name ?? null,
        price: Number(booking.agreedPrice),
        currency: booking.currency,
        paidAt: booking.clientPaidAt,
        providerShare: passed?.providerShare == null ? null : Number(passed.providerShare),
        providerPaidAt: passed?.providerPaidAt ?? null,
      };
    });
  }
}
