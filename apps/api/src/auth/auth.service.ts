import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Prisma, RestrictionType, type User } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { endAssistants } from '../mcp/oauth/end-assistants';
import { slugify } from '../common/utils/slugify';
import { RegisterDto, REGISTERABLE_ROLES, type RegisterableRole } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { GoogleAuthDto } from './dto/google-auth.dto';
import { GoogleCompleteRegistrationDto } from './dto/google-complete-registration.dto';
import { VerifiedGoogleIdentity } from './google-auth.service';
import { adminLoginCodeEmail, newUserEmail, passwordResetCodeEmail } from './auth-email-templates';
import { passwordResetCodeSms } from './auth-sms-templates';
import { AccountContactDto } from './dto/account-contact.dto';
import { EMAIL_SENDER, EmailSender } from '../notifications/channels/email-sender';
import { SMS_SENDER, SmsSender } from '../notifications/channels/sms-sender';
import { NotificationsService } from '../notifications/notifications.service';
import { ACCEPTED_TERMS_VERSIONS, TERMS_DOCUMENT_TYPE } from '../legal/terms.constants';
import { normalizeCountryCode, DEFAULT_COUNTRY_CODE } from '../common/country';
import { normalizePhone } from '../common/phone';
import { keepAwake } from '../common/utils/background';
import { AuditLogService } from '../common/services/audit-log.service';
import { PasswordGuardService } from '../common/services/password-guard.service';

const ACCESS_EXPIRES_IN = process.env.JWT_ACCESS_EXPIRES_IN ?? '15m';
const REFRESH_EXPIRES_IN = process.env.JWT_REFRESH_EXPIRES_IN ?? '30d';
const REFRESH_EXPIRES_MS = 30 * 24 * 60 * 60 * 1000;
const PASSWORD_RESET_EXPIRES_MS =
  Number(process.env.PASSWORD_RESET_EXPIRES_MINUTES ?? 10) * 60 * 1000;
const GOOGLE_ONBOARDING_EXPIRES_IN = process.env.GOOGLE_ONBOARDING_EXPIRES_IN ?? '10m';

// Returned verbatim whether or not the address belongs to an account — see
// requestPasswordReset for why that uniformity is the whole point.
const RESET_REQUEST_RESPONSE = {
  success: true,
  message: 'If there is an account, a reset code has been sent.',
};

// Floor on how long the request endpoint takes, so "account exists" (a DB
// write plus an SMTP round trip) isn't distinguishable from "account doesn't
// exist" (one indexed read) purely by response time.
const RESET_REQUEST_MIN_MS = 300;

// A reset code is only six digits, so its strength comes entirely from how few
// guesses anyone gets. Both limits are per account, not per IP: the throttler
// alone cannot stop a guess spread over many addresses.
const RESET_MAX_ATTEMPTS = 5;
const RESET_MAX_REQUESTS_PER_HOUR = 5;

// The same for the code of an admin login. Each login has its own code, so a
// second one, or someone else with the password, does not spoil the first.
const ADMIN_CODE_EXPIRES_MS = 10 * 60 * 1000;
const ADMIN_CODE_MAX_ATTEMPTS = 5;
const ADMIN_CODES_PER_HOUR = 10;

/** "ke•••@example.com": enough to know which inbox to open. */
const maskEmail = (email: string) => email.replace(/^(.{1,2})[^@]*/, '$1•••');

