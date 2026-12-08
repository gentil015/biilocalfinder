import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Prisma, RestrictionType } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { slugify } from '../common/utils/slugify';
import { RegisterDto, REGISTERABLE_ROLES, type RegisterableRole } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { GoogleAuthDto } from './dto/google-auth.dto';
import { GoogleCompleteRegistrationDto } from './dto/google-complete-registration.dto';
import { VerifiedGoogleIdentity } from './google-auth.service';
import { passwordResetCodeEmail } from './auth-email-templates';
import { EMAIL_SENDER, EmailSender } from '../notifications/channels/email-sender';
import { NotificationsService } from '../notifications/notifications.service';
import { CURRENT_TERMS_VERSION, TERMS_DOCUMENT_TYPE } from '../legal/terms.constants';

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
  message: 'If that email exists, a reset code has been sent.',
};

// Floor on how long the request endpoint takes, so "account exists" (a DB
// write plus an SMTP round trip) isn't distinguishable from "account doesn't
// exist" (one indexed read) purely by response time.
const RESET_REQUEST_MIN_MS = 300;

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private prisma: PrismaService,
    private jwt: JwtService,
    @Inject(EMAIL_SENDER) private emailSender: EmailSender,
    private notifications: NotificationsService,
  ) {}

  async register(dto: RegisterDto) {
    // Defense in depth: never rely on DTO validation alone for something
    // this sensitive. Even if a future change loosens the DTO, self-
    // registration as ADMIN (or anything outside the two public roles)
    // stays impossible here.
    if (!REGISTERABLE_ROLES.includes(dto.role)) {
      throw new BadRequestException('Invalid role for self-registration');
    }
    if (dto.termsAccepted !== true || dto.termsVersion !== CURRENT_TERMS_VERSION) {
      throw new BadRequestException('You must accept the current Terms and Conditions to register');
    }

    const existing = await this.prisma.user.findFirst({
      where: { OR: [{ email: dto.email }, ...(dto.phone ? [{ phone: dto.phone }] : [])] },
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
            email: dto.email,
            phone: dto.phone,
            passwordHash,
            firstName: dto.firstName,
            lastName: dto.lastName,
            role: dto.role,
            clientProfile: { create: {} },
          },
        });
        await tx.termsAcceptance.create({
          data: {
            userId: created.id,
            documentType: TERMS_DOCUMENT_TYPE,
            version: CURRENT_TERMS_VERSION,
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
        if (dto.role === 'PROVIDER') await this.createProviderWorkspace(tx, created.id, `${dto.firstName} ${dto.lastName}`.trim());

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

    await this.notifications.notify({
      userId: user.id,
      type: 'ACCOUNT_WELCOME',
      title: 'Welcome to Bii LocalFinder',
      body: 'Your account is ready. Complete your profile to get started.',
      data: {
        role: user.role,
        source: 'password',
        firstName: dto.firstName,
        lastName: dto.lastName,
      },
      dedupeKey: `account-welcome:${user.id}`,
    });

    return this.issueTokens(user.id, user.email, user.role);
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

  async login(dto: LoginDto, deviceName = 'a new device') {
    const user = await this.prisma.user.findUnique({ where: { email: dto.email } });
    if (!user || !user.passwordHash) throw new UnauthorizedException('Invalid credentials');

    const valid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!valid) throw new UnauthorizedException('Invalid credentials');

    await this.assertAccountActive(user.id, user.status);
    const session = await this.issueTokens(user.id, user.email, user.role);
    await this.notifyNewLogin(user.id, deviceName, 'password');
    return session;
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
      const updated = await this.prisma.user.update({
        where: { id: existingBySub.id },
        data: {
          googleEmail: identity.email,
          emailVerified: true,
          ...(existingBySub.avatarUrl ? {} : identity.avatarUrl ? { avatarUrl: identity.avatarUrl } : {}),
        },
      });
      const session = await this.issueTokens(updated.id, updated.email, updated.role);
      await this.notifyNewLogin(updated.id, deviceName, 'google');
      return session;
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
      const session = await this.issueTokens(existingBySub.id, existingBySub.email, existingBySub.role);
      await this.notifyNewLogin(existingBySub.id, deviceName, 'google');
      return session;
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
        dto.termsVersion === CURRENT_TERMS_VERSION,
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
      const payload = this.jwt.verify(token, { secret: this.googleOnboardingSecret() }) as {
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

  async linkGoogleToExistingAccount(identity: VerifiedGoogleIdentity, password: string, deviceName = 'a new device') {
    const user = await this.prisma.user.findUnique({ where: { email: identity.email } });
    if (!user || !user.passwordHash) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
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
    const session = await this.issueTokens(linked.id, linked.email, linked.role);
    await this.notifyNewLogin(linked.id, deviceName, 'google');
    return session;
  }

  private async registerWithGoogle(identity: VerifiedGoogleIdentity, dto: GoogleAuthDto) {
    const role = dto.role;
    if (!role || !REGISTERABLE_ROLES.includes(role)) {
      throw new BadRequestException('Select an account type to continue with Google');
    }
    if (dto.termsAccepted !== true || dto.termsVersion !== CURRENT_TERMS_VERSION) {
      throw new BadRequestException('You must accept the current Terms and Conditions to register');
    }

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
            clientProfile: { create: {} },
          },
        });

        await tx.termsAcceptance.create({
          data: {
            userId: created.id,
            documentType: TERMS_DOCUMENT_TYPE,
            version: CURRENT_TERMS_VERSION,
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
        if (role === 'PROVIDER') await this.createProviderWorkspace(tx, created.id, `${created.firstName} ${created.lastName}`.trim());
        return created;
      });
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        throw new ConflictException('An account with this email already exists');
      }
      throw err;
    }

    await this.notifications.notify({
      userId: user.id,
      type: 'ACCOUNT_WELCOME',
      title: 'Welcome to Bii LocalFinder',
      body: 'Your account is ready. Complete your profile to get started.',
      data: {
        role: user.role,
        source: 'google',
        firstName: identity.firstName,
        lastName: identity.lastName,
      },
      dedupeKey: `account-welcome:${user.id}`,
    });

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

  private async acceptPendingInvites(tx: Prisma.TransactionClient, userId: string, email: string) {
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

  private async createProviderWorkspace(tx: Prisma.TransactionClient, userId: string, businessName: string) {
    const workspace = await tx.workspace.create({
      data: { name: businessName, slug: await this.uniqueWorkspaceSlug(tx, businessName), type: 'INDIVIDUAL', ownerId: userId },
    });
    await tx.provider.create({ data: { userId, workspaceId: workspace.id, businessName } });
    await tx.workspaceMembership.create({
      data: { workspaceId: workspace.id, userId, role: 'OWNER', status: 'ACTIVE', joinedAt: new Date() },
    });
  }

  async refresh(refreshToken: string) {
    let payload: { sub: string };
    try {
      payload = this.jwt.verify(refreshToken, {
        secret: process.env.JWT_REFRESH_SECRET,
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

    // Rotation: revoke the used token, issue a brand new pair.
    await this.prisma.refreshToken.update({
      where: { id: stored.id },
      data: { revokedAt: new Date() },
    });

    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: payload.sub } });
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
  // token and emails it a link. Two properties matter more than anything
  // else here:
  //
  //  1. No account enumeration. An unknown address and a known one produce
  //     the same body, the same status, and (see RESET_REQUEST_MIN_MS)
  //     roughly the same duration. A caller must not be able to turn this
  //     endpoint into "does this person have an account here".
  //  2. Only a hash of the token is stored, matching RefreshToken and
  //     ContactVerificationCode. Read access to the database must not be
  //     enough to reset anyone's password.
  async requestPasswordReset(email: string) {
    const startedAt = Date.now();
    try {
      const user = await this.prisma.user.findUnique({
        where: { email },
        select: { id: true, email: true, firstName: true },
      });

      if (user) {
        // Retire outstanding tokens before issuing a new one: only the most
        // recently requested link can ever work, so an older email that
        // leaked can't be used after a legitimate re-request.
        await this.prisma.passwordResetToken.updateMany({
          where: { userId: user.id, usedAt: null },
          data: { usedAt: new Date() },
        });

        const code = crypto.randomInt(0, 1_000_000).toString().padStart(6, '0');
        const token = await this.prisma.passwordResetToken.create({
          data: {
            userId: user.id,
            tokenHash: this.hashResetCode(code),
            expiresAt: new Date(Date.now() + PASSWORD_RESET_EXPIRES_MS),
          },
        });

        await this.notifications.notify({
          userId: user.id,
          type: 'PASSWORD_RESET_REQUESTED',
          title: 'Password reset requested',
          body: 'A password reset was requested for your account.',
          data: { requestedAt: new Date().toISOString() },
          dedupeKey: `password-reset-requested:${token.id}`,
        });

        try {
          await this.emailSender.send(passwordResetCodeEmail(user.email, user.firstName, code));
        } catch (err) {
          // Swallowed on purpose. Letting the SMTP failure become a 503 would
          // hand back an oracle: real accounts would fail while unknown
          // addresses still returned 200. Better to tell the user the same
          // thing either way and shout about it here.
          this.logger.error(`Password reset email failed for ${user.id}: ${(err as Error).message}`);
        }
      }

      return RESET_REQUEST_RESPONSE;
    } finally {
      const elapsed = Date.now() - startedAt;
      if (elapsed < RESET_REQUEST_MIN_MS) {
        await new Promise((resolve) => setTimeout(resolve, RESET_REQUEST_MIN_MS - elapsed));
      }
    }
  }

  // Consumes the token and rotates the password. Throws a single generic
  // BadRequest for "unknown / already used / expired" so a caller can't
  // probe which tokens exist.
  async resetPassword(token: string, newPassword: string) {
    const tokenHash = this.hashResetCode(token.trim());
    const stored = await this.prisma.passwordResetToken.findFirst({
      where: { tokenHash, usedAt: null, expiresAt: { gt: new Date() } },
      select: { id: true, userId: true },
    });
    if (!stored) {
      throw new BadRequestException('This reset code is invalid or has expired.');
    }

    const passwordHash = await bcrypt.hash(newPassword, 12);

    // One transaction: the new password, the spent token, and the session
    // wipe either all land or none do. Revoking refresh tokens matters —
    // without it, a thief who logged in before the reset keeps a working
    // refresh token and can mint access tokens indefinitely.
    await this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      await tx.user.update({
        where: { id: stored.userId },
        data: { passwordHash, emailVerified: true },
      });
      await tx.passwordResetToken.update({
        where: { id: stored.id },
        data: { usedAt: new Date() },
      });
      await tx.refreshToken.updateMany({
        where: { userId: stored.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    });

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

  private async issueTokens(userId: string, email: string, role: string) {
    const accessToken = this.jwt.sign(
      { sub: userId, email, role },
      { secret: process.env.JWT_SECRET, expiresIn: ACCESS_EXPIRES_IN },
    );
    const refreshToken = this.jwt.sign(
      { sub: userId },
      { secret: process.env.JWT_REFRESH_SECRET, expiresIn: REFRESH_EXPIRES_IN },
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
  private hashResetCode(code: string): string {
    const secret =
      process.env.PASSWORD_RESET_PEPPER ?? process.env.JWT_SECRET ?? 'insecure-reset-pepper';
    return crypto.createHmac('sha256', secret).update(code).digest('hex');
  }
}
