import { NotificationsProcessor, safePushPreviewBody } from './notifications.processor';
import { notificationLink } from './notification-links';

describe('safePushPreviewBody', () => {
  it('omits private message and request details from push previews', () => {
    expect(safePushPreviewBody('NEW_MESSAGE', 'Aline: the gate code is 1234')).toBeUndefined();
    expect(safePushPreviewBody('NEW_SERVICE_REQUEST', 'Aline requested plumbing')).toBeUndefined();
  });

  it('keeps actionable booking reminder copy', () => {
    expect(safePushPreviewBody('BOOKING_REMINDER', 'Your booking is tomorrow')).toBe('Your booking is tomorrow');
  });
});

describe('NotificationsProcessor.dispatchEmail', () => {
  const originalWebUrl = process.env.WEB_URL;
  const originalSmtpHost = process.env.SMTP_HOST;
  const sent: Array<{ to: string; subject: string; body: string; html?: string }> = [];

  beforeEach(() => {
    process.env.WEB_URL = 'https://app.bii.example';
    process.env.SMTP_HOST = 'smtp.example.com';
    sent.length = 0;
  });

  afterEach(() => {
    if (originalWebUrl === undefined) delete process.env.WEB_URL;
    else process.env.WEB_URL = originalWebUrl;
    if (originalSmtpHost === undefined) delete process.env.SMTP_HOST;
    else process.env.SMTP_HOST = originalSmtpHost;
  });

  function build(overrides: { emailVerified?: boolean; firstName?: string } = {}) {
    const user = {
      email: 'recipient@example.com',
      emailVerified: overrides.emailVerified ?? true,
      firstName: overrides.firstName ?? 'Aline',
    };
    const prisma: any = {
      notification: { create: jest.fn() },
      notificationDelivery: { findUnique: jest.fn().mockResolvedValue(null) },
      pushSubscription: { findMany: jest.fn().mockResolvedValue([]) },
      user: { findUnique: jest.fn().mockResolvedValue(user) },
    };
    const registry: any = { emitToRoom: jest.fn() };
    const notifications: any = {
      getEffectivePreferenceForType: jest.fn().mockResolvedValue({ category: 'BOOKINGS', inApp: false, push: false, email: true }),
    };
    const emailSender: any = { send: jest.fn(async (m: any) => void sent.push(m)) };
    const smsSender: any = { isConfigured: jest.fn().mockReturnValue(false), send: jest.fn() };
    const whatsappSender: any = { isConfigured: jest.fn().mockReturnValue(false), send: jest.fn() };
    const processor = new NotificationsProcessor(
      prisma,
      registry,
      notifications,
      { fill: jest.fn(async (_type: string, _user: string, data: any) => data ?? {}) } as any,
      { send: jest.fn(), isConfigured: jest.fn().mockReturnValue(false) } as any,
      emailSender,
      smsSender,
      whatsappSender,
    );
    return { processor, user, prisma };
  }

  it('does not resend a channel that already accepted the event', async () => {
    const { processor, prisma } = build();
    prisma.notificationDelivery.findUnique.mockResolvedValue({ status: 'ACCEPTED' });
    const send = jest.fn();

    await expect(
      (processor as any).attempt({ userId: 'u1', eventKey: 'event-1' }, 'email', 'smtp', send),
    ).resolves.toBe(true);
    expect(send).not.toHaveBeenCalled();
  });

  it('sends branded HTML with a booking CTA for a booking-lifecycle type', async () => {
    const { processor, user } = build();
    await (processor as any).dispatchEmail(
      { userId: 'u1', type: 'BOOKING_UPDATED', title: 'Booking confirmed', body: 'Your booking is now confirmed.', data: { bookingId: 'bk_1' } },
      user,
      'Booking confirmed',
      'Your booking is now confirmed.',
      notificationLink('BOOKING_UPDATED', { bookingId: 'bk_1' }),
    );

    expect(sent).toHaveLength(1);
    expect(sent[0].subject).toBe('Booking confirmed');
    expect(sent[0].html).toContain('href="https://app.bii.example/bookings/bk_1"');
    expect(sent[0].html).toContain('Hi Aline,');
  });

  it('links to the notification list when the event has nothing more specific to open', async () => {
    const { processor, user } = build();
    await (processor as any).dispatchEmail(
      { userId: 'u1', type: 'NEW_MESSAGE', title: 'New message', body: 'You have a new message.', data: {} },
      user,
      'New message',
      'You have a new message.',
      notificationLink('NEW_MESSAGE', {}),
    );

    expect(sent).toHaveLength(1);
    expect(sent[0].html).toContain('href="https://app.bii.example/notifications"');
    expect(sent[0].body).toContain('You have a new message.');
  });

  it('lists all that is left for a provider, each with its own button, in their language', async () => {
    const { processor, user } = build();
    const data = { step: 'price', steps: ['review', 'hours', 'price', 'nonsense'] };
    await (processor as any).dispatchEmail({ userId: 'u1', type: 'PROVIDER_TIP', title: 'x', data }, { ...user, locale: 'rw' }, 'x', 'y', notificationLink('PROVIDER_TIP', data), 'n1');

    expect(sent).toHaveLength(1);
    expect(sent[0].subject).toBe('Ibisigaye gukora kuri paji yawe: 3');
    expect([...sent[0].html.matchAll(/href="https:\/\/app\.bii\.example(\/provider[^"]*)"/g)].map((match: RegExpMatchArray) => match[1])).toEqual([
      '/provider/availability?n=n1',
      '/provider/offerings?n=n1',
      '/provider/reviews?n=n1',
    ]);
    expect(sent[0].html).toContain('Muraho Aline,');
    expect(sent[0].html).not.toContain('Do it now');
  });

  it('never emails an unverified address', async () => {
    const { processor, user } = build({ emailVerified: false });
    await (processor as any).dispatchEmail(
      { userId: 'u1', type: 'BOOKING_UPDATED', title: 'Booking confirmed', body: 'x', data: { bookingId: 'bk_1' } },
      user,
      'Booking confirmed',
      'x',
      notificationLink('BOOKING_UPDATED', { bookingId: 'bk_1' }),
    );
    expect(sent).toHaveLength(0);
  });
});

