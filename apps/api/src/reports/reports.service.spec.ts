import { ReportsService } from './reports.service';

describe('ReportsService lifecycle', () => {
  let service: ReportsService;
  let prisma: any;
  let audit: any;
  let notifications: any;

  beforeEach(() => {
    prisma = {
      report: {
        count: jest.fn(),
        create: jest.fn((args) => ({ id: 'report-1', status: 'OPEN', ...args.data })),
        findMany: jest.fn(),
      },
      provider: { findUnique: jest.fn().mockResolvedValue({ id: 'provider-1' }) },
      review: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'review-1',
          providerId: 'provider-1',
          provider: { userId: 'owner-1', user: { id: 'owner-1' } },
        }),
      },
    };
    audit = { log: jest.fn().mockResolvedValue(undefined) };
    notifications = { notify: jest.fn().mockResolvedValue(undefined) };
    service = new ReportsService(prisma, audit, notifications);
  });

  it('only treats OPEN and UNDER_REVIEW reports as blocking a new report', async () => {
    prisma.report.count.mockResolvedValue(0);

    await service.create('reporter-1', {
      targetType: 'PROVIDER' as any,
      targetId: 'provider-1',
      category: 'OTHER' as any,
      reason: 'Suspicious listing',
    });

    expect(prisma.report.count).toHaveBeenCalledWith({
      where: {
        reporterId: 'reporter-1',
        targetType: 'PROVIDER',
        targetId: 'provider-1',
        status: { in: ['OPEN', 'UNDER_REVIEW'] },
      },
    });
  });

  it('counts only active reports for a target', async () => {
    prisma.report.count.mockResolvedValue(3);

    await expect(service.openCountByTarget('PROVIDER' as any, 'provider-1')).resolves.toBe(3);
    expect(prisma.report.count).toHaveBeenCalledWith({
      where: { targetType: 'PROVIDER', targetId: 'provider-1', status: { in: ['OPEN', 'UNDER_REVIEW'] } },
    });
  });

  it('returns a reporter their own report history', async () => {
    prisma.report.findMany.mockResolvedValue([]);

    await service.findMine('reporter-1');

    expect(prisma.report.findMany).toHaveBeenCalledWith({
      where: { reporterId: 'reporter-1' },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  });

  it('notifies both the reporter and the review owner when a review is reported', async () => {
    prisma.report.count.mockResolvedValue(0);

    await service.create('reporter-1', {
      targetType: 'REVIEW' as any,
      targetId: 'review-1',
      category: 'FAKE_REVIEW' as any,
      reason: 'Not a real customer',
      details: 'Booking was never completed',
    });

    expect(notifications.notify).toHaveBeenCalledTimes(2);
    expect(notifications.notify).toHaveBeenCalledWith({
      userId: 'reporter-1',
      type: 'REVIEW_REPORTED',
      title: 'Report submitted',
      body: 'Thanks for reporting this review. Our team will review it shortly.',
      data: {
        reportId: 'report-1',
        reviewId: 'review-1',
        reporterId: 'reporter-1',
        category: 'FAKE_REVIEW',
        reason: 'Not a real customer',
        details: 'Booking was never completed',
        status: 'OPEN',
        providerId: 'provider-1',
      },
      dedupeKey: 'review-reported:report-1:reporter-1',
    });
    expect(notifications.notify).toHaveBeenCalledWith({
      userId: 'owner-1',
      type: 'REVIEW_REPORTED',
      title: 'Review reported',
      body: 'A review on your listing was reported (FAKE_REVIEW). Our team will review it shortly.',
      data: {
        reportId: 'report-1',
        reviewId: 'review-1',
        reporterId: 'reporter-1',
        category: 'FAKE_REVIEW',
        reason: 'Not a real customer',
        details: 'Booking was never completed',
        status: 'OPEN',
        providerId: 'provider-1',
      },
      dedupeKey: 'review-reported:report-1:owner-1',
    });
  });

  it('only acknowledges the reporter when the review owner cannot be resolved', async () => {
    prisma.report.count.mockResolvedValue(0);
    prisma.review.findUnique.mockResolvedValue({ id: 'review-1', providerId: 'provider-1', provider: null });

    await service.create('reporter-1', {
      targetType: 'REVIEW' as any,
      targetId: 'review-1',
      category: 'OTHER' as any,
      reason: 'Needs a look',
    });

    expect(notifications.notify).toHaveBeenCalledTimes(1);
    expect(notifications.notify).toHaveBeenCalledWith(expect.objectContaining({ userId: 'reporter-1' }));
  });

  it('does not notify for reports against other target types', async () => {
    prisma.report.count.mockResolvedValue(0);

    await service.create('reporter-1', {
      targetType: 'PROVIDER' as any,
      targetId: 'provider-1',
      category: 'OTHER' as any,
      reason: 'Suspicious listing',
    });

    expect(notifications.notify).not.toHaveBeenCalled();
    expect(prisma.review.findUnique).not.toHaveBeenCalled();
  });
});
