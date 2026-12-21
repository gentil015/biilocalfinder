import { BadRequestException, ConflictException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Prisma } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { AuthService } from './auth.service';
import { CURRENT_TERMS_VERSION } from '../legal/terms.constants';

const termsAcceptance = { termsAccepted: true as const, termsVersion: CURRENT_TERMS_VERSION };
const realBcryptHash = jest.requireActual<typeof import('bcrypt')>('bcrypt').hash;

describe('AuthService', () => {
  let service: AuthService;
  let prisma: any;
  let jwt: JwtService;
  let emailSender: { send: jest.Mock };
  let notifications: { notify: jest.Mock };

  beforeEach(() => {
    jest.spyOn(bcrypt, 'hash').mockImplementation(((data: string) => realBcryptHash(data, 4)) as never);
    prisma = {
      user: {
        findFirst: jest.fn(),
        findUnique: jest.fn(),
        findUniqueOrThrow: jest.fn(),
        create: jest.fn(),
      },
      accountRestriction: { findFirst: jest.fn().mockResolvedValue(null) },
      refreshToken: {
        create: jest.fn(),
        findFirst: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn(),
      },
      $transaction: jest.fn(),
      termsAcceptance: { create: jest.fn().mockResolvedValue({}) },
      passwordResetToken: {
        create: jest.fn(),
        findFirst: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn(),
      },
    };
    emailSender = { send: jest.fn().mockResolvedValue(undefined) };
    notifications = { notify: jest.fn().mockResolvedValue(undefined) };
    jwt = new JwtService();
    service = new AuthService(prisma, jwt, emailSender, notifications as any);
    process.env.JWT_SECRET = 'test-secret';
    process.env.JWT_REFRESH_SECRET = 'test-refresh-secret';
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('rejects registration when the email is already taken', async () => {
    prisma.user.findFirst.mockResolvedValue({ id: 'existing' });

    await expect(
      service.register({
        email: 'taken@example.com',
        password: 'password123',
        firstName: 'A',
        lastName: 'B',
        role: 'CLIENT' as any,
        ...termsAcceptance,
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('registers a phone-only client without persisting an email', async () => {
    prisma.user.findFirst.mockResolvedValue(null);
    const createdUser = { id: 'user-phone', email: null, phone: '+250788123456', role: 'CLIENT' };
    const tx = {
      user: { create: jest.fn().mockResolvedValue(createdUser) },
      securityEvent: { create: jest.fn().mockResolvedValue({ id: 'event-phone' }) },
      riskAssessment: { create: jest.fn().mockResolvedValue({}) },
      termsAcceptance: { create: jest.fn().mockResolvedValue({}) },
      workspaceInvitation: { findMany: jest.fn().mockResolvedValue([]) },
    };
    prisma.$transaction = jest.fn((cb: any) => cb(tx));
    jest.spyOn(service as any, 'issueTokens').mockResolvedValue({ accessToken: 'a', refreshToken: 'r' });

    await service.register({
      phone: '0788123456',
      countryCode: 'RW',
      password: 'password123',
      firstName: 'A',
      lastName: 'B',
      role: 'CLIENT',
      ...termsAcceptance,
    } as any);

    expect(prisma.user.findFirst).toHaveBeenCalledWith({ where: { OR: [{ phone: '+250788123456' }] } });
    expect(tx.user.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ email: undefined, phone: '+250788123456' }),
      }),
    );
    expect(tx.workspaceInvitation.findMany).not.toHaveBeenCalled();
  });

  it('rejects registration when neither email nor phone is provided', async () => {
    await expect(
      service.register({
        password: 'password123',
        firstName: 'A',
        lastName: 'B',
        role: 'CLIENT',
        ...termsAcceptance,
      } as any),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(prisma.user.findFirst).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('never allows self-registration as ADMIN, even if a caller bypasses DTO validation', async () => {
    prisma.user.findFirst.mockResolvedValue(null);

    await expect(
      service.register({
        email: 'wannabe-admin@example.com',
        password: 'password123',
        firstName: 'A',
        lastName: 'B',
        role: 'ADMIN' as any, // simulates a direct API call bypassing the DTO's @IsIn check
        ...termsAcceptance,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(prisma.user.create).not.toHaveBeenCalled();
  });

  it.each([
    [{ termsAccepted: false, termsVersion: CURRENT_TERMS_VERSION }],
    [{ termsAccepted: true, termsVersion: '0.9' }],
    [{}],
  ])('rejects registration without affirmative acceptance of the current Terms version', async (acceptance) => {
    await expect(
      service.register({
        email: 'new@example.com',
        password: 'password123',
        firstName: 'A',
        lastName: 'B',
        role: 'CLIENT',
        ...acceptance,
      } as any),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(prisma.user.findFirst).not.toHaveBeenCalled();
  });

  it('creates a Workspace, Provider, and OWNER membership for a PROVIDER signup, atomically', async () => {
    prisma.user.findFirst.mockResolvedValue(null);
    const createdUser = { id: 'user-1', email: 'plumber@example.com', role: 'PROVIDER' };
    const tx = {
      user: { create: jest.fn().mockResolvedValue(createdUser) },
      securityEvent: { create: jest.fn().mockResolvedValue({ id: 'event-1' }) },
      riskAssessment: { create: jest.fn().mockResolvedValue({ id: 'assessment-1' }) },
      workspace: { create: jest.fn().mockResolvedValue({ id: 'ws-1' }), findUnique: jest.fn().mockResolvedValue(null) },
      provider: { create: jest.fn().mockResolvedValue({ id: 'provider-1' }) },
      workspaceMembership: {
        create: jest.fn().mockResolvedValue({ id: 'm-1' }),
        findUnique: jest.fn().mockResolvedValue(null),
      },
      workspaceInvitation: { findMany: jest.fn().mockResolvedValue([]) },
      termsAcceptance: { create: jest.fn().mockResolvedValue({}) },
    };
    prisma.$transaction = jest.fn((cb: any) => cb(tx));
    jest.spyOn(service as any, 'issueTokens').mockResolvedValue({ accessToken: 'a', refreshToken: 'r' });

    await service.register({
      email: 'plumber@example.com',
      password: 'password123',
      firstName: 'Jean',
      lastName: 'Plumber',
      role: 'PROVIDER' as any,
      ...termsAcceptance,
    });

    expect(tx.workspace.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ type: 'INDIVIDUAL', ownerId: 'user-1' }) }),
    );
    expect(tx.provider.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ userId: 'user-1', workspaceId: 'ws-1' }) }),
    );
    expect(tx.workspaceMembership.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ workspaceId: 'ws-1', userId: 'user-1', role: 'OWNER', status: 'ACTIVE' }),
      }),
    );
    expect(tx.securityEvent.create).toHaveBeenCalledWith({
      data: { userId: 'user-1', eventType: 'USER_REGISTERED', dedupeKey: 'registration:user-1' },
    });
    expect(tx.termsAcceptance.create).toHaveBeenCalledWith({
      data: {
        userId: 'user-1',
        documentType: 'TERMS',
        version: CURRENT_TERMS_VERSION,
        accountRole: 'PROVIDER',
      },
    });
    expect(tx.riskAssessment.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        userId: 'user-1',
        sourceEventId: 'event-1',
        riskScore: 0,
        riskLevel: 'LOW',
      }),
    });
    expect(notifications.notify).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'user-1',
        type: 'ACCOUNT_WELCOME',
        data: { role: 'PROVIDER', source: 'password', firstName: 'Jean', lastName: 'Plumber' },
        dedupeKey: 'account-welcome:user-1',
      }),
    );
  });

  it('maps a unique-constraint violation to 409, so a registration racing the duplicate pre-check is not a 500', async () => {
    prisma.user.findFirst.mockResolvedValue(null); // pre-check sees nothing...
    prisma.$transaction = jest.fn().mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
        code: 'P2002',
        clientVersion: 'test',
        meta: { target: 'users_email_key' },
      }),
    );

    await expect(
      service.register({
        email: 'racer@example.com',
        password: 'password123',
        firstName: 'A',
        lastName: 'B',
        role: 'CLIENT' as any,
        ...termsAcceptance,
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('rethrows non-constraint errors unchanged instead of masking them as a conflict', async () => {
    prisma.user.findFirst.mockResolvedValue(null);
    prisma.$transaction = jest.fn().mockRejectedValue(new Error('connection lost'));

    await expect(
      service.register({
        email: 'unlucky@example.com',
        password: 'password123',
        firstName: 'A',
        lastName: 'B',
        role: 'CLIENT' as any,
        ...termsAcceptance,
      }),
    ).rejects.toThrow('connection lost');
  });

  it('rejects login with an unknown email', async () => {
    prisma.user.findUnique.mockResolvedValue(null);

    await expect(
      service.login({ email: 'nobody@example.com', password: 'whatever' }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects login for a non-active account', async () => {
    const bcrypt = require('bcrypt');
    const hash = await bcrypt.hash('password123', 4);
    prisma.user.findUnique.mockResolvedValue({
      id: '1',
      email: 'x@example.com',
      passwordHash: hash,
      status: 'SUSPENDED',
      role: 'CLIENT',
    });

    await expect(
      service.login({ email: 'x@example.com', password: 'password123' }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('notifies about a successful login with the device label and no raw user agent', async () => {
    const bcrypt = require('bcrypt');
    const hash = await bcrypt.hash('password123', 4);
    prisma.user.findUnique.mockResolvedValue({
      id: 'user-1',
      email: 'x@example.com',
      passwordHash: hash,
      status: 'ACTIVE',
      role: 'CLIENT',
    });

    await service.login({ email: 'x@example.com', password: 'password123' }, 'Android');

    expect(notifications.notify).toHaveBeenCalledTimes(1);
    expect(notifications.notify).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'user-1',
        type: 'NEW_LOGIN',
        data: { deviceName: 'Android', loginAt: expect.any(String), method: 'password' },
      }),
    );
    expect(notifications.notify.mock.calls[0][0].dedupeKey).toMatch(/^new-login:user-1:\d+$/);
  });

  describe('google auth', () => {
    it('requires explicit linking when email exists with password account', async () => {
      prisma.user.findUnique
        .mockResolvedValueOnce(null) // googleSub lookup
        .mockResolvedValueOnce({ id: 'user-1', email: 'a@example.com', passwordHash: 'hash', googleSub: null, status: 'ACTIVE' }); // email lookup

      await expect(
        service.authenticateWithGoogle({
          sub: 'google-sub', email: 'a@example.com', emailVerified: true, firstName: 'A', lastName: 'B',
        } as any, {} as any),
      ).rejects.toMatchObject({ response: expect.objectContaining({ code: 'GOOGLE_LINK_REQUIRED' }) });
    });

    it('returns onboarding requirement for a new Google user without creating an account', async () => {
      prisma.user.findUnique.mockResolvedValueOnce(null).mockResolvedValueOnce(null);

      const result: any = await service.authenticateWithGoogle({
        sub: 'google-new', email: 'new@example.com', emailVerified: true, firstName: 'New', lastName: 'User',
      } as any, {} as any);

      expect(result.requiresOnboarding).toBe(true);
      expect(result.code).toBe('GOOGLE_ONBOARDING_REQUIRED');
      expect(typeof result.onboardingToken).toBe('string');
      expect(prisma.user.create).not.toHaveBeenCalled();
      expect(prisma.refreshToken.create).not.toHaveBeenCalled();
    });

    it('completes Google registration after explicit role selection', async () => {
      prisma.user.findUnique.mockResolvedValueOnce(null).mockResolvedValueOnce(null); // authWithGoogle checks
      const onboarding: any = await service.authenticateWithGoogle({
        sub: 'google-new', email: 'new@example.com', emailVerified: true, firstName: 'New', lastName: 'User',
      } as any, {} as any);

      const createdUser = { id: 'user-2', email: 'new@example.com', role: 'CLIENT' };
      const tx = {
        user: { create: jest.fn().mockResolvedValue(createdUser) },
        securityEvent: { create: jest.fn().mockResolvedValue({ id: 'event-1' }) },
        riskAssessment: { create: jest.fn().mockResolvedValue({ id: 'assessment-1' }) },
        workspace: { create: jest.fn(), findUnique: jest.fn() },
        provider: { create: jest.fn() },
        workspaceMembership: { create: jest.fn(), findUnique: jest.fn() },
        workspaceInvitation: { findMany: jest.fn().mockResolvedValue([]) },
        termsAcceptance: { create: jest.fn().mockResolvedValue({}) },
      };
      prisma.$transaction = jest.fn(async (cb: any) => cb(tx));
      prisma.user.findUnique.mockResolvedValueOnce(null).mockResolvedValueOnce(null); // completeGoogleRegistration checks
      prisma.refreshToken.create.mockResolvedValue({});

      const session = await service.completeGoogleRegistration({
        onboardingToken: onboarding.onboardingToken,
        role: 'CLIENT',
        termsAccepted: true,
        termsVersion: CURRENT_TERMS_VERSION,
      } as any);

      expect(tx.user.create).toHaveBeenCalled();
      expect(tx.termsAcceptance.create).toHaveBeenCalled();
      expect(session).toHaveProperty('accessToken');
    });

    it('rejects invalid Google onboarding token', async () => {
      await expect(service.completeGoogleRegistration({
        onboardingToken: 'bad-token',
        role: 'CLIENT',
        termsAccepted: true,
        termsVersion: CURRENT_TERMS_VERSION,
      } as any)).rejects.toBeInstanceOf(UnauthorizedException);
    });

    it('links google account only after password confirmation', async () => {
      const hash = await bcrypt.hash('password123', 4);
      prisma.user.findUnique
        .mockResolvedValueOnce({ id: 'user-1', email: 'a@example.com', passwordHash: hash, googleSub: null, status: 'ACTIVE', avatarUrl: null, role: 'CLIENT' }) // link lookup
        .mockResolvedValueOnce(null) // existingBySub
        .mockResolvedValueOnce({ id: 'user-1', email: 'a@example.com', role: 'CLIENT' }); // issueTokens -> findUniqueOrThrow? no, issueTokens uses jwt only; refresh token create
      prisma.accountRestriction.findFirst.mockResolvedValue(null);
      prisma.user.update = jest.fn().mockResolvedValue({ id: 'user-1', email: 'a@example.com', role: 'CLIENT' });
      prisma.refreshToken.create = jest.fn().mockResolvedValue({});
      prisma.user.findUniqueOrThrow = jest.fn().mockResolvedValue({ id: 'user-1', email: 'a@example.com', role: 'CLIENT' });

      const result = await service.linkGoogleToExistingAccount({
        sub: 'google-sub', email: 'a@example.com', emailVerified: true, firstName: 'A', lastName: 'B',
      } as any, 'password123');

      expect(prisma.user.update).toHaveBeenCalledWith(expect.objectContaining({
        where: { id: 'user-1' },
        data: expect.objectContaining({ googleSub: 'google-sub', googleEmail: 'a@example.com', emailVerified: true }),
      }));
      expect(result).toHaveProperty('accessToken');
      expect(result).toHaveProperty('refreshToken');
    });

    it('rejects google link with wrong password', async () => {
      const hash = await bcrypt.hash('password123', 4);
      prisma.user.findUnique.mockResolvedValueOnce({ id: 'user-1', email: 'a@example.com', passwordHash: hash, googleSub: null, status: 'ACTIVE' });
      await expect(service.linkGoogleToExistingAccount({ sub: 'google-sub', email: 'a@example.com', emailVerified: true, firstName: 'A', lastName: 'B' } as any, 'wrong')).rejects.toBeInstanceOf(UnauthorizedException);
    });

    it('reports the current Google link state for the signed-in account', async () => {
      prisma.user.findUnique.mockResolvedValueOnce({ googleSub: 'google-sub', googleEmail: 'a@example.com', passwordHash: 'hash' });

      await expect(service.getGoogleLinkStatus('user-1')).resolves.toEqual({
        linked: true,
        googleEmail: 'a@example.com',
        hasPassword: true,
      });
    });

    it('connects Google from an authenticated session without a password', async () => {
      prisma.user.findUnique
        .mockResolvedValueOnce({ id: 'user-1', email: 'a@example.com', status: 'ACTIVE', googleSub: null, avatarUrl: null }) // account lookup
        .mockResolvedValueOnce(null) // existing user by google sub
        .mockResolvedValueOnce(null) // existing user by google email
        .mockResolvedValueOnce({ googleSub: 'google-sub', googleEmail: 'a@example.com', passwordHash: 'hash' }); // status
      prisma.user.update = jest.fn().mockResolvedValue({ id: 'user-1' });

      const result = await service.connectGoogleToAccount('user-1', {
        sub: 'google-sub', email: 'a@example.com', emailVerified: true, firstName: 'A', lastName: 'B',
      } as any);

      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: 'user-1' },
        data: expect.objectContaining({ googleSub: 'google-sub', googleEmail: 'a@example.com', emailVerified: true }),
      });
      expect(result.linked).toBe(true);
      expect(notifications.notify).toHaveBeenCalledWith(expect.objectContaining({ type: 'SECURITY_ALERT' }));
    });

    it('refuses to connect a Google account that belongs to a different BII account', async () => {
      prisma.user.update = jest.fn();
      prisma.user.findUnique
        .mockResolvedValueOnce({ id: 'user-1', email: 'a@example.com', status: 'ACTIVE', googleSub: null, avatarUrl: null })
        .mockResolvedValueOnce(null) // no user owns this google sub yet
        .mockResolvedValueOnce({ id: 'user-2' }); // but another account owns the email

      await expect(
        service.connectGoogleToAccount('user-1', {
          sub: 'google-sub', email: 'b@example.com', emailVerified: true, firstName: 'B', lastName: 'User',
        } as any),
      ).rejects.toMatchObject({
        response: expect.objectContaining({
          message: expect.stringContaining('different BII LocalFinder account'),
        }),
      });
      expect(prisma.user.update).not.toHaveBeenCalled();
    });

    it('requires the password before disconnecting Google', async () => {
      const hash = await bcrypt.hash('password123', 4);
      prisma.user.update = jest.fn();
      prisma.user.findUnique.mockResolvedValueOnce({
        id: 'user-1', googleSub: 'google-sub', googleEmail: 'a@example.com', passwordHash: hash,
      });

      await expect(service.disconnectGoogleFromAccount('user-1')).rejects.toBeInstanceOf(BadRequestException);
      await expect(service.disconnectGoogleFromAccount('user-1', 'wrong')).rejects.toBeInstanceOf(UnauthorizedException);
      expect(prisma.user.update).not.toHaveBeenCalled();
    });

    it('never leaves an account with no usable sign-in method', async () => {
      prisma.user.update = jest.fn();
      prisma.user.findUnique.mockResolvedValueOnce({
        id: 'user-1', googleSub: 'google-sub', googleEmail: 'a@example.com', passwordHash: null,
      });

      await expect(service.disconnectGoogleFromAccount('user-1', 'anything')).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.user.update).not.toHaveBeenCalled();
    });
  });

  describe('password reset', () => {
    const user = { id: 'user-1', email: 'a@example.com', firstName: 'A' };

    // The request endpoint pads its runtime (RESET_REQUEST_MIN_MS) so an
    // unknown address isn't distinguishable by response time. The padding is
    // left real here — stubbing it out would test the wrong code path, and
    // 300ms x a handful of cases is a fine price for that.
    beforeEach(() => {
      jest.spyOn(console, 'error').mockImplementation(() => undefined);
    });

    afterEach(() => {
      jest.restoreAllMocks();
    });

    it('stores only a hash of the emailed token, never the token itself', async () => {
      prisma.user.findUnique.mockResolvedValue(user);
      prisma.passwordResetToken.create.mockResolvedValue({ id: 'prt-1' });

      await service.requestPasswordReset('a@example.com');

      const { data } = prisma.passwordResetToken.create.mock.calls[0][0];
      const emailed = emailSender.send.mock.calls[0][0].body;
      expect(data.tokenHash).toMatch(/^[0-9a-f]{64}$/);
      expect(data.tokenHash).not.toContain(emailed);
      const code = /Your verification code: (\d{6})/.exec(emailed)![1];
      expect(code).toHaveLength(6);
      // Keyed HMAC, not a plain digest: the 6-digit space is trivially
      // reversible if a database dump contains only SHA-256(code).
      expect(data.tokenHash).toBe(
        require('crypto').createHmac('sha256', 'test-secret').update(code).digest('hex'),
      );
      expect(data.expiresAt.getTime()).toBeGreaterThan(Date.now());
      expect(notifications.notify).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: 'user-1',
          type: 'PASSWORD_RESET_REQUESTED',
          data: { requestedAt: expect.any(String) },
          dedupeKey: 'password-reset-requested:prt-1',
        }),
      );
      expect(JSON.stringify(notifications.notify.mock.calls[0][0])).not.toContain(code);
    });

    it('retires outstanding tokens so only the newest emailed link still works', async () => {
      prisma.user.findUnique.mockResolvedValue(user);
      prisma.passwordResetToken.create.mockResolvedValue({});

      await service.requestPasswordReset('a@example.com');

      expect(prisma.passwordResetToken.updateMany).toHaveBeenCalledWith({
        where: { userId: 'user-1', usedAt: null },
        data: { usedAt: expect.any(Date) },
      });
    });

    it('answers identically for an unknown address, and sends nothing', async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      const result = await service.requestPasswordReset('nobody@example.com');

      expect(result).toEqual({
        success: true,
        message: 'If that email exists, a reset code has been sent.',
      });
      expect(emailSender.send).not.toHaveBeenCalled();
      expect(prisma.passwordResetToken.create).not.toHaveBeenCalled();
      expect(notifications.notify).not.toHaveBeenCalled();
    });

    it('still answers generically when the email provider fails, so SMTP state cannot enumerate accounts', async () => {
      prisma.user.findUnique.mockResolvedValue(user);
      prisma.passwordResetToken.create.mockResolvedValue({});
      emailSender.send.mockRejectedValue(new Error('SMTP down'));

      const result = await service.requestPasswordReset('a@example.com');

      expect(result).toEqual({
        success: true,
        message: 'If that email exists, a reset code has been sent.',
      });
    });

    it('resets the password, spends the token, and revokes every refresh token in one transaction', async () => {
      const tx = {
        user: { update: jest.fn().mockResolvedValue({}) },
        passwordResetToken: { update: jest.fn().mockResolvedValue({}) },
        refreshToken: { updateMany: jest.fn().mockResolvedValue({}) },
      };
      prisma.passwordResetToken.findFirst.mockResolvedValue({ id: 'prt-1', userId: 'user-1' });
      prisma.$transaction = jest.fn((cb: any) => cb(tx));

      await service.resetPassword('raw-token', 'newpassword123');

      expect(prisma.passwordResetToken.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            tokenHash: require('crypto')
              .createHmac('sha256', 'test-secret')
              .update('raw-token')
              .digest('hex'),
            usedAt: null,
          }),
        }),
      );
      // The new password is stored hashed, never in the clear.
      const stored = tx.user.update.mock.calls[0][0].data.passwordHash;
      expect(stored).not.toBe('newpassword123');
      expect(await require('bcrypt').compare('newpassword123', stored)).toBe(true);
      expect(tx.passwordResetToken.update).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: 'prt-1' }, data: { usedAt: expect.any(Date) } }),
      );
      expect(tx.refreshToken.updateMany).toHaveBeenCalledWith({
        where: { userId: 'user-1', revokedAt: null },
        data: { revokedAt: expect.any(Date) },
      });
      expect(notifications.notify).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: 'user-1',
          type: 'PASSWORD_CHANGED',
          data: { reason: 'password_reset', changedAt: expect.any(String) },
          dedupeKey: 'password-changed:prt-1',
        }),
      );
    });

    it('rejects an unknown, used, or expired token with one generic 400, and writes nothing', async () => {
      // Used/expired rows are excluded by the lookup itself rather than by a
      // JS check, so "no row" is the single rejection path all three share.
      prisma.passwordResetToken.findFirst.mockResolvedValue(null);

      await expect(service.resetPassword('whatever', 'newpassword123')).rejects.toBeInstanceOf(
        BadRequestException,
      );
      expect(prisma.$transaction).not.toHaveBeenCalled();

      // The filter that makes an already-used or expired token unreachable.
      expect(prisma.passwordResetToken.findFirst.mock.calls[0][0].where).toEqual({
        tokenHash: expect.any(String),
        usedAt: null,
        expiresAt: { gt: expect.any(Date) },
      });
    });
  });
});
