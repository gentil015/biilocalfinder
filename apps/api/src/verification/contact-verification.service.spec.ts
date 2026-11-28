import { ContactChannel, SecurityEventType } from '@prisma/client';
import * as crypto from 'crypto';
import { ContactVerificationService } from './contact-verification.service';

describe('ContactVerificationService', () => {
  let service: ContactVerificationService;
  let prisma: any;
  let verification: { recomputeForUser: jest.Mock };
  let otpSender: { send: jest.Mock };
  let emailSender: { send: jest.Mock };
  let notifications: { notify: jest.Mock };

  beforeEach(() => {
    process.env.JWT_SECRET = 'test-secret';
    prisma = {
      user: {
        findUnique: jest.fn(),
        findUniqueOrThrow: jest.fn(),
        update: jest.fn(),
      },
      contactVerificationCode: {
        findMany: jest.fn().mockResolvedValue([]),
        findFirst: jest.fn(),
        create: jest.fn().mockResolvedValue({}),
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
        update: jest.fn(),
      },
      securityEvent: { create: jest.fn().mockResolvedValue({}) },
      $transaction: jest.fn().mockResolvedValue([]),
    };
    verification = { recomputeForUser: jest.fn().mockResolvedValue(undefined) };
    otpSender = { send: jest.fn().mockResolvedValue(undefined) };
    emailSender = { send: jest.fn().mockResolvedValue(undefined) };
    notifications = { notify: jest.fn().mockResolvedValue(undefined) };
    service = new ContactVerificationService(prisma, verification as any, otpSender, emailSender, notifications as any);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('emails the code for EMAIL instead of using the OTP sender', async () => {
    jest.spyOn(crypto as any, 'randomInt').mockReturnValue(123456);
    prisma.user.findUnique.mockResolvedValue({
      id: 'user-1',
      email: 'client@example.com',
      firstName: 'Ada',
      emailVerified: false,
    });

    const result = await service.request('user-1', ContactChannel.EMAIL, new Date('2026-11-28T12:00:00.000Z'));

    expect(result).toEqual({ sent: true, expiresInMinutes: 10 });
    expect(emailSender.send).toHaveBeenCalledTimes(1);
    expect(emailSender.send.mock.calls[0][0].to).toBe('client@example.com');
    expect(emailSender.send.mock.calls[0][0].body).toContain('Your verification code: 123456');
    expect(otpSender.send).not.toHaveBeenCalled();
  });

  it('marks email verified, records a security event, and recomputes verification state', async () => {
    const code = '123456';
    const target = 'client@example.com';
    prisma.contactVerificationCode.findFirst.mockResolvedValue({
      id: 'code-1',
      target,
      codeHash: ContactVerificationService.hashCode(code, 'user-1', ContactChannel.EMAIL, target),
      attempts: 0,
    });
    prisma.user.findUniqueOrThrow.mockResolvedValue({ email: target });

    const result = await service.confirm('user-1', ContactChannel.EMAIL, code, new Date('2026-11-28T12:01:00.000Z'));

    expect(result).toEqual({ verified: true, channel: ContactChannel.EMAIL });
    expect(prisma.user.update).toHaveBeenCalledWith({
      where: { id: 'user-1' },
      data: { emailVerified: true },
    });
    expect(prisma.securityEvent.create).toHaveBeenCalledWith({
      data: {
        userId: 'user-1',
        eventType: SecurityEventType.EMAIL_VERIFICATION_COMPLETED,
        dedupeKey: 'email-verified:code-1',
      },
    });
    expect(verification.recomputeForUser).toHaveBeenCalledWith('user-1');
    expect(notifications.notify).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'user-1',
        type: 'ACCOUNT_VERIFIED',
        data: { channel: ContactChannel.EMAIL, verifiedAt: expect.any(String) },
        dedupeKey: `contact-verified:user-1:${ContactChannel.EMAIL}`,
      }),
    );
  });

  it('emits PHONE_VERIFIED without leaking the code or phone number', async () => {
    const code = '123456';
    const target = '+250700000000';
    prisma.contactVerificationCode.findFirst.mockResolvedValue({
      id: 'code-2',
      target,
      codeHash: ContactVerificationService.hashCode(code, 'user-1', ContactChannel.PHONE, target),
      attempts: 0,
    });
    prisma.user.findUniqueOrThrow.mockResolvedValue({ phone: target });

    await service.confirm('user-1', ContactChannel.PHONE, code, new Date('2026-11-28T12:01:00.000Z'));

    expect(notifications.notify).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'user-1',
        type: 'PHONE_VERIFIED',
        data: { channel: ContactChannel.PHONE, verifiedAt: expect.any(String) },
        dedupeKey: `contact-verified:user-1:${ContactChannel.PHONE}`,
      }),
    );
    const payload = JSON.stringify(notifications.notify.mock.calls[0][0]);
    expect(payload).not.toContain(code);
    expect(payload).not.toContain(target);
  });
});
