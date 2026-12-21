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

  it('uses the notifications fallback link for a type with no deep link', async () => {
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
    expect(sent[0].body).toContain('https://app.bii.example/notifications');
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