// Compared against when no account matches, so "unknown address" costs the
// same bcrypt work as "wrong password" and cannot be told apart by timing.
let dummyPasswordHash: Promise<string> | undefined;
function getDummyPasswordHash(): Promise<string> {
  dummyPasswordHash ??= bcrypt.hash(crypto.randomBytes(32).toString('hex'), 12);
  return dummyPasswordHash;
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private prisma: PrismaService,
    private jwt: JwtService,
    @Inject(EMAIL_SENDER) private emailSender: EmailSender,
    private notifications: NotificationsService,
    @Inject(SMS_SENDER) private smsSender: SmsSender,
    private auditLog: AuditLogService,
    private passwords: PasswordGuardService,
  ) {}

  async register(dto: RegisterDto) {
    // Defense in depth: never rely on DTO validation alone for something
    // this sensitive. Even if a future change loosens the DTO, self-
    // registration as ADMIN (or anything outside the two public roles)
    // stays impossible here.
    if (!REGISTERABLE_ROLES.includes(dto.role)) {
      throw new BadRequestException('Invalid role for self-registration');
    }
    if (dto.termsAccepted !== true || !ACCEPTED_TERMS_VERSIONS.includes(dto.termsVersion ?? '')) {
      throw new BadRequestException('You must accept the current Terms and Conditions to register');
    }

    const countryCode = normalizeCountryCode((dto as any).countryCode ?? DEFAULT_COUNTRY_CODE);
    const phone = normalizePhone(dto.phone, countryCode);
    const email = dto.email?.trim().toLowerCase() || undefined;
    if (!email && !phone) {
      throw new BadRequestException('Enter an email address or phone number');
    }

    const existing = await this.prisma.user.findFirst({
      where: { OR: [...(email ? [{ email }] : []), ...(phone ? [{ phone }] : [])] },
    });
    if (existing) {
      throw new ConflictException('Email or phone already registered');
    }

    const passwordHash = await bcrypt.hash(dto.password, 12);

    // A PROVIDER signup now needs a Workspace (owner identity) as well as
    // the Provider profile row, since Provider.workspaceId is a required
    // 1:1 link (see docs/WORKSPACES.md) — done as one transaction so a
    // signup either produces a complete, usable workspace or nothing at
    // all, never a Provider stuck with no workspace.
    let user;
    try {
      user = await this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
        const created = await tx.user.create({
          data: {
            email,
            phone,
            passwordHash,
            firstName: dto.firstName,
            lastName: dto.lastName,
            role: dto.role,
            countryCode,
            clientProfile: { create: {} },
          },
        });
        await tx.termsAcceptance.create({
          data: {
            userId: created.id,
            documentType: TERMS_DOCUMENT_TYPE,
            version: dto.termsVersion,
            accountRole: created.role,
          },
        });
        const registrationEvent = await tx.securityEvent.create({
          data: {
            userId: created.id,
            eventType: 'USER_REGISTERED',
            dedupeKey: `registration:${created.id}`,
          },
        });
        await tx.riskAssessment.create({
          data: {
            userId: created.id,
            sourceEventId: registrationEvent.id,
            riskScore: 0,
            riskLevel: 'LOW',
            assessmentVersion: 'v1',
            summary: 'Account registered. No automated fraud finding was made.',
          },
        });

        await this.acceptPendingInvites(tx, created.id, created.email);
        if (dto.role === 'PROVIDER') await this.createProviderWorkspace(tx, created.id, `${dto.firstName} ${dto.lastName}`.trim(), countryCode);

        return created;
      });
    } catch (err) {
      // The duplicate pre-check above is a read, so it cannot see a
      // registration racing it. The unique indexes decide instead, and
      // without this the loser got a raw 500 instead of the 409 it means.
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        throw new ConflictException('Email or phone already registered');
      }
      throw err;
    }

    await this.welcome(user, 'password');

    return this.issueTokens(user.id, user.email, user.role);
  }

  /** The new user gets a welcome; whoever runs the platform gets an email. */
  private async welcome(user: User, source: 'password' | 'google') {
    const to = process.env.ADMIN_CODE_EMAIL?.trim();
    if (to) {
      // After the answer: a slow or failing mail server must not stop a sign-up. The sender logs a failure.
      keepAwake(this.emailSender.send(newUserEmail(to, user, source)).catch(() => undefined));
    }
    await this.notifications.notify({
      userId: user.id,
      type: 'ACCOUNT_WELCOME',
      title: 'Welcome to Bii LocalFinder',
      body: 'Your account is ready. Complete your profile to get started.',
      data: { role: user.role, source, firstName: user.firstName, lastName: user.lastName },
      dedupeKey: `account-welcome:${user.id}`,
    });
  }

  // Mirrors the slug de-duplication in
  // prisma/manual-sql/008_workspaces.sql's backfill — kept in sync so a
  // brand-new signup and a pre-existing-provider backfill produce slugs
  // the same way.
  private async uniqueWorkspaceSlug(tx: Prisma.TransactionClient, name: string): Promise<string> {
    const base = slugify(name) || 'workspace';
    let candidate = base;
    let suffix = 1;
    while (await tx.workspace.findUnique({ where: { slug: candidate } })) {
      suffix += 1;
      candidate = `${base}-${suffix}`;
    }
    return candidate;
  }

  async login(dto: LoginDto, deviceName = 'a new device', place = '') {
    const countryCode = normalizeCountryCode(dto.countryCode ?? DEFAULT_COUNTRY_CODE);
    const phone = dto.phone ? normalizePhone(dto.phone, countryCode) : undefined;
    const email = dto.email?.trim().toLowerCase();
    if (!email && !phone) throw new UnauthorizedException('Invalid credentials');
    const user = email
      ? await this.prisma.user.findUnique({ where: { email } })
      : await this.prisma.user.findFirst({ where: { phone } });
    const valid = await this.passwords.matches(
      { account: user?.id ?? email ?? phone!, place, password: dto.password, hash: user?.passwordHash ?? (await getDummyPasswordHash()) },
      () => this.warnAboutGuesses(user?.id),
    );
    if (!user || !user.passwordHash || !valid) throw new UnauthorizedException('Invalid credentials');

    await this.assertAccountActive(user.id, user.status);
    return this.startSession(user, deviceName, 'password');
  }

  /**
   * Every login ends here, with a password or with Google. An admin first types
   * the code from the email: the right password alone opens nothing.
   */
  private async startSession(user: Pick<User, 'id' | 'email' | 'firstName' | 'role'>, deviceName: string, method: 'password' | 'google') {
    if (user.role === 'ADMIN') throw await this.askForAdminCode(user, deviceName);
    const session = await this.issueTokens(user.id, user.email, user.role);
    await this.notifyNewLogin(user.id, deviceName, method);
    return session;
  }

  private async askForAdminCode(user: Pick<User, 'id' | 'email' | 'firstName'>, deviceName: string) {
    // One inbox for all admins, set by whoever runs the platform; it can be
    // another one than the address people log in with.
    const to = process.env.ADMIN_CODE_EMAIL?.trim() || user.email;
    if (!to) throw new ServiceUnavailableException('This admin account has no email for the code.');
    const recent = await this.prisma.adminLoginCode.count({
      where: { userId: user.id, createdAt: { gte: new Date(Date.now() - 60 * 60 * 1000) } },
    });
    if (recent >= ADMIN_CODES_PER_HOUR) {
      throw new HttpException('Too many codes were sent. Wait one hour.', HttpStatus.TOO_MANY_REQUESTS);
    }
    const code = crypto.randomInt(0, 1_000_000).toString().padStart(6, '0');
    const { id } = await this.prisma.adminLoginCode.create({
      data: { userId: user.id, codeHash: this.hashAdminCode(user.id, code), expiresAt: new Date(Date.now() + ADMIN_CODE_EXPIRES_MS) },
    });
    await this.emailSender.send(adminLoginCodeEmail(to, user.firstName, code, deviceName));
    return new ForbiddenException({
      message: 'We sent a code by email. Type it to finish logging in. If you do not see where, update the app.',
      code: 'ADMIN_CODE_REQUIRED',
      challenge: id,
      sentTo: maskEmail(to),
    });
  }

  async loginWithAdminCode(challenge: string, code: string, deviceName = 'a new device') {
    const invalid = () => new UnauthorizedException('This code is wrong or too old. Try again, or ask for a new one.');
    // Spent before the check, as in resetPassword.
    const attempt = await this.prisma.adminLoginCode.updateMany({
      where: { id: challenge, usedAt: null, expiresAt: { gt: new Date() }, attempts: { lt: ADMIN_CODE_MAX_ATTEMPTS } },
      data: { attempts: { increment: 1 } },
    });
    if (attempt.count !== 1) throw invalid();
    const stored = await this.prisma.adminLoginCode.findUnique({ where: { id: challenge }, include: { user: true } });
    if (!stored) throw invalid();
    const expected = Buffer.from(stored.codeHash, 'hex');
    const actual = Buffer.from(this.hashAdminCode(stored.userId, code), 'hex');
    if (expected.length !== actual.length || !crypto.timingSafeEqual(expected, actual)) throw invalid();

    const { user } = stored;
    await this.assertAccountActive(user.id, user.status);
    const used = await this.prisma.adminLoginCode.updateMany({ where: { id: challenge, usedAt: null }, data: { usedAt: new Date() } });
    if (used.count !== 1) throw invalid();

    const session = await this.issueTokens(user.id, user.email, user.role);
    await this.notifyNewLogin(user.id, deviceName, 'password');
    return session;
  }

  private async warnAboutGuesses(userId?: string) {
    if (!userId) return;
    await this.notifications.notify({
      userId,
      type: 'SECURITY_ALERT',
      title: 'Security alert',
      body: 'Someone typed a wrong password for your account many times. We stopped them for 15 minutes.',
      data: { reason: 'Someone typed a wrong password for your account many times. We stopped them for 15 minutes.' },
      // At most one in an hour, however long it goes on.
      dedupeKey: `password-guesses:${userId}:${Math.floor(Date.now() / 3_600_000)}`,
    });
  }

  private async notifyNewLogin(userId: string, deviceName: string, method: 'password' | 'google') {
    await this.notifications.notify({
      userId,
      type: 'NEW_LOGIN',
      title: 'New sign-in',
      body: `Your account was signed in from ${deviceName}.`,
      data: { deviceName, loginAt: new Date().toISOString(), method },
      dedupeKey: `new-login:${userId}:${Date.now()}`,
    });
  }

  async authenticateWithGoogle(identity: VerifiedGoogleIdentity, dto: GoogleAuthDto, deviceName = 'a new device') {
    const existingBySub = await this.prisma.user.findUnique({ where: { googleSub: identity.sub } });
    if (existingBySub) {
      await this.assertAccountActive(existingBySub.id, existingBySub.status);
      // Google verified *its* address, not necessarily the account's billing
      // address (a user may link a Gmail that differs from their BII email).
      // Only promote emailVerified when the two actually match.
      const emailsMatch = existingBySub.email.toLowerCase() === identity.email.toLowerCase();
      const updated = await this.prisma.user.update({
        where: { id: existingBySub.id },
        data: {
          googleEmail: identity.email,
          ...(emailsMatch ? { emailVerified: true } : {}),
          ...(existingBySub.avatarUrl ? {} : identity.avatarUrl ? { avatarUrl: identity.avatarUrl } : {}),
        },
      });
      return this.startSession(updated, deviceName, 'google');
    }

    const existingByEmail = await this.prisma.user.findUnique({ where: { email: identity.email } });
    if (existingByEmail) {
      if (existingByEmail.googleSub && existingByEmail.googleSub !== identity.sub) {
        throw new ConflictException('This account is linked to a different Google account');
      }
      if (!existingByEmail.passwordHash) {
        throw new ConflictException('This account cannot be linked with a password. Contact support.');
      }
      // Security: never silently link a Google identity just because emails match.
      // The client must explicitly confirm account ownership by calling /auth/google/link
      // with the account password.
      throw new ConflictException({
        message: 'An account with this email already exists. Sign in with your password to link Google.',
        code: 'GOOGLE_LINK_REQUIRED',
        email: existingByEmail.email,
      });
    }

    if (this.canCompleteGoogleRegistration(dto)) {
      return this.registerWithGoogle(identity, dto);
    }

    // New Google user: require explicit role selection before creating an account.
    // No app session/JWT is issued until onboarding is completed.
    return {
      requiresOnboarding: true as const,
      code: 'GOOGLE_ONBOARDING_REQUIRED' as const,
      onboardingToken: this.createGoogleOnboardingToken(identity),
      email: identity.email,
      firstName: identity.firstName,
      lastName: identity.lastName,
    };
  }

  async completeGoogleRegistration(dto: GoogleCompleteRegistrationDto, deviceName = 'a new device') {
    const identity = this.verifyGoogleOnboardingToken(dto.onboardingToken);

    const existingBySub = await this.prisma.user.findUnique({ where: { googleSub: identity.sub } });
    if (existingBySub) {
      await this.assertAccountActive(existingBySub.id, existingBySub.status);
      return this.startSession(existingBySub, deviceName, 'google');
    }

    const existingByEmail = await this.prisma.user.findUnique({ where: { email: identity.email } });
    if (existingByEmail) {
      if (existingByEmail.googleSub && existingByEmail.googleSub !== identity.sub) {
        throw new ConflictException('This account is linked to a different Google account');
      }
      if (!existingByEmail.passwordHash) {
        throw new ConflictException('This account cannot be linked with a password. Contact support.');
      }
      throw new ConflictException({
        message: 'An account with this email already exists. Sign in with your password to link Google.',
        code: 'GOOGLE_LINK_REQUIRED',
        email: existingByEmail.email,
      });
    }

    return this.registerWithGoogle(identity, {
      idToken: '',
      role: dto.role,
      termsAccepted: dto.termsAccepted,
      termsVersion: dto.termsVersion,
    });
  }

  private canCompleteGoogleRegistration(dto: GoogleAuthDto): boolean {
    return Boolean(
      dto.role &&
        REGISTERABLE_ROLES.includes(dto.role) &&
        dto.termsAccepted === true &&
        ACCEPTED_TERMS_VERSIONS.includes(dto.termsVersion ?? ''),
    );
  }

  private createGoogleOnboardingToken(identity: VerifiedGoogleIdentity): string {
    return this.jwt.sign(
      {
        purpose: 'google_onboarding',
        sub: identity.sub,
        email: identity.email,
        emailVerified: identity.emailVerified,
        firstName: identity.firstName,
        lastName: identity.lastName,
        avatarUrl: identity.avatarUrl,
      },
      { secret: this.googleOnboardingSecret(), expiresIn: GOOGLE_ONBOARDING_EXPIRES_IN },
    );
  }

  private verifyGoogleOnboardingToken(token: string): VerifiedGoogleIdentity {
    try {
      const payload = this.jwt.verify(token, { secret: this.googleOnboardingSecret(), algorithms: ['HS256'] }) as {
        purpose?: string;
        sub?: string;
        email?: string;
        emailVerified?: boolean;
        firstName?: string;
        lastName?: string;
        avatarUrl?: string;
      };
      if (payload.purpose !== 'google_onboarding' || !payload.sub || !payload.email) {
        throw new UnauthorizedException('Invalid Google onboarding session');
      }
      if (payload.emailVerified !== true) {
        throw new UnauthorizedException('Google email is not verified');
      }
      return {
        sub: payload.sub,
        email: payload.email.toLowerCase(),
        emailVerified: true,
        firstName: payload.firstName?.trim() || 'BII',
        lastName: payload.lastName?.trim() || 'User',
        avatarUrl: payload.avatarUrl,
      };
    } catch (err) {
      if (err instanceof UnauthorizedException) throw err;
      throw new UnauthorizedException('Google onboarding session expired. Please continue with Google again.');
    }
  }

  private googleOnboardingSecret(): string {
    return process.env.GOOGLE_ONBOARDING_SECRET || process.env.JWT_REFRESH_SECRET || process.env.JWT_SECRET || 'dev-secret';
  }

  async linkGoogleToExistingAccount(identity: VerifiedGoogleIdentity, password: string, deviceName = 'a new device', place = '') {
    const user = await this.prisma.user.findUnique({ where: { email: identity.email } });
    if (!user || !user.passwordHash) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const valid = await this.passwords.matches({ account: user.id, place, password, hash: user.passwordHash }, () => this.warnAboutGuesses(user.id));
    if (!valid) throw new UnauthorizedException('Invalid credentials');

    if (user.googleSub && user.googleSub !== identity.sub) {
      throw new ConflictException('This account is linked to a different Google account');
    }
    if (!user.googleSub) {
      const existingBySub = await this.prisma.user.findUnique({ where: { googleSub: identity.sub } });
      if (existingBySub && existingBySub.id !== user.id) {
        throw new ConflictException('This Google account is already linked to another BII LocalFinder account');
      }
    }

    await this.assertAccountActive(user.id, user.status);
    const linked = await this.prisma.user.update({
      where: { id: user.id },
      data: {
        googleSub: identity.sub,
        googleEmail: identity.email,
        emailVerified: true,
        ...(user.avatarUrl ? {} : identity.avatarUrl ? { avatarUrl: identity.avatarUrl } : {}),
      },
    });
    return this.startSession(linked, deviceName, 'google');
  }

  /**
   * Whether the signed-in account can sign in with Google, and what it is
   * linked to. Deliberately scoped to the caller — never accepts a user id.
   */
  async getGoogleLinkStatus(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { googleSub: true, googleEmail: true, passwordHash: true },
    });
    if (!user) throw new UnauthorizedException('Invalid session');
    return {
      linked: Boolean(user.googleSub),
      googleEmail: user.googleSub ? user.googleEmail : null,
      hasPassword: Boolean(user.passwordHash),
    };
  }

  /**
   * Connect Google from an already-authenticated session (Account →
   * Sign-in & security). The session proves ownership of the BII account, so
   * a password is not required here — unlike the login collision flow, which
   * has to prove ownership before touching an existing account.
   */
  async connectGoogleToAccount(userId: string, identity: VerifiedGoogleIdentity) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        status: true,
        googleSub: true,
        avatarUrl: true,
      },
    });
    if (!user) throw new UnauthorizedException('Invalid session');
    await this.assertAccountActive(user.id, user.status);

    // Idempotent: clicking connect again with the same Google account is safe.
    if (user.googleSub === identity.sub) return this.getGoogleLinkStatus(userId);
    if (user.googleSub) {
      throw new ConflictException('This account is already linked to a different Google account');
    }

    const [existingBySub, existingByEmail] = await Promise.all([
      this.prisma.user.findUnique({ where: { googleSub: identity.sub }, select: { id: true } }),
      this.prisma.user.findUnique({ where: { email: identity.email }, select: { id: true } }),
    ]);
    if (existingBySub && existingBySub.id !== user.id) {
      throw new ConflictException('This Google account is already linked to another BII LocalFinder account');
    }
    // Linking a Google account that belongs to a *different* BII account
    // would make the same Google identity resolve to two accounts and is the
    // seed of an account-confusion attack. Require the user to link it from
    // the account that owns that email instead.
    if (existingByEmail && existingByEmail.id !== user.id) {
      throw new ConflictException(
        'This Google account belongs to a different BII LocalFinder account. Sign in to that account to link Google.',
      );
    }

    const emailsMatch = user.email.toLowerCase() === identity.email.toLowerCase();
    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        googleSub: identity.sub,
        googleEmail: identity.email,
        // Only mark the *account* email verified when Google confirmed the
        // same address. Linking an alternate Gmail must not verify the
        // account's own inbox.
        ...(emailsMatch ? { emailVerified: true } : {}),
        ...(user.avatarUrl ? {} : identity.avatarUrl ? { avatarUrl: identity.avatarUrl } : {}),
      },
    });
    await this.notifySecurityChange(
      user.id,
      `Google sign-in was linked to ${identity.email}.`,
      'google-linked',
    );
    return this.getGoogleLinkStatus(userId);
  }

  /**
   * Remove Google as a sign-in method. Refuses to leave the account with no
   * way in, and requires the password to confirm the change.
   */
  async disconnectGoogleFromAccount(userId: string, password?: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, googleSub: true, googleEmail: true, passwordHash: true },
    });
    if (!user) throw new UnauthorizedException('Invalid session');
    if (!user.googleSub) return this.getGoogleLinkStatus(userId);
    if (!user.passwordHash) {
      throw new BadRequestException(
        'Set a password before disconnecting Google so you can still sign in.',
      );
    }
    if (!password) throw new BadRequestException('Enter your password to disconnect Google.');

    const valid = await this.passwords.matches({ account: user.id, place: 'logged-in', password, hash: user.passwordHash });
    if (!valid) throw new UnauthorizedException('Invalid password');

    await this.prisma.user.update({
      where: { id: user.id },
      data: { googleSub: null, googleEmail: null },
    });
    await this.notifySecurityChange(
      user.id,
      `Google sign-in was disconnected from ${user.googleEmail ?? 'this account'}.`,
      'google-unlinked',
    );
    return this.getGoogleLinkStatus(userId);
  }

  private async notifySecurityChange(userId: string, reason: string, dedupePrefix: string) {
    await this.notifications.notify({
      userId,
      type: 'SECURITY_ALERT',
      title: 'Security alert',
      body: reason,
      data: { reason },
      dedupeKey: `${dedupePrefix}:${userId}:${Date.now()}`,
    });
  }

  private async registerWithGoogle(identity: VerifiedGoogleIdentity, dto: GoogleAuthDto) {
    const role = dto.role;
    if (!role || !REGISTERABLE_ROLES.includes(role)) {
      throw new BadRequestException('Select an account type to continue with Google');
    }
    if (dto.termsAccepted !== true || !ACCEPTED_TERMS_VERSIONS.includes(dto.termsVersion ?? '')) {
      throw new BadRequestException('You must accept the current Terms and Conditions to register');
    }
    const countryCode = normalizeCountryCode((dto as any).countryCode ?? DEFAULT_COUNTRY_CODE);

    let user;
    try {
      user = await this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
        const created = await tx.user.create({
          data: {
            email: identity.email,
            googleSub: identity.sub,
            googleEmail: identity.email,
            passwordHash: null,
            firstName: identity.firstName,
            lastName: identity.lastName,
            avatarUrl: identity.avatarUrl,
            role,
            emailVerified: true,
            countryCode,
            clientProfile: { create: {} },
          },
        });

        await tx.termsAcceptance.create({
          data: {
            userId: created.id,
            documentType: TERMS_DOCUMENT_TYPE,
            version: dto.termsVersion as string,
            accountRole: created.role,
          },
        });

        const registrationEvent = await tx.securityEvent.create({
          data: {
            userId: created.id,
            eventType: 'USER_REGISTERED',
            dedupeKey: `registration:${created.id}`,
          },
        });
        await tx.riskAssessment.create({
          data: {
            userId: created.id,
            sourceEventId: registrationEvent.id,
            riskScore: 0,
            riskLevel: 'LOW',
            assessmentVersion: 'v1',
            summary: 'Account registered via Google. No automated fraud finding was made.',
          },
        });

        await this.acceptPendingInvites(tx, created.id, created.email);
        if (role === 'PROVIDER') await this.createProviderWorkspace(tx, created.id, `${created.firstName} ${created.lastName}`.trim(), countryCode);
        return created;
      });
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        throw new ConflictException('An account with this email already exists');
      }
      throw err;
    }

    await this.welcome(user, 'google');

    return this.issueTokens(user.id, user.email, user.role);
  }

  private async assertAccountActive(userId: string, status: string) {
    if (status !== 'ACTIVE') throw new UnauthorizedException('Account is not active');
    const suspension = await this.prisma.accountRestriction.findFirst({
      where: {
        userId,
        status: 'ACTIVE',
        restrictionType: { in: [RestrictionType.TEMPORARY_SUSPENSION, RestrictionType.PERMANENT_SUSPENSION] },
        OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
      },
      select: { id: true },
    });
    if (suspension) throw new UnauthorizedException('Account access is temporarily restricted');
  }

  private async acceptPendingInvites(tx: Prisma.TransactionClient, userId: string, email: string | null) {
    if (!email) return;
    const pendingInvites = await tx.workspaceInvitation.findMany({
      where: { email: email.toLowerCase(), acceptedAt: null, revokedAt: null, expiresAt: { gt: new Date() } },
      select: { workspaceId: true, role: true },
    });
    for (const invite of pendingInvites) {
      const existingMembership = await tx.workspaceMembership.findUnique({
        where: { workspaceId_userId: { workspaceId: invite.workspaceId, userId } },
      });
      if (!existingMembership) {
        await tx.workspaceMembership.create({
          data: { workspaceId: invite.workspaceId, userId, role: invite.role, status: 'INVITED', invitedEmail: email.toLowerCase(), invitedAt: new Date() },
        });
      }
    }
  }

  private async createProviderWorkspace(tx: Prisma.TransactionClient, userId: string, businessName: string, countryCode = DEFAULT_COUNTRY_CODE) {
    const workspace = await tx.workspace.create({
      data: { name: businessName, slug: await this.uniqueWorkspaceSlug(tx, businessName), type: 'INDIVIDUAL', ownerId: userId },
    });
    await tx.provider.create({ data: { userId, workspaceId: workspace.id, businessName, countryCode } });
    await tx.workspaceMembership.create({
      data: { workspaceId: workspace.id, userId, role: 'OWNER', status: 'ACTIVE', joinedAt: new Date() },
    });
  }

  async refresh(refreshToken: string) {
    let payload: { sub: string };
    try {
      payload = this.jwt.verify(refreshToken, {
        secret: process.env.JWT_REFRESH_SECRET,
        algorithms: ['HS256'],
      });
    } catch {
      throw new UnauthorizedException('Invalid refresh token');
    }

    const tokenHash = this.hashToken(refreshToken);
    const stored = await this.prisma.refreshToken.findFirst({
      where: { userId: payload.sub, tokenHash, revokedAt: null },
    });
    if (!stored || stored.expiresAt < new Date()) {
      throw new UnauthorizedException('Refresh token expired or revoked');
    }

    // Rotation: revoke the used token, issue a brand new pair. The claim is
    // conditional so two concurrent uses of one token (a replayed copy racing
    // the owner) can never both mint a session.
    const claimed = await this.prisma.refreshToken.updateMany({
      where: { id: stored.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    if (claimed.count !== 1) throw new UnauthorizedException('Refresh token expired or revoked');

    const user = await this.prisma.user.findUnique({ where: { id: payload.sub } });
    if (!user) throw new UnauthorizedException('Invalid refresh token');
    await this.assertAccountActive(user.id, user.status);
    return this.issueTokens(user.id, user.email, user.role);
  }

  async logout(userId: string, refreshToken: string) {
    const tokenHash = this.hashToken(refreshToken);
    await this.prisma.refreshToken.updateMany({
      where: { userId, tokenHash, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    return { success: true };
  }

  // Password reset: issues a single-use, short-lived, randomly generated
  // code and sends it by email or SMS. Two properties matter more than anything
  // else here:
  //
  //  1. No account enumeration. An unknown address and a known one produce
  //     the same body, the same status, and (see RESET_REQUEST_MIN_MS)
  //     roughly the same duration. A caller must not be able to turn this
  //     endpoint into "does this person have an account here".
  //  2. Only a hash of the token is stored, matching RefreshToken and
  //     ContactVerificationCode. Read access to the database must not be
  //     enough to reset anyone's password.
  //
  // The code goes to the email of the account. A phone number is never checked
  // when it is added, so a typing mistake there must not open the account to a
  // stranger: an SMS goes out only when the phone is all the account has.
  async requestPasswordReset(contact: AccountContactDto) {
    const where = this.contactWhere(contact);
    const startedAt = Date.now();
    try {
      const user = await this.prisma.user.findUnique({
        where,
        select: { id: true, email: true, phone: true, firstName: true, locale: true },
      });
      const smsReady = this.smsSender.isConfigured();
      // The same for every phone number, so it tells nothing about an account.
      const response = contact.email ? RESET_REQUEST_RESPONSE : { ...RESET_REQUEST_RESPONSE, sms: smsReady };

      const recentRequests = user
        ? await this.prisma.passwordResetToken.count({
            where: { userId: user.id, createdAt: { gte: new Date(Date.now() - 60 * 60 * 1000) } },
          })
        : 0;

      // Over the hourly cap the caller still gets the uniform response below;
      // saying otherwise would reveal that the account exists.
      if (user && (user.email || smsReady) && recentRequests < RESET_MAX_REQUESTS_PER_HOUR) {
        const { id: tokenId, code } = await this.newResetCode(user.id);

        await this.notifications.notify({
          userId: user.id,
          type: 'PASSWORD_RESET_REQUESTED',
          title: 'Password reset requested',
          body: 'A password reset was requested for your account.',
          data: { requestedAt: new Date().toISOString() },
          dedupeKey: `password-reset-requested:${tokenId}`,
        });

        try {
          if (user.email) await this.emailSender.send(passwordResetCodeEmail(user.email, user.firstName, code));
          else await this.smsSender.send(passwordResetCodeSms(user.phone as string, user.locale, code));
        } catch (err) {
          // Swallowed on purpose. Letting a failure to send become a 503 would
          // hand back an oracle: real accounts would fail while unknown
          // addresses still returned 200. Better to tell the user the same
          // thing either way and shout about it here.
          this.logger.error(`Password reset code not sent to ${user.id}: ${(err as Error).message}`);
        }
      }

      return response;
    } finally {
      const elapsed = Date.now() - startedAt;
      if (elapsed < RESET_REQUEST_MIN_MS) {
        await new Promise((resolve) => setTimeout(resolve, RESET_REQUEST_MIN_MS - elapsed));
      }
    }
  }

  /** Retires the older codes first: only the newest one can ever work. */
  private async newResetCode(userId: string) {
    await this.prisma.passwordResetToken.updateMany({ where: { userId, usedAt: null }, data: { usedAt: new Date() } });
    const code = crypto.randomInt(0, 1_000_000).toString().padStart(6, '0');
    const { id } = await this.prisma.passwordResetToken.create({
      data: {
        userId,
        tokenHash: this.hashResetCode(userId, code),
        expiresAt: new Date(Date.now() + PASSWORD_RESET_EXPIRES_MS),
      },
    });
    return { id, code };
  }

  /**
   * For an admin who calls the owner of an account that has only a phone
   * number. Every other account gets its code by email, never through a person.
   */
  async createResetCodeForPhoneAccount(adminId: string, userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { email: true, phone: true, role: true, status: true },
    });
    if (!user) throw new NotFoundException('User not found');
    if (user.role === 'ADMIN' || user.email || !user.phone || user.status !== 'ACTIVE') {
      throw new BadRequestException('This is only for an active account that has a phone number and no email.');
    }
    const { id, code } = await this.newResetCode(userId);
    await this.auditLog.log(adminId, 'PASSWORD_CODE_CREATED', 'User', userId);
    await this.notifications.notify({
      userId,
      type: 'PASSWORD_RESET_REQUESTED',
      title: 'Password reset requested',
      body: 'A password reset was requested for your account.',
      data: { requestedAt: new Date().toISOString() },
      dedupeKey: `password-reset-requested:${id}`,
    });
    return { code, phone: user.phone, minutes: PASSWORD_RESET_EXPIRES_MS / 60_000 };
  }

  // Consumes the code and rotates the password. Throws a single generic
  // BadRequest for "unknown account / wrong / already used / expired / too
  // many attempts" so a caller can't probe which of those it was.
  //
  // The email or phone is required: looking a six-digit code up on its own would let
  // one guess match *any* account with a reset in flight.
  async resetPassword(contact: AccountContactDto, code: string, newPassword: string) {
    const invalid = () => new BadRequestException('This reset code is invalid or has expired.');

    const user = await this.prisma.user.findUnique({ where: this.contactWhere(contact), select: { id: true, email: true } });
    if (!user) throw invalid();
    const stored = await this.prisma.passwordResetToken.findFirst({
      where: { userId: user.id, usedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: 'desc' },
      select: { id: true, userId: true, tokenHash: true },
    });
    if (!stored) throw invalid();

    // Spend an attempt *before* comparing. Counting afterwards would let a
    // burst of parallel guesses all read the same remaining allowance.
    const attempt = await this.prisma.passwordResetToken.updateMany({
      where: { id: stored.id, usedAt: null, attempts: { lt: RESET_MAX_ATTEMPTS } },
      data: { attempts: { increment: 1 } },
    });
    if (attempt.count !== 1) throw invalid();

    const expected = Buffer.from(stored.tokenHash, 'hex');
    const actual = Buffer.from(this.hashResetCode(user.id, code.trim()), 'hex');
    if (expected.length !== actual.length || !crypto.timingSafeEqual(expected, actual)) throw invalid();

    const passwordHash = await bcrypt.hash(newPassword, 12);

    // One transaction: the new password, the spent token, and the session
    // wipe either all land or none do. Revoking refresh tokens matters —
    // without it, a thief who logged in before the reset keeps a working
    // refresh token and can mint access tokens indefinitely.
    await this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const spent = await tx.passwordResetToken.updateMany({
        where: { id: stored.id, usedAt: null },
        data: { usedAt: new Date() },
      });
      if (spent.count !== 1) throw invalid();
      await tx.user.update({
        where: { id: stored.userId },
        data: { passwordHash, ...(user.email ? { emailVerified: true } : { phoneVerified: true }) },
      });
      await tx.refreshToken.updateMany({
        where: { userId: stored.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      // An assistant that a thief connected must not outlive the old password.
      await endAssistants(tx, { userId: stored.userId });
    });

    await this.passwords.forget(stored.userId);
    await this.notifications.notify({
      userId: stored.userId,
      type: 'PASSWORD_CHANGED',
      title: 'Password changed',
      body: 'Your password was changed. Contact support if this was not you.',
      data: { reason: 'password_reset', changedAt: new Date().toISOString() },
      dedupeKey: `password-changed:${stored.id}`,
    });

    return { success: true };
  }

  private contactWhere({ email, phone, countryCode }: AccountContactDto): Prisma.UserWhereUniqueInput {
    return email ? { email } : { phone: normalizePhone(phone, normalizeCountryCode(countryCode ?? DEFAULT_COUNTRY_CODE)) };
  }

  private async issueTokens(userId: string, email: string | null, role: string) {
    const accessToken = this.jwt.sign(
      { sub: userId, email, role },
      { secret: process.env.JWT_SECRET, expiresIn: ACCESS_EXPIRES_IN },
    );
    const refreshToken = this.jwt.sign(
      { sub: userId },
      // Unique per token: two sign-ins in the same second would otherwise
      // produce identical tokens that revoke each other.
      { secret: process.env.JWT_REFRESH_SECRET, expiresIn: REFRESH_EXPIRES_IN, jwtid: crypto.randomUUID() },
    );

    await this.prisma.refreshToken.create({
      data: {
        userId,
        tokenHash: this.hashToken(refreshToken),
        expiresAt: new Date(Date.now() + REFRESH_EXPIRES_MS),
      },
    });

    return { accessToken, refreshToken };
  }

  // Refresh tokens are never stored in plaintext.
  private hashToken(token: string): string {
    return crypto.createHash('sha256').update(token).digest('hex');
  }

  // Reset codes are only six digits, so a plain SHA-256 digest of the whole
  // space is trivially reversible from a database dump. A keyed HMAC keeps
  // the column useless without the server-side secret, which lives outside
  // the database (same reasoning as password hashing).
  // Binding the user id in means a hash is meaningless for any other account.
  private hashAdminCode(userId: string, code: string): string {
    return this.hashResetCode(`admin-login:${userId}`, code);
  }

  private hashResetCode(userId: string, code: string): string {
    const secret =
      process.env.PASSWORD_RESET_PEPPER ?? process.env.JWT_SECRET ?? 'insecure-reset-pepper';
    return crypto.createHmac('sha256', secret).update(`${userId}:${code}`).digest('hex');
  }
}
