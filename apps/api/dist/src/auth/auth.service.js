"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
var AuthService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.AuthService = void 0;
const common_1 = require("@nestjs/common");
const jwt_1 = require("@nestjs/jwt");
const client_1 = require("@prisma/client");
const bcrypt = require("bcrypt");
const crypto = require("crypto");
const prisma_service_1 = require("../prisma/prisma.service");
const slugify_1 = require("../common/utils/slugify");
const register_dto_1 = require("./dto/register.dto");
const auth_email_templates_1 = require("./auth-email-templates");
const auth_sms_templates_1 = require("./auth-sms-templates");
const email_sender_1 = require("../notifications/channels/email-sender");
const sms_sender_1 = require("../notifications/channels/sms-sender");
const notifications_service_1 = require("../notifications/notifications.service");
const terms_constants_1 = require("../legal/terms.constants");
const country_1 = require("../common/country");
const phone_1 = require("../common/phone");
const audit_log_service_1 = require("../common/services/audit-log.service");
const ACCESS_EXPIRES_IN = process.env.JWT_ACCESS_EXPIRES_IN ?? '15m';
const REFRESH_EXPIRES_IN = process.env.JWT_REFRESH_EXPIRES_IN ?? '30d';
const REFRESH_EXPIRES_MS = 30 * 24 * 60 * 60 * 1000;
const PASSWORD_RESET_EXPIRES_MS = Number(process.env.PASSWORD_RESET_EXPIRES_MINUTES ?? 10) * 60 * 1000;
const GOOGLE_ONBOARDING_EXPIRES_IN = process.env.GOOGLE_ONBOARDING_EXPIRES_IN ?? '10m';
const RESET_REQUEST_RESPONSE = {
    success: true,
    message: 'If there is an account, a reset code has been sent.',
};
const RESET_REQUEST_MIN_MS = 300;
const RESET_MAX_ATTEMPTS = 5;
const RESET_MAX_REQUESTS_PER_HOUR = 5;
let dummyPasswordHash;
function getDummyPasswordHash() {
    dummyPasswordHash ??= bcrypt.hash(crypto.randomBytes(32).toString('hex'), 12);
    return dummyPasswordHash;
}
let AuthService = AuthService_1 = class AuthService {
    constructor(prisma, jwt, emailSender, notifications, smsSender, auditLog) {
        this.prisma = prisma;
        this.jwt = jwt;
        this.emailSender = emailSender;
        this.notifications = notifications;
        this.smsSender = smsSender;
        this.auditLog = auditLog;
        this.logger = new common_1.Logger(AuthService_1.name);
    }
    async register(dto) {
        if (!register_dto_1.REGISTERABLE_ROLES.includes(dto.role)) {
            throw new common_1.BadRequestException('Invalid role for self-registration');
        }
        if (dto.termsAccepted !== true || !terms_constants_1.ACCEPTED_TERMS_VERSIONS.includes(dto.termsVersion ?? '')) {
            throw new common_1.BadRequestException('You must accept the current Terms and Conditions to register');
        }
        const countryCode = (0, country_1.normalizeCountryCode)(dto.countryCode ?? country_1.DEFAULT_COUNTRY_CODE);
        const phone = (0, phone_1.normalizePhone)(dto.phone, countryCode);
        const email = dto.email?.trim().toLowerCase() || undefined;
        if (!email && !phone) {
            throw new common_1.BadRequestException('Enter an email address or phone number');
        }
        const existing = await this.prisma.user.findFirst({
            where: { OR: [...(email ? [{ email }] : []), ...(phone ? [{ phone }] : [])] },
        });
        if (existing) {
            throw new common_1.ConflictException('Email or phone already registered');
        }
        const passwordHash = await bcrypt.hash(dto.password, 12);
        let user;
        try {
            user = await this.prisma.$transaction(async (tx) => {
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
                        documentType: terms_constants_1.TERMS_DOCUMENT_TYPE,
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
                if (dto.role === 'PROVIDER')
                    await this.createProviderWorkspace(tx, created.id, `${dto.firstName} ${dto.lastName}`.trim(), countryCode);
                return created;
            });
        }
        catch (err) {
            if (err instanceof client_1.Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
                throw new common_1.ConflictException('Email or phone already registered');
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
    async uniqueWorkspaceSlug(tx, name) {
        const base = (0, slugify_1.slugify)(name) || 'workspace';
        let candidate = base;
        let suffix = 1;
        while (await tx.workspace.findUnique({ where: { slug: candidate } })) {
            suffix += 1;
            candidate = `${base}-${suffix}`;
        }
        return candidate;
    }
    async login(dto, deviceName = 'a new device') {
        const countryCode = (0, country_1.normalizeCountryCode)(dto.countryCode ?? country_1.DEFAULT_COUNTRY_CODE);
        const phone = dto.phone ? (0, phone_1.normalizePhone)(dto.phone, countryCode) : undefined;
        const email = dto.email?.trim().toLowerCase();
        if (!email && !phone)
            throw new common_1.UnauthorizedException('Invalid credentials');
        const user = email
            ? await this.prisma.user.findUnique({ where: { email } })
            : await this.prisma.user.findFirst({ where: { phone } });
        const valid = await bcrypt.compare(dto.password, user?.passwordHash ?? (await getDummyPasswordHash()));
        if (!user || !user.passwordHash || !valid)
            throw new common_1.UnauthorizedException('Invalid credentials');
        await this.assertAccountActive(user.id, user.status);
        const session = await this.issueTokens(user.id, user.email, user.role);
        await this.notifyNewLogin(user.id, deviceName, 'password');
        return session;
    }
    async notifyNewLogin(userId, deviceName, method) {
        await this.notifications.notify({
            userId,
            type: 'NEW_LOGIN',
            title: 'New sign-in',
            body: `Your account was signed in from ${deviceName}.`,
            data: { deviceName, loginAt: new Date().toISOString(), method },
            dedupeKey: `new-login:${userId}:${Date.now()}`,
        });
    }
    async authenticateWithGoogle(identity, dto, deviceName = 'a new device') {
        const existingBySub = await this.prisma.user.findUnique({ where: { googleSub: identity.sub } });
        if (existingBySub) {
            await this.assertAccountActive(existingBySub.id, existingBySub.status);
            const emailsMatch = existingBySub.email.toLowerCase() === identity.email.toLowerCase();
            const updated = await this.prisma.user.update({
                where: { id: existingBySub.id },
                data: {
                    googleEmail: identity.email,
                    ...(emailsMatch ? { emailVerified: true } : {}),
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
                throw new common_1.ConflictException('This account is linked to a different Google account');
            }
            if (!existingByEmail.passwordHash) {
                throw new common_1.ConflictException('This account cannot be linked with a password. Contact support.');
            }
            throw new common_1.ConflictException({
                message: 'An account with this email already exists. Sign in with your password to link Google.',
                code: 'GOOGLE_LINK_REQUIRED',
                email: existingByEmail.email,
            });
        }
        if (this.canCompleteGoogleRegistration(dto)) {
            return this.registerWithGoogle(identity, dto);
        }
        return {
            requiresOnboarding: true,
            code: 'GOOGLE_ONBOARDING_REQUIRED',
            onboardingToken: this.createGoogleOnboardingToken(identity),
            email: identity.email,
            firstName: identity.firstName,
            lastName: identity.lastName,
        };
    }
    async completeGoogleRegistration(dto, deviceName = 'a new device') {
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
                throw new common_1.ConflictException('This account is linked to a different Google account');
            }
            if (!existingByEmail.passwordHash) {
                throw new common_1.ConflictException('This account cannot be linked with a password. Contact support.');
            }
            throw new common_1.ConflictException({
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
    canCompleteGoogleRegistration(dto) {
        return Boolean(dto.role &&
            register_dto_1.REGISTERABLE_ROLES.includes(dto.role) &&
            dto.termsAccepted === true &&
            terms_constants_1.ACCEPTED_TERMS_VERSIONS.includes(dto.termsVersion ?? ''));
    }
    createGoogleOnboardingToken(identity) {
        return this.jwt.sign({
            purpose: 'google_onboarding',
            sub: identity.sub,
            email: identity.email,
            emailVerified: identity.emailVerified,
            firstName: identity.firstName,
            lastName: identity.lastName,
            avatarUrl: identity.avatarUrl,
        }, { secret: this.googleOnboardingSecret(), expiresIn: GOOGLE_ONBOARDING_EXPIRES_IN });
    }
    verifyGoogleOnboardingToken(token) {
        try {
            const payload = this.jwt.verify(token, { secret: this.googleOnboardingSecret(), algorithms: ['HS256'] });
            if (payload.purpose !== 'google_onboarding' || !payload.sub || !payload.email) {
                throw new common_1.UnauthorizedException('Invalid Google onboarding session');
            }
            if (payload.emailVerified !== true) {
                throw new common_1.UnauthorizedException('Google email is not verified');
            }
            return {
                sub: payload.sub,
                email: payload.email.toLowerCase(),
                emailVerified: true,
                firstName: payload.firstName?.trim() || 'BII',
                lastName: payload.lastName?.trim() || 'User',
                avatarUrl: payload.avatarUrl,
            };
        }
        catch (err) {
            if (err instanceof common_1.UnauthorizedException)
                throw err;
            throw new common_1.UnauthorizedException('Google onboarding session expired. Please continue with Google again.');
        }
    }
    googleOnboardingSecret() {
        return process.env.GOOGLE_ONBOARDING_SECRET || process.env.JWT_REFRESH_SECRET || process.env.JWT_SECRET || 'dev-secret';
    }
    async linkGoogleToExistingAccount(identity, password, deviceName = 'a new device') {
        const user = await this.prisma.user.findUnique({ where: { email: identity.email } });
        if (!user || !user.passwordHash) {
            throw new common_1.UnauthorizedException('Invalid credentials');
        }
        const valid = await bcrypt.compare(password, user.passwordHash);
        if (!valid)
            throw new common_1.UnauthorizedException('Invalid credentials');
        if (user.googleSub && user.googleSub !== identity.sub) {
            throw new common_1.ConflictException('This account is linked to a different Google account');
        }
        if (!user.googleSub) {
            const existingBySub = await this.prisma.user.findUnique({ where: { googleSub: identity.sub } });
            if (existingBySub && existingBySub.id !== user.id) {
                throw new common_1.ConflictException('This Google account is already linked to another BII LocalFinder account');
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
    async getGoogleLinkStatus(userId) {
        const user = await this.prisma.user.findUnique({
            where: { id: userId },
            select: { googleSub: true, googleEmail: true, passwordHash: true },
        });
        if (!user)
            throw new common_1.UnauthorizedException('Invalid session');
        return {
            linked: Boolean(user.googleSub),
            googleEmail: user.googleSub ? user.googleEmail : null,
            hasPassword: Boolean(user.passwordHash),
        };
    }
    async connectGoogleToAccount(userId, identity) {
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
        if (!user)
            throw new common_1.UnauthorizedException('Invalid session');
        await this.assertAccountActive(user.id, user.status);
        if (user.googleSub === identity.sub)
            return this.getGoogleLinkStatus(userId);
        if (user.googleSub) {
            throw new common_1.ConflictException('This account is already linked to a different Google account');
        }
        const [existingBySub, existingByEmail] = await Promise.all([
            this.prisma.user.findUnique({ where: { googleSub: identity.sub }, select: { id: true } }),
            this.prisma.user.findUnique({ where: { email: identity.email }, select: { id: true } }),
        ]);
        if (existingBySub && existingBySub.id !== user.id) {
            throw new common_1.ConflictException('This Google account is already linked to another BII LocalFinder account');
        }
        if (existingByEmail && existingByEmail.id !== user.id) {
            throw new common_1.ConflictException('This Google account belongs to a different BII LocalFinder account. Sign in to that account to link Google.');
        }
        const emailsMatch = user.email.toLowerCase() === identity.email.toLowerCase();
        await this.prisma.user.update({
            where: { id: user.id },
            data: {
                googleSub: identity.sub,
                googleEmail: identity.email,
                ...(emailsMatch ? { emailVerified: true } : {}),
                ...(user.avatarUrl ? {} : identity.avatarUrl ? { avatarUrl: identity.avatarUrl } : {}),
            },
        });
        await this.notifySecurityChange(user.id, `Google sign-in was linked to ${identity.email}.`, 'google-linked');
        return this.getGoogleLinkStatus(userId);
    }
    async disconnectGoogleFromAccount(userId, password) {
        const user = await this.prisma.user.findUnique({
            where: { id: userId },
            select: { id: true, googleSub: true, googleEmail: true, passwordHash: true },
        });
        if (!user)
            throw new common_1.UnauthorizedException('Invalid session');
        if (!user.googleSub)
            return this.getGoogleLinkStatus(userId);
        if (!user.passwordHash) {
            throw new common_1.BadRequestException('Set a password before disconnecting Google so you can still sign in.');
        }
        if (!password)
            throw new common_1.BadRequestException('Enter your password to disconnect Google.');
        const valid = await bcrypt.compare(password, user.passwordHash);
        if (!valid)
            throw new common_1.UnauthorizedException('Invalid password');
        await this.prisma.user.update({
            where: { id: user.id },
            data: { googleSub: null, googleEmail: null },
        });
        await this.notifySecurityChange(user.id, `Google sign-in was disconnected from ${user.googleEmail ?? 'this account'}.`, 'google-unlinked');
        return this.getGoogleLinkStatus(userId);
    }
    async notifySecurityChange(userId, reason, dedupePrefix) {
        await this.notifications.notify({
            userId,
            type: 'SECURITY_ALERT',
            title: 'Security alert',
            body: reason,
            data: { reason },
            dedupeKey: `${dedupePrefix}:${userId}:${Date.now()}`,
        });
    }
    async registerWithGoogle(identity, dto) {
        const role = dto.role;
        if (!role || !register_dto_1.REGISTERABLE_ROLES.includes(role)) {
            throw new common_1.BadRequestException('Select an account type to continue with Google');
        }
        if (dto.termsAccepted !== true || !terms_constants_1.ACCEPTED_TERMS_VERSIONS.includes(dto.termsVersion ?? '')) {
            throw new common_1.BadRequestException('You must accept the current Terms and Conditions to register');
        }
        const countryCode = (0, country_1.normalizeCountryCode)(dto.countryCode ?? country_1.DEFAULT_COUNTRY_CODE);
        let user;
        try {
            user = await this.prisma.$transaction(async (tx) => {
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
                        documentType: terms_constants_1.TERMS_DOCUMENT_TYPE,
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
                        summary: 'Account registered via Google. No automated fraud finding was made.',
                    },
                });
                await this.acceptPendingInvites(tx, created.id, created.email);
                if (role === 'PROVIDER')
                    await this.createProviderWorkspace(tx, created.id, `${created.firstName} ${created.lastName}`.trim(), countryCode);
                return created;
            });
        }
        catch (err) {
            if (err instanceof client_1.Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
                throw new common_1.ConflictException('An account with this email already exists');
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
    async assertAccountActive(userId, status) {
        if (status !== 'ACTIVE')
            throw new common_1.UnauthorizedException('Account is not active');
        const suspension = await this.prisma.accountRestriction.findFirst({
            where: {
                userId,
                status: 'ACTIVE',
                restrictionType: { in: [client_1.RestrictionType.TEMPORARY_SUSPENSION, client_1.RestrictionType.PERMANENT_SUSPENSION] },
                OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
            },
            select: { id: true },
        });
        if (suspension)
            throw new common_1.UnauthorizedException('Account access is temporarily restricted');
    }
    async acceptPendingInvites(tx, userId, email) {
        if (!email)
            return;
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
    async createProviderWorkspace(tx, userId, businessName, countryCode = country_1.DEFAULT_COUNTRY_CODE) {
        const workspace = await tx.workspace.create({
            data: { name: businessName, slug: await this.uniqueWorkspaceSlug(tx, businessName), type: 'INDIVIDUAL', ownerId: userId },
        });
        await tx.provider.create({ data: { userId, workspaceId: workspace.id, businessName, countryCode } });
        await tx.workspaceMembership.create({
            data: { workspaceId: workspace.id, userId, role: 'OWNER', status: 'ACTIVE', joinedAt: new Date() },
        });
    }
    async refresh(refreshToken) {
        let payload;
        try {
            payload = this.jwt.verify(refreshToken, {
                secret: process.env.JWT_REFRESH_SECRET,
                algorithms: ['HS256'],
            });
        }
        catch {
            throw new common_1.UnauthorizedException('Invalid refresh token');
        }
        const tokenHash = this.hashToken(refreshToken);
        const stored = await this.prisma.refreshToken.findFirst({
            where: { userId: payload.sub, tokenHash, revokedAt: null },
        });
        if (!stored || stored.expiresAt < new Date()) {
            throw new common_1.UnauthorizedException('Refresh token expired or revoked');
        }
        const claimed = await this.prisma.refreshToken.updateMany({
            where: { id: stored.id, revokedAt: null },
            data: { revokedAt: new Date() },
        });
        if (claimed.count !== 1)
            throw new common_1.UnauthorizedException('Refresh token expired or revoked');
        const user = await this.prisma.user.findUnique({ where: { id: payload.sub } });
        if (!user)
            throw new common_1.UnauthorizedException('Invalid refresh token');
        await this.assertAccountActive(user.id, user.status);
        return this.issueTokens(user.id, user.email, user.role);
    }
    async logout(userId, refreshToken) {
        const tokenHash = this.hashToken(refreshToken);
        await this.prisma.refreshToken.updateMany({
            where: { userId, tokenHash, revokedAt: null },
            data: { revokedAt: new Date() },
        });
        return { success: true };
    }
    async requestPasswordReset(contact) {
        const where = this.contactWhere(contact);
        const startedAt = Date.now();
        try {
            const user = await this.prisma.user.findUnique({
                where,
                select: { id: true, email: true, phone: true, firstName: true, locale: true },
            });
            const smsReady = this.smsSender.isConfigured();
            const response = contact.email ? RESET_REQUEST_RESPONSE : { ...RESET_REQUEST_RESPONSE, sms: smsReady };
            const recentRequests = user
                ? await this.prisma.passwordResetToken.count({
                    where: { userId: user.id, createdAt: { gte: new Date(Date.now() - 60 * 60 * 1000) } },
                })
                : 0;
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
                    if (user.email)
                        await this.emailSender.send((0, auth_email_templates_1.passwordResetCodeEmail)(user.email, user.firstName, code));
                    else
                        await this.smsSender.send((0, auth_sms_templates_1.passwordResetCodeSms)(user.phone, user.locale, code));
                }
                catch (err) {
                    this.logger.error(`Password reset code not sent to ${user.id}: ${err.message}`);
                }
            }
            return response;
        }
        finally {
            const elapsed = Date.now() - startedAt;
            if (elapsed < RESET_REQUEST_MIN_MS) {
                await new Promise((resolve) => setTimeout(resolve, RESET_REQUEST_MIN_MS - elapsed));
            }
        }
    }
    async newResetCode(userId) {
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
    async createResetCodeForPhoneAccount(adminId, userId) {
        const user = await this.prisma.user.findUnique({
            where: { id: userId },
            select: { email: true, phone: true, role: true, status: true },
        });
        if (!user)
            throw new common_1.NotFoundException('User not found');
        if (user.role === 'ADMIN' || user.email || !user.phone || user.status !== 'ACTIVE') {
            throw new common_1.BadRequestException('This is only for an active account that has a phone number and no email.');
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
    async resetPassword(contact, code, newPassword) {
        const invalid = () => new common_1.BadRequestException('This reset code is invalid or has expired.');
        const user = await this.prisma.user.findUnique({ where: this.contactWhere(contact), select: { id: true, email: true } });
        if (!user)
            throw invalid();
        const stored = await this.prisma.passwordResetToken.findFirst({
            where: { userId: user.id, usedAt: null, expiresAt: { gt: new Date() } },
            orderBy: { createdAt: 'desc' },
            select: { id: true, userId: true, tokenHash: true },
        });
        if (!stored)
            throw invalid();
        const attempt = await this.prisma.passwordResetToken.updateMany({
            where: { id: stored.id, usedAt: null, attempts: { lt: RESET_MAX_ATTEMPTS } },
            data: { attempts: { increment: 1 } },
        });
        if (attempt.count !== 1)
            throw invalid();
        const expected = Buffer.from(stored.tokenHash, 'hex');
        const actual = Buffer.from(this.hashResetCode(user.id, code.trim()), 'hex');
        if (expected.length !== actual.length || !crypto.timingSafeEqual(expected, actual))
            throw invalid();
        const passwordHash = await bcrypt.hash(newPassword, 12);
        await this.prisma.$transaction(async (tx) => {
            const spent = await tx.passwordResetToken.updateMany({
                where: { id: stored.id, usedAt: null },
                data: { usedAt: new Date() },
            });
            if (spent.count !== 1)
                throw invalid();
            await tx.user.update({
                where: { id: stored.userId },
                data: { passwordHash, ...(user.email ? { emailVerified: true } : { phoneVerified: true }) },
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
    contactWhere({ email, phone, countryCode }) {
        return email ? { email } : { phone: (0, phone_1.normalizePhone)(phone, (0, country_1.normalizeCountryCode)(countryCode ?? country_1.DEFAULT_COUNTRY_CODE)) };
    }
    async issueTokens(userId, email, role) {
        const accessToken = this.jwt.sign({ sub: userId, email, role }, { secret: process.env.JWT_SECRET, expiresIn: ACCESS_EXPIRES_IN });
        const refreshToken = this.jwt.sign({ sub: userId }, { secret: process.env.JWT_REFRESH_SECRET, expiresIn: REFRESH_EXPIRES_IN, jwtid: crypto.randomUUID() });
        await this.prisma.refreshToken.create({
            data: {
                userId,
                tokenHash: this.hashToken(refreshToken),
                expiresAt: new Date(Date.now() + REFRESH_EXPIRES_MS),
            },
        });
        return { accessToken, refreshToken };
    }
    hashToken(token) {
        return crypto.createHash('sha256').update(token).digest('hex');
    }
    hashResetCode(userId, code) {
        const secret = process.env.PASSWORD_RESET_PEPPER ?? process.env.JWT_SECRET ?? 'insecure-reset-pepper';
        return crypto.createHmac('sha256', secret).update(`${userId}:${code}`).digest('hex');
    }
};
exports.AuthService = AuthService;
exports.AuthService = AuthService = AuthService_1 = __decorate([
    (0, common_1.Injectable)(),
    __param(2, (0, common_1.Inject)(email_sender_1.EMAIL_SENDER)),
    __param(4, (0, common_1.Inject)(sms_sender_1.SMS_SENDER)),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        jwt_1.JwtService, Object, notifications_service_1.NotificationsService, Object, audit_log_service_1.AuditLogService])
], AuthService);
//# sourceMappingURL=auth.service.js.map