describe('NotificationsProcessor delivery', () => {
  const originalFetch = global.fetch;
  afterEach(() => {
    global.fetch = originalFetch;
    jest.useRealTimers();
  });

  function build(options: { quiet?: boolean; listed?: { readAt: Date | null }; context?: Record<string, unknown> } = {}) {
    const prisma: any = {
      user: {
        findUnique: jest.fn().mockResolvedValue({
          role: 'CLIENT',
          email: 'a@example.com',
          emailVerified: true,
          firstName: 'Aline',
          locale: 'en',
          quietHoursEnabled: Boolean(options.quiet),
          quietHoursStart: '22:00',
          quietHoursEnd: '07:00',
          notificationTimezone: 'Africa/Kigali',
        }),
      },
      notification: {
        findUnique: jest.fn().mockResolvedValue(options.listed ?? null),
        upsert: jest.fn().mockResolvedValue({ id: 'n1' }),
        count: jest.fn().mockResolvedValue(3),
      },
      notificationDelivery: { findUnique: jest.fn().mockResolvedValue(null) },
      pushSubscription: { findMany: jest.fn().mockResolvedValue([{ id: 's1', endpoint: 'https://push.example', p256dh: 'k', auth: 'a' }]) },
      expoPushSubscription: { findMany: jest.fn().mockResolvedValue([{ token: 'ExponentPushToken[x]' }]) },
    };
    const registry: any = { emitToRoom: jest.fn(), isViewingConversation: jest.fn().mockReturnValue(false) };
    const notifications: any = {
      claimOutboxEvent: jest.fn().mockResolvedValue(true),
      completeOutboxEvent: jest.fn(),
      trackDelivery: jest.fn().mockResolvedValue(undefined),
      postpone: jest.fn().mockResolvedValue(true),
      getEffectivePreferenceForType: jest.fn().mockResolvedValue({ mandatory: false, inApp: true, push: true, email: false }),
    };
    const context: any = { fill: jest.fn(async (_t: string, _u: string, data: any) => ({ ...data, ...options.context })) };
    const push: any = { send: jest.fn(), isConfigured: () => true };
    const off: any = { isConfigured: () => false, send: jest.fn() };
    const phone = jest.fn().mockResolvedValue({ ok: true, json: async () => ({ data: [{ status: 'ok' }] }) });
    global.fetch = phone as any;
    const processor = new NotificationsProcessor(prisma, registry, notifications, context, push, { send: jest.fn() } as any, off, off);
    return { processor, registry, notifications, push, phone };
  }

  const match = {
    userId: 'u1',
    type: 'NEW_PROVIDER_MATCH' as const,
    title: 'New for you',
    body: 'Moshe Studio takes photos.',
    data: { providerId: 'p1' },
    eventKey: 'e1',
  };
  const seen = { avatarUrl: 'https://img.example/logo.jpg', imageUrl: 'https://img.example/work.jpg' };

  it('sends the face, the picture and the buttons to the browser and to the phone', async () => {
    const { processor, push, phone } = build({ context: seen });
    await (processor as any).dispatch(match);

    const message = push.send.mock.calls[0][1];
    expect(message).toMatchObject({ icon: seen.avatarUrl, image: seen.imageUrl, unread: 3, urgent: false, tag: 'n1' });
    expect(message.actions.map((action: any) => action.label)).toEqual(['Have a look', 'Fewer of these']);
    expect(message.actions[0].href).toContain('/providers/p1?n=n1');
    expect(message.actions[1].href).toMatch(/\/settings\/notifications$/);

    const [sent] = JSON.parse(phone.mock.calls[0][1].body);
    expect(sent).toMatchObject({ categoryId: 'look_fewer', channelId: 'ideas', badge: 3, richContent: { image: seen.imageUrl } });
  });

  it('never gives a phone a picture address that it cannot open', async () => {
    const { processor, push } = build({ context: { avatarUrl: '/uploads/a.jpg', imageUrl: 'data:image/png;base64,x' } });
    await (processor as any).dispatch(match);
    expect(push.send.mock.calls[0][1]).toMatchObject({ icon: undefined, image: undefined });
  });

  it('lists a message at night and sends its alert in the morning', async () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-12-27T21:00:00Z')); // 23:00 in Kigali
    const { processor, registry, notifications, push } = build({ quiet: true });
    await (processor as any).dispatch(match);
    expect(registry.emitToRoom).toHaveBeenCalledTimes(1);
    expect(notifications.postpone).toHaveBeenCalledWith('e1', new Date('2026-12-28T05:00:00Z'));
    expect(notifications.completeOutboxEvent).not.toHaveBeenCalled();
    expect(push.send).not.toHaveBeenCalled();
  });

  it('shows it once in the list, and sends no alert for something already read', async () => {
    const { processor, registry, notifications, push } = build({ listed: { readAt: new Date() } });
    await (processor as any).dispatch(match);
    expect(registry.emitToRoom).not.toHaveBeenCalled();
    expect(push.send).not.toHaveBeenCalled();
    expect(notifications.completeOutboxEvent).toHaveBeenCalledWith('e1', 'DONE');
  });

  it('never sends an admin message where the person turned that channel off', async () => {
    const message = { ...match, channels: ['inApp', 'push'] };
    const off = build({});
    off.notifications.getEffectivePreferenceForType.mockResolvedValue({ mandatory: false, chosen: true, inApp: true, push: false });
    await (off.processor as any).dispatch(message);
    expect(off.push.send).not.toHaveBeenCalled();

    const on = build({});
    await (on.processor as any).dispatch(message);
    expect(on.push.send).toHaveBeenCalled();
  });
});

