import { EngagementSweepProcessor } from './engagement-sweep.processor';

describe('EngagementSweepProcessor targeting', () => {
  const campaign = {
    key: 'weekly_discovery',
    frequencyDays: 7,
    titleTemplate: {},
    bodyTemplate: {},
    targetingRules: { minInterestScore: 3, maxRecipients: 20 },
  };

  function build() {
    const prisma: any = {
      userPreference: { findMany: jest.fn().mockResolvedValue([{ userId: 'client-1' }]) },
      user: { findMany: jest.fn().mockResolvedValue([{ id: 'client-1', locale: 'en' }]) },
      notification: {
        findFirst: jest.fn().mockResolvedValue(null),
        findUnique: jest.fn().mockResolvedValue(null),
        findMany: jest.fn().mockResolvedValue([]),
      },
      $queryRaw: jest.fn().mockResolvedValue([]),
      notificationOutbox: {
        findFirst: jest.fn().mockResolvedValue(null),
        findUnique: jest.fn().mockResolvedValue(null),
        findMany: jest.fn().mockResolvedValue([]),
      },
      userInterest: {
        findMany: jest.fn().mockResolvedValue([{ serviceId: 'service-1', categoryId: 'category-1' }]),
      },
      serviceOffering: {
        findMany: jest.fn().mockResolvedValue([
          { id: 'offer-1', service: { name: 'Plumbing' }, provider: { id: 'provider-1' } },
        ]),
      },
      userInteraction: { findMany: jest.fn() },
      provider: { findMany: jest.fn() },
    };
    const notifications: any = {
      notify: jest.fn().mockResolvedValue(undefined),
      getEffectivePreferenceForType: jest.fn().mockResolvedValue({
        mandatory: false,
        inApp: true,
        push: true,
        email: false,
        sms: false,
        whatsapp: false,
      }),
    };
    const campaigns: any = {
      render: jest.fn().mockReturnValue({ title: 'New local options', body: 'A new plumbing provider is available.' }),
      ensureDefaults: jest.fn(),
    };
    const savedSearches: any = { findNewMatches: jest.fn().mockResolvedValue([]) };
    const tasks: any = { register: jest.fn() };
    const goals: any = { goal: jest.fn().mockResolvedValue({ step: 'photos', left: 2, total: 3 }) };
    const processor = new EngagementSweepProcessor(prisma, notifications, campaigns, savedSearches, tasks, goals);
    return { processor, prisma, notifications, campaigns };
  }

  it('sends weekly discoveries only from the recipient’s interests and available new offers', async () => {
    const { processor, notifications, campaigns } = build();

    const sent = await (processor as any).weeklyDiscovery(campaign, new Date());

    expect(sent).toBe(1);
    expect(campaigns.render).toHaveBeenCalledWith(campaign, 'en', expect.objectContaining({ count: 1, serviceNames: 'Plumbing' }));
    expect(notifications.notify).toHaveBeenCalledWith(expect.objectContaining({
      userId: 'client-1',
      type: 'SERVICE_DISCOVERY_SUMMARY',
      campaignKey: 'weekly_discovery',
      data: expect.objectContaining({ offeringIds: ['offer-1'], providerIds: ['provider-1'], screen: 'DISCOVERIES' }),
    }));
  });

  it('does not send a discovery campaign without a relevant interest', async () => {
    const { processor, prisma, notifications } = build();
    prisma.userInterest.findMany.mockResolvedValue([]);

    const sent = await (processor as any).weeklyDiscovery(campaign, new Date());

    expect(sent).toBe(0);
    expect(notifications.notify).not.toHaveBeenCalled();
  });

  it('respects a user who has disabled all discovery channels', async () => {
    const { processor, notifications } = build();
    notifications.getEffectivePreferenceForType.mockResolvedValue({
      mandatory: false,
      inApp: false,
      push: false,
      email: false,
      sms: false,
      whatsapp: false,
    });

    const sent = await (processor as any).weeklyDiscovery(campaign, new Date());

    expect(sent).toBe(0);
    expect(notifications.notify).not.toHaveBeenCalled();
  });

  it('keys inactivity campaigns to the last observed activity', async () => {
    const { processor, notifications } = build();
    const lastActivity = new Date(Date.now() - 10 * 24 * 60 * 60 * 1000);
    const campaignRow = { ...campaign, key: 'inactive_7d' };
    (processor as any).prisma.userInteraction.findMany
      .mockResolvedValueOnce([{ userId: 'client-1', createdAt: lastActivity }])
      .mockResolvedValueOnce([]);

    await (processor as any).inactivity(campaignRow, new Date());

    expect(notifications.notify).toHaveBeenCalledWith(expect.objectContaining({
      type: 'ENGAGEMENT_REENGAGEMENT',
      eventKey: `engagement:inactive_7d:client-1:${lastActivity.toISOString()}`,
    }));
  });

  describe('limits', () => {
    const now = new Date('2026-12-27T08:00:00Z');
    const ago = (hours: number) => ({ createdAt: new Date(now.getTime() - hours * 3_600_000) });
    const welcome = (processor: any) => processor.welcome('client-1', 'BOOK_AGAIN', campaign, now);

    it.each([
      ['nothing sent lately', [], true],
      ['one two days ago', [ago(48)], true],
      ['one this morning', [ago(3)], false],
      ['three this week', [ago(30), ago(80), ago(140)], false],
    ])('%s', async (_name, sent, expected) => {
      const { processor, prisma } = build();
      prisma.$queryRaw.mockResolvedValue(sent);
      expect(await welcome(processor)).toBe(expected);
    });

    it('leaves people alone who opened none of the last four', async () => {
      const { processor, prisma } = build();
      const row = { ...ago(24 * 10), readAt: null, openedAt: null, clickedAt: null, returnedAt: null };
      prisma.notification.findMany.mockResolvedValue([row, row, row, row]);
      expect(await welcome(processor)).toBe(false);
      prisma.notification.findMany.mockResolvedValue([row, row, row, { ...row, clickedAt: now }]);
      expect(await welcome(processor)).toBe(true);
    });
  });

  it('tells a provider who stopped the next step, and leaves them alone after a few times', async () => {
    const { processor, prisma, notifications, campaigns } = build();
    const setup = { ...campaign, key: 'finish_setup', targetingRules: { maxTimes: 4 } };
    const stopped = (onboardingStep: string, services: unknown[] = []) => ({ userId: 'p1', onboardingStep, services, user: { locale: 'rw' } });
    prisma.notificationOutbox.count = jest.fn().mockResolvedValue(0);

    for (const [row, step] of [
      [stopped('TYPE_SELECTION'), 'type'],
      [stopped('PROFILE_DETAILS'), 'details'],
      [stopped('SERVICES_SETUP'), 'service'],
      [stopped('SERVICES_SETUP', [{ id: 's1' }]), 'finish'],
    ] as const) {
      prisma.provider.findMany.mockResolvedValue([row]);
      await (processor as any).finishSetup(setup, new Date());
      expect(notifications.notify).toHaveBeenLastCalledWith(
        expect.objectContaining({ type: 'PROFILE_INCOMPLETE_REMINDER', campaignKey: 'finish_setup', data: { step } }),
      );
    }
    expect(campaigns.render).toHaveBeenLastCalledWith(setup, 'rw', expect.objectContaining({ stepTitle: 'Uri hafi kurangiza' }));

    prisma.notificationOutbox.count.mockResolvedValue(4);
    expect(await (processor as any).finishSetup(setup, new Date())).toBe(0);
  });

  it('tells a provider the most useful missing thing, then the next one', async () => {
    const { processor, prisma, notifications } = build();
    prisma.provider.findMany.mockResolvedValue([
      {
        userId: 'p-user',
        logoUrl: 'x',
        locationId: 'l',
        user: { locale: 'rw', avatarUrl: null },
        services: [{ basePrice: null, _count: { images: 1 } }],
        _count: { availabilities: 0, portfolios: 1, serviceAreas: 1 },
        availabilityStatus: 'AVAILABLE',
        verificationStatus: 'PENDING',
        yearsOfExperience: 3,
        reviewCount: 2,
      },
    ]);
    const tips = { ...campaign, key: 'provider_tips' };
    await (processor as any).providerTips(tips, new Date());
    expect(notifications.notify).toHaveBeenLastCalledWith(expect.objectContaining({ type: 'PROVIDER_TIP', data: { step: 'hours', steps: ['hours', 'price'] } }));

    prisma.notificationOutbox.findMany.mockResolvedValue([{ payload: { data: { step: 'hours' } } }]);
    await (processor as any).providerTips(tips, new Date());
    expect(notifications.notify).toHaveBeenLastCalledWith(expect.objectContaining({ data: { step: 'price', steps: ['hours', 'price'] } }));

    const both = ['hours', 'price', 'hours', 'price'].map((step) => ({ payload: { data: { step } } }));
    prisma.notificationOutbox.findMany.mockResolvedValue(both);
    await (processor as any).providerTips(tips, new Date());
    expect(notifications.notify).toHaveBeenCalledTimes(2);
  });

  it('counts people, not requests, and never the provider itself', async () => {
    const { processor, prisma, notifications } = build();
    const ask = (userId: string) => ({ serviceId: 's1', client: { userId }, service: { name: 'Photography' } });
    prisma.serviceRequest = { findMany: jest.fn().mockResolvedValue([ask('a'), ask('a'), ask('p-user')]) };
    prisma.provider.findMany.mockResolvedValue([{ userId: 'p-user', user: { locale: 'en' }, services: [{ serviceId: 's1' }] }]);
    const demand = { ...campaign, key: 'provider_demand', targetingRules: { minPeople: 2 } };
    expect(await (processor as any).providerDemand(demand, new Date())).toBe(0);
    prisma.serviceRequest.findMany.mockResolvedValue([ask('a'), ask('b'), ask('p-user')]);
    expect(await (processor as any).providerDemand(demand, new Date())).toBe(1);
    expect(notifications.notify).toHaveBeenCalledWith(expect.objectContaining({ data: { count: 2, serviceName: 'Photography' } }));
  });
});
