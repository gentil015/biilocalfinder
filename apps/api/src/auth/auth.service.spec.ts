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
  let smsSender: { isConfigured: jest.Mock; send: jest.Mock };
  let auditLog: { log: jest.Mock };
  let passwords: { matches: jest.Mock; forget: jest.Mock };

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
      termsAcceptance: { create: jest.fn().mockResolvedValue({}) },
      passwordResetToken: {
        count: jest.fn().mockResolvedValue(0),
        create: jest.fn(),
        findFirst: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn(),
      },
    };
    emailSender = { send: jest.fn().mockResolvedValue(undefined) };
    notifications = { notify: jest.fn().mockResolvedValue(undefined) };
    smsSender = { isConfigured: jest.fn().mockReturnValue(true), send: jest.fn().mockResolvedValue({}) };
    auditLog = { log: jest.fn() };
    jwt = new JwtService();
    passwords = { matches: jest.fn(({ password, hash }) => bcrypt.compare(password, hash)), forget: jest.fn() };
    service = new AuthService(prisma, jwt, emailSender, notifications as any, smsSender, auditLog as any, passwords as any);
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
    const createdUser = { id: 'user-1', email: 'plumber@example.com', role: 'PROVIDER', firstName: 'Jean', lastName: 'Plumber' };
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

  describe('the email about a new user', () => {
    const user = { id: 'user-1', email: null, phone: '+250788123456', role: 'CLIENT', firstName: 'Aline', lastName: '<b>K</b>' };
    const signUp = () => {
      prisma.user.findFirst.mockResolvedValue(null);
      prisma.$transaction = jest.fn().mockResolvedValue(user);
      jest.spyOn(service as any, 'issueTokens').mockResolvedValue({ accessToken: 'a' });
      return service.register({ phone: '0788123456', password: 'password123', firstName: 'Aline', lastName: 'K', role: 'CLIENT' as any, ...termsAcceptance });
    };
    afterEach(() => delete process.env.ADMIN_CODE_EMAIL);

    it('goes to whoever runs the platform, and the sign-up works when it fails', async () => {
      process.env.ADMIN_CODE_EMAIL = 'keeper@example.com';
      emailSender.send.mockRejectedValue(new Error('mail server is down'));
      await expect(signUp()).resolves.toEqual({ accessToken: 'a' });
      expect(emailSender.send).toHaveBeenCalledTimes(1);
      const [email] = emailSender.send.mock.calls[0];
      expect(email).toMatchObject({ to: 'keeper@example.com', subject: expect.stringMatching(/^New client: Aline/) });
      expect(email.body).toContain('Phone: +250788123456');
      expect(email.body).toContain('/admin/users/user-1');
      expect(email.body).not.toContain('password123');
      expect(email.html).not.toContain('<b>K</b>');
    });

    it('is not sent when no inbox is chosen', async () => {
      await signUp();
      expect(emailSender.send).not.toHaveBeenCalled();
    });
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

      await service.requestPasswordReset({ email: 'a@example.com' });

      const { data } = prisma.passwordResetToken.create.mock.calls[0][0];
      const emailed = emailSender.send.mock.calls[0][0].body;
      expect(data.tokenHash).toMatch(/^[0-9a-f]{64}$/);
      expect(data.tokenHash).not.toContain(emailed);
      const code = /Your verification code: (\d{6})/.exec(emailed)![1];
      expect(code).toHaveLength(6);
      // Keyed HMAC, not a plain digest: the 6-digit space is trivially
      // reversible if a database dump contains only SHA-256(code).
      expect(data.tokenHash).toBe(
        require('crypto').createHmac('sha256', 'test-secret').update(`user-1:${code}`).digest('hex'),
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

      await service.requestPasswordReset({ email: 'a@example.com' });

      expect(prisma.passwordResetToken.updateMany).toHaveBeenCalledWith({
        where: { userId: 'user-1', usedAt: null },
        data: { usedAt: expect.any(Date) },
      });
    });

    it('answers identically for an unknown address, and sends nothing', async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      const result = await service.requestPasswordReset({ email: 'nobody@example.com' });

      expect(result).toEqual({
        success: true,
        message: 'If there is an account, a reset code has been sent.',
      });
      expect(emailSender.send).not.toHaveBeenCalled();
      expect(prisma.passwordResetToken.create).not.toHaveBeenCalled();
      expect(notifications.notify).not.toHaveBeenCalled();
    });

    it('still answers generically when the email provider fails, so SMTP state cannot enumerate accounts', async () => {
      prisma.user.findUnique.mockResolvedValue(user);
      prisma.passwordResetToken.create.mockResolvedValue({});
      emailSender.send.mockRejectedValue(new Error('SMTP down'));

      const result = await service.requestPasswordReset({ email: 'a@example.com' });

      expect(result).toEqual({
        success: true,
        message: 'If there is an account, a reset code has been sent.',
      });
    });

    const hashFor = (userId: string, code: string) =>
      require('crypto').createHmac('sha256', 'test-secret').update(`${userId}:${code}`).digest('hex');

    it('stops emailing codes past the hourly cap without revealing it', async () => {
      prisma.user.findUnique.mockResolvedValue(user);
      prisma.passwordResetToken.count.mockResolvedValue(5);

      await expect(service.requestPasswordReset({ email: 'a@example.com' })).resolves.toMatchObject({ success: true });
      expect(prisma.passwordResetToken.create).not.toHaveBeenCalled();
      expect(emailSender.send).not.toHaveBeenCalled();
    });

    describe('with a phone number', () => {
      const phoneOnly = { id: 'user-1', email: null, phone: '+250788123456', firstName: 'A', locale: 'rw' };

      beforeEach(() => prisma.passwordResetToken.create.mockResolvedValue({ id: 'prt-1' }));

      it('sends an SMS in the language of the account when the phone is all it has', async () => {
        prisma.user.findUnique.mockResolvedValue(phoneOnly);

        await expect(service.requestPasswordReset({ phone: '0788 123 456' })).resolves.toMatchObject({ sms: true });

        expect(prisma.user.findUnique.mock.calls[0][0].where).toEqual({ phone: '+250788123456' });
        expect(smsSender.send).toHaveBeenCalledWith({ to: '+250788123456', body: expect.stringMatching(/\d{6} ni kode/) });
        expect(emailSender.send).not.toHaveBeenCalled();
      });

      it('uses the email when there is one: a mistyped number must not open the account', async () => {
        prisma.user.findUnique.mockResolvedValue({ ...phoneOnly, email: 'a@example.com' });

        await service.requestPasswordReset({ phone: '0788123456' });

        expect(emailSender.send).toHaveBeenCalledTimes(1);
        expect(smsSender.send).not.toHaveBeenCalled();
      });

      it('says the same for known and unknown numbers when SMS is not set up', async () => {
        smsSender.isConfigured.mockReturnValue(false);
        prisma.user.findUnique.mockResolvedValueOnce(phoneOnly).mockResolvedValueOnce(null);

        const known = await service.requestPasswordReset({ phone: '0788123456' });
        const unknown = await service.requestPasswordReset({ phone: '0788000000' });

        expect(known).toEqual(unknown);
        expect(known).toMatchObject({ sms: false });
        expect(prisma.passwordResetToken.create).not.toHaveBeenCalled();
      });

      it('gives an admin a code only for an active account without an email', async () => {
        prisma.user.findUnique.mockResolvedValue({ ...phoneOnly, role: 'PROVIDER', status: 'ACTIVE' });
        await expect(service.createResetCodeForPhoneAccount('admin-1', 'user-1')).resolves.toMatchObject({
          code: expect.stringMatching(/^\d{6}$/),
          phone: '+250788123456',
        });
        expect(auditLog.log).toHaveBeenCalledWith('admin-1', 'PASSWORD_CODE_CREATED', 'User', 'user-1');

        for (const wrong of [{ email: 'a@example.com' }, { role: 'ADMIN' }, { status: 'SUSPENDED' }, { phone: null }]) {
          prisma.user.findUnique.mockResolvedValue({ ...phoneOnly, role: 'PROVIDER', status: 'ACTIVE', ...wrong });
          await expect(service.createResetCodeForPhoneAccount('admin-1', 'user-1')).rejects.toThrow('phone number and no email');
        }
        expect(prisma.passwordResetToken.create).toHaveBeenCalledTimes(1);
      });
    });

    it('resets the password, spends the code, and revokes every refresh token in one transaction', async () => {
      const tx = {
        user: { update: jest.fn().mockResolvedValue({}) },
        passwordResetToken: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
        refreshToken: { updateMany: jest.fn().mockResolvedValue({}) },
        assistantCode: { deleteMany: jest.fn() },
        assistantConnection: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
        assistantToken: { deleteMany: jest.fn() },
      };
      prisma.user.findUnique.mockResolvedValue({ id: 'user-1' });
      prisma.passwordResetToken.findFirst.mockResolvedValue({ id: 'prt-1', userId: 'user-1', tokenHash: hashFor('user-1', '123456') });
      prisma.passwordResetToken.updateMany.mockResolvedValue({ count: 1 });
      prisma.$transaction = jest.fn((cb: any) => cb(tx));

      await service.resetPassword({ email: 'a@example.com' }, '123456', 'newpassword123');

      // Looked up by account: a code can never match somebody else's reset.
      expect(prisma.passwordResetToken.findFirst.mock.calls[0][0].where).toEqual({
        userId: 'user-1',
        usedAt: null,
        expiresAt: { gt: expect.any(Date) },
      });
      // The new password is stored hashed, never in the clear.
      const stored = tx.user.update.mock.calls[0][0].data.passwordHash;
      expect(stored).not.toBe('newpassword123');
      expect(await require('bcrypt').compare('newpassword123', stored)).toBe(true);
      expect(tx.passwordResetToken.updateMany).toHaveBeenCalledWith({
        where: { id: 'prt-1', usedAt: null },
        data: { usedAt: expect.any(Date) },
      });
      expect(tx.refreshToken.updateMany).toHaveBeenCalledWith({
        where: { userId: 'user-1', revokedAt: null },
        data: { revokedAt: expect.any(Date) },
      });
      expect(tx.assistantToken.deleteMany).toHaveBeenCalledWith({ where: { connection: { userId: 'user-1' } } });
      expect(notifications.notify).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: 'user-1',
          type: 'PASSWORD_CHANGED',
          data: { reason: 'password_reset', changedAt: expect.any(String) },
          dedupeKey: 'password-changed:prt-1',
        }),
      );
    });

    it('gives one generic 400 for unknown account, no code, wrong code, and too many attempts', async () => {
      prisma.$transaction = jest.fn();
      const attempt = () => service.resetPassword({ email: 'a@example.com' }, '123456', 'newpassword123');
      const message = 'This reset code is invalid or has expired.';

      prisma.user.findUnique.mockResolvedValue(null);
      await expect(attempt()).rejects.toThrow(message);

      prisma.user.findUnique.mockResolvedValue({ id: 'user-1' });
      prisma.passwordResetToken.findFirst.mockResolvedValue(null);
      await expect(attempt()).rejects.toThrow(message);

      // Right digits, but issued to a different account.
      prisma.passwordResetToken.findFirst.mockResolvedValue({ id: 'prt-1', userId: 'user-1', tokenHash: hashFor('user-2', '123456') });
      prisma.passwordResetToken.updateMany.mockResolvedValue({ count: 1 });
      await expect(attempt()).rejects.toThrow(message);
      expect(prisma.passwordResetToken.updateMany).toHaveBeenCalledWith({
        where: { id: 'prt-1', usedAt: null, attempts: { lt: 5 } },
        data: { attempts: { increment: 1 } },
      });

      // Correct code after the allowance is spent.
      prisma.passwordResetToken.findFirst.mockResolvedValue({ id: 'prt-1', userId: 'user-1', tokenHash: hashFor('user-1', '123456') });
      prisma.passwordResetToken.updateMany.mockResolvedValue({ count: 0 });
      await expect(attempt()).rejects.toThrow(message);

      expect(prisma.$transaction).not.toHaveBeenCalled();
    });
  });

  describe('refresh', () => {
    const user = { id: 'user-1', email: 'a@example.com', role: 'CLIENT', status: 'ACTIVE' };
    const token = () => jwt.sign({ sub: 'user-1' }, { secret: 'test-refresh-secret', expiresIn: '1h' });

    beforeEach(() => {
      prisma.refreshToken.findFirst.mockResolvedValue({ id: 'rt-1', expiresAt: new Date(Date.now() + 60_000) });
      prisma.refreshToken.updateMany.mockResolvedValue({ count: 1 });
      prisma.user.findUnique.mockResolvedValue(user);
    });

    it('rotates to a new pair', async () => {
      await expect(service.refresh(token())).resolves.toHaveProperty('refreshToken');
      expect(prisma.refreshToken.updateMany).toHaveBeenCalledWith({
        where: { id: 'rt-1', revokedAt: null },
        data: { revokedAt: expect.any(Date) },
      });
    });

    it('issues nothing when a concurrent request already spent the token', async () => {
      prisma.refreshToken.updateMany.mockResolvedValue({ count: 0 });
      await expect(service.refresh(token())).rejects.toBeInstanceOf(UnauthorizedException);
      expect(prisma.refreshToken.create).not.toHaveBeenCalled();
    });

    it('does not renew a suspended account', async () => {
      prisma.accountRestriction.findFirst.mockResolvedValue({ id: 'r-1' });
      await expect(service.refresh(token())).rejects.toBeInstanceOf(UnauthorizedException);
      expect(prisma.refreshToken.create).not.toHaveBeenCalled();
    });
  });

  describe('admin login code', () => {
    const admin = { id: 'admin-1', email: 'admin@example.com', firstName: 'Ada', role: 'ADMIN', status: 'ACTIVE', googleSub: 'g-1', avatarUrl: 'x' };
    let codes: any[];

    beforeEach(async () => {
      codes = [];
      const user = { ...admin, passwordHash: await realBcryptHash('password123', 4) };
      prisma.user.findUnique.mockResolvedValue(user);
      prisma.user.update = jest.fn().mockResolvedValue(user);
      prisma.adminLoginCode = {
        count: jest.fn().mockResolvedValue(0),
        create: jest.fn(({ data }) => (codes.push({ id: `c${codes.length + 1}`, attempts: 0, usedAt: null, ...data }), Promise.resolve(codes.at(-1)))),
        findUnique: jest.fn(({ where }) => Promise.resolve({ ...codes.find((c) => c.id === where.id), user })),
        updateMany: jest.fn(({ where, data }) => {
          const row = codes.find((c) => c.id === where.id && !c.usedAt && (!where.expiresAt || c.expiresAt > new Date()) && (!where.attempts || c.attempts < where.attempts.lt));
          if (row) data.usedAt ? (row.usedAt = data.usedAt) : row.attempts++;
          return Promise.resolve({ count: row ? 1 : 0 });
        }),
      };
    });
    afterEach(() => delete process.env.ADMIN_CODE_EMAIL);

    const login = () => service.login({ email: 'admin@example.com', password: 'password123' }, 'Android').catch((e) => e.getResponse());
    const sentCode = () => /Your code: (\d{6})/.exec(emailSender.send.mock.calls.at(-1)[0].body)![1];

    it('gives no session for the right password alone, and sends the code to the chosen inbox', async () => {
      process.env.ADMIN_CODE_EMAIL = 'keeper@example.com';
      const step = await login();
      expect(step).toMatchObject({ code: 'ADMIN_CODE_REQUIRED', challenge: 'c1', sentTo: 'ke•••@example.com' });
      expect(JSON.stringify(step)).not.toContain(sentCode());
      expect(emailSender.send.mock.calls[0][0].to).toBe('keeper@example.com');
      expect(codes[0].codeHash).not.toContain(sentCode());
      expect(prisma.refreshToken.create).not.toHaveBeenCalled();
    });

    it('uses the email of the account when no inbox is chosen', async () => {
      await login();
      expect(emailSender.send.mock.calls[0][0].to).toBe('admin@example.com');
    });

    it('asks for the code with Google too', async () => {
      const identity = { sub: 'g-1', email: 'admin@example.com', emailVerified: true, firstName: 'A', lastName: 'B' };
      await expect(service.authenticateWithGoogle(identity as any, { idToken: 'x' } as any)).rejects.toMatchObject({ status: 403 });
      expect(prisma.refreshToken.create).not.toHaveBeenCalled();
    });

    it('opens the session with the code, one time', async () => {
      const { challenge } = await login();
      await expect(service.loginWithAdminCode(challenge, sentCode())).resolves.toHaveProperty('accessToken');
      await expect(service.loginWithAdminCode(challenge, sentCode())).rejects.toBeInstanceOf(UnauthorizedException);
    });

    it('stops after 5 wrong codes, also for the right one', async () => {
      const { challenge } = await login();
      const wrong = sentCode() === '000000' ? '000001' : '000000';
      for (let i = 0; i < 5; i++) await expect(service.loginWithAdminCode(challenge, wrong)).rejects.toBeInstanceOf(UnauthorizedException);
      await expect(service.loginWithAdminCode(challenge, sentCode())).rejects.toBeInstanceOf(UnauthorizedException);
    });

    it('refuses an old code, and an admin who was blocked in the meantime', async () => {
      const { challenge } = await login();
      codes[0].expiresAt = new Date(Date.now() - 1);
      await expect(service.loginWithAdminCode(challenge, sentCode())).rejects.toBeInstanceOf(UnauthorizedException);
      const next = await login();
      prisma.accountRestriction.findFirst.mockResolvedValue({ id: 'r' });
      await expect(service.loginWithAdminCode(next.challenge, sentCode())).rejects.toBeInstanceOf(UnauthorizedException);
    });

    it('lets nobody in when the email cannot be sent', async () => {
      emailSender.send.mockRejectedValue(new Error('smtp'));
      await expect(service.login({ email: 'admin@example.com', password: 'password123' })).rejects.toThrow('smtp');
      expect(prisma.refreshToken.create).not.toHaveBeenCalled();
    });
  });
});