describe('a new job on the phone of a provider', () => {
  afterEach(() => jest.useRealTimers());

  function build(data: Record<string, unknown> = {}) {
    const notifications: any = {
      claimOutboxEvent: jest.fn().mockResolvedValue(true),
      completeOutboxEvent: jest.fn(),
      postpone: jest.fn().mockResolvedValue(true),
      trackDelivery: jest.fn().mockResolvedValue(undefined),
      sendJobToPhone: jest.fn().mockResolvedValue({ status: 'ACCEPTED' }),
      getEffectivePreferenceForType: jest.fn().mockResolvedValue({ category: 'QUOTES', inApp: true, push: false, email: false, sms: true }),
    };
    const prisma: any = {
      user: { findUnique: jest.fn().mockResolvedValue({ role: 'PROVIDER', locale: 'en', phone: '+250788000001', notificationTimezone: 'Africa/Kigali' }) },
      notification: { findUnique: jest.fn().mockResolvedValue(null), upsert: jest.fn().mockResolvedValue({ id: 'n1' }), count: jest.fn() },
      notificationDelivery: { findUnique: jest.fn().mockResolvedValue(null) },
    };
    const sms = { isConfigured: () => true, send: jest.fn() };
    const processor = new NotificationsProcessor(
      prisma, { emitToRoom: jest.fn(), isViewingConversation: () => false } as any, notifications,
      { fill: jest.fn(async (_type: string, _user: string, value: any) => value) } as any, {} as any, {} as any, sms as any, { isConfigured: () => false } as any,
    );
    const run = () => (processor as any).dispatch({ userId: 'u1', type: 'NEW_SERVICE_REQUEST', title: 'New', eventKey: 'e1', data: { requestId: 'r1' }, ...data });
    return { run, notifications, prisma, sms };
  }

  it('goes out by day, in place of the plain SMS', async () => {
    jest.useFakeTimers({ now: new Date('2027-01-03T08:00:00Z') });
    const { run, notifications, sms } = build();
    await run();
    expect(notifications.sendJobToPhone).toHaveBeenCalledWith('u1', { requestId: 'r1' });
    expect(sms.send).not.toHaveBeenCalled();
    expect(notifications.completeOutboxEvent).toHaveBeenCalledWith('e1', 'DONE');
  });

  it('waits for 06:30 at night, while the app shows it at once', async () => {
    jest.useFakeTimers({ now: new Date('2027-01-03T21:00:00Z') }); // 23:00 in Kigali
    const { run, notifications, prisma } = build();
    await run();
    expect(prisma.notification.upsert).toHaveBeenCalled();
    expect(notifications.sendJobToPhone).not.toHaveBeenCalled();
    expect(notifications.postpone).toHaveBeenCalledWith('e1', new Date('2027-01-04T04:30:00Z'));
    expect(notifications.completeOutboxEvent).not.toHaveBeenCalled();
  });

  it('is not sent when the provider already opened it in the app', async () => {
    jest.useFakeTimers({ now: new Date('2027-01-04T05:00:00Z') });
    const { run, notifications, prisma } = build();
    prisma.notification.findUnique.mockResolvedValue({ readAt: new Date() });
    await run();
    expect(notifications.sendJobToPhone).not.toHaveBeenCalled();
  });

  it('is not sent more than a day late', async () => {
    jest.useFakeTimers({ now: new Date('2027-01-04T08:00:00Z') });
    const { run, notifications } = build({ channels: ['inApp'] });
    await run();
    expect(notifications.sendJobToPhone).not.toHaveBeenCalled();
  });
});
