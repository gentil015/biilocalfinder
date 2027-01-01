import { BadRequestException, ForbiddenException, HttpException, Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { createHash, randomBytes } from 'crypto';
import { activeAccount } from '../../auth/active-account';
import { AuditLogService } from '../../common/services/audit-log.service';
import { PrismaService } from '../../prisma/prisma.service';
import { assistantAt, isRegistered } from './assistant-addresses';
import { endAssistants } from './end-assistants';
import { apiBaseUrl, AssistantScope, mcpAddress, SCOPES, withReading } from './oauth-metadata';

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const CODE_LIFE = 5 * MINUTE;
const ACCESS_LIFE = 60 * MINUTE;
const RENEW_LIFE = 60 * DAY;
/** An assistant that lost our answer may ask once more. Later, a used key means that someone copied it. */
const RETRY_WINDOW = MINUTE;
/** One customer, one assistant. A long chat uses perhaps 30. */
export const CALLS_AN_HOUR = 300;
const CLIENT_LIFE = 90 * DAY;
const HISTORY_LIFE = 365 * DAY;

export type OAuthParams = Record<string, unknown>;

export interface AssistantAccess {
  userId: string;
  connectionId: string;
  scopes: string[];
  /** Too many calls in this hour. */
  limited: boolean;
}

/** An error in the words of OAuth, which assistants understand. */
export class OAuthError extends HttpException {
  constructor(readonly error: string, readonly description: string, status = 400) {
    super({ error, error_description: description, message: description }, status);
  }
}

const hash = (value: string) => createHash('sha256').update(value).digest('hex');
const newKey = (kind: string) => `bii_${kind}_${randomBytes(32).toString('base64url')}`;
const text = (value: unknown, max = 600) => (typeof value === 'string' && value.length <= max ? value : undefined);
const badGrant = (why = 'This sign-in is no longer valid.') => new OAuthError('invalid_grant', why);

/**
 * Lets a customer give an AI assistant a small key of its own (OAuth 2.1). The
 * key only opens the MCP address: it is not a login, and a login is not a key.
 */
@Injectable()
export class OAuthService {
  constructor(
    private prisma: PrismaService,
    private audit: AuditLogService,
  ) {}

  /** RFC 7591. Anyone may register; it gives no access, and only known addresses count. */
  async register(body: OAuthParams) {
    const asked = Array.isArray(body?.redirect_uris) ? body.redirect_uris.slice(0, 10) : [];
    const redirectUris = [...new Set(asked.filter((uri): uri is string => !!assistantAt(uri)))];
    if (!redirectUris.length) {
      throw new OAuthError('invalid_redirect_uri', 'None of these addresses belongs to an assistant that BII LocalFinder knows.');
    }
    const client = await this.prisma.assistantClient.create({ data: { redirectUris } });
    return {
      client_id: client.id,
      client_id_issued_at: Math.floor(client.createdAt.getTime() / 1000),
      client_name: assistantAt(redirectUris[0]),
      redirect_uris: redirectUris,
      grant_types: ['authorization_code', 'refresh_token'],
      response_types: ['code'],
      token_endpoint_auth_method: 'none',
      scope: SCOPES.join(' '),
    };
  }

  /** What the consent page shows, and where "no" leads. */
  async describe(params: OAuthParams) {
    const request = await this.check(params);
    return { assistant: request.name, scopes: request.scopes, declineUrl: this.back(request, { error: 'access_denied' }) };
  }

  /** The customer said yes on our website. */
  async approve(userId: string, params: OAuthParams) {
    const request = await this.check(params);
    await this.assertCustomer(userId);
    const code = newKey('code');
    await this.prisma.assistantCode.create({
      data: {
        hash: hash(code),
        clientId: request.clientId,
        userId,
        redirectUri: request.redirectUri,
        challenge: request.challenge,
        scopes: request.scopes,
        expiresAt: new Date(Date.now() + CODE_LIFE),
      },
    });
    return { redirectTo: this.back(request, { code }) };
  }

  async token(body: OAuthParams) {
    this.assertOurs(body.resource);
    if (body.grant_type === 'authorization_code') return this.exchange(body);
    if (body.grant_type === 'refresh_token') return this.renew(body);
    throw new OAuthError('unsupported_grant_type', 'Use authorization_code or refresh_token.');
  }

  /** RFC 7009: the same answer whether the key was real or not. */
  async revoke(body: OAuthParams) {
    const key = text(body.token);
    if (!key) return;
    const token = await this.prisma.assistantToken.findUnique({ where: { hash: hash(key) }, include: { connection: true } });
    if (token) await this.end(token.connection.userId, token.connectionId, 'assistant');
  }

  /** The customer behind a key, or null. Asked on every call, so ending a connection works at once. */
  async access(key: string): Promise<AssistantAccess | null> {
    const token = await this.prisma.assistantToken.findUnique({ where: { hash: hash(key) }, include: { connection: true } });
    if (!token || token.renews || token.expiresAt < new Date() || token.connection.endedAt) return null;
    const { connection } = token;
    if (!(await this.isCustomer(connection.userId))) return null;
    // Counted in the database: two calls of one chat may reach two machines.
    const now = new Date();
    const sameHour = !!connection.hourStartedAt && now.getTime() - connection.hourStartedAt.getTime() < 60 * MINUTE;
    const limited = sameHour && connection.hourCalls >= CALLS_AN_HOUR;
    if (!limited) {
      await this.prisma.assistantConnection.update({
        where: { id: connection.id },
        data: { lastUsedAt: now, ...(sameHour ? { hourCalls: { increment: 1 } } : { hourStartedAt: now, hourCalls: 1 }) },
      });
    }
    return { userId: connection.userId, connectionId: connection.id, scopes: connection.scopes, limited };
  }

  async listFor(userId: string) {
    return this.prisma.assistantConnection.findMany({
      where: { userId, endedAt: null },
      select: { id: true, name: true, scopes: true, createdAt: true, lastUsedAt: true },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
  }

  async disconnect(userId: string, id: string) {
    if (!(await this.end(userId, id, 'customer'))) throw new NotFoundException('Connection not found');
    return { success: true };
  }

  async disconnectByAdmin(adminId: string, id: string) {
    const connection = await this.prisma.assistantConnection.findUnique({ where: { id }, select: { userId: true } });
    if (!connection || !(await this.end(connection.userId, id, 'admin', adminId))) throw new NotFoundException('Connection not found');
    return { success: true };
  }

  async cleanUp(now = Date.now()) {
    await this.prisma.assistantCode.deleteMany({ where: { expiresAt: { lt: new Date(now - DAY) } } });
    await this.prisma.assistantToken.deleteMany({ where: { expiresAt: { lt: new Date(now) } } });
    // Used drafts count towards the daily limit, so they stay a little longer than a day.
    await this.prisma.assistantDraft.deleteMany({ where: { expiresAt: { lt: new Date(now - 2 * DAY) } } });
    // Nothing can renew it any more, so the customer's list should not call it connected.
    await this.prisma.assistantConnection.updateMany({
      where: { endedAt: null, createdAt: { lt: new Date(now - DAY) }, tokens: { none: {} } },
      data: { endedAt: new Date(now) },
    });
    await this.prisma.assistantConnection.deleteMany({ where: { endedAt: { lt: new Date(now - HISTORY_LIFE) } } });
    await this.prisma.assistantClient.deleteMany({ where: { createdAt: { lt: new Date(now - CLIENT_LIFE) }, connections: { none: {} } } });
  }

  private async exchange(body: OAuthParams) {
    const code = text(body.code);
    const verifier = text(body.code_verifier, 128);
    const found = code ? await this.prisma.assistantCode.findUnique({ where: { hash: hash(code) } }) : null;
    const proven =
      found &&
      verifier &&
      verifier.length >= 43 &&
      found.clientId === body.client_id &&
      found.redirectUri === body.redirect_uri &&
      createHash('sha256').update(verifier).digest('base64url') === found.challenge;
    if (!proven) throw badGrant();
    if (found.usedAt) {
      // Used twice: one of the two was a thief, and we cannot know which.
      if (found.connectionId) await this.end(found.userId, found.connectionId, 'code_used_twice');
      throw badGrant();
    }
    if (found.expiresAt < new Date() || !(await this.isCustomer(found.userId))) throw badGrant();

    const name = assistantAt(found.redirectUri)!;
    const { connection, keys } = await this.prisma.$transaction(async (tx) => {
      const connection = await tx.assistantConnection.create({
        data: { userId: found.userId, clientId: found.clientId, name, scopes: found.scopes },
      });
      const claimed = await tx.assistantCode.updateMany({
        where: { hash: found.hash, usedAt: null },
        data: { usedAt: new Date(), connectionId: connection.id },
      });
      if (claimed.count !== 1) throw badGrant();
      // Signing in again, for example to allow more, replaces the old connection.
      const older = await tx.assistantConnection.findMany({
        where: { userId: found.userId, clientId: found.clientId, id: { not: connection.id }, endedAt: null },
        select: { id: true },
      });
      for (const { id } of older) await endAssistants(tx, { userId: found.userId, id });
      return { connection, keys: await this.issue(tx, connection) };
    });
    await this.audit.log(found.userId, 'assistant.connected', 'AssistantConnection', connection.id, { name, scopes: found.scopes });
    return keys;
  }

  private async renew(body: OAuthParams) {
    const key = text(body.refresh_token);
    const token = key
      ? await this.prisma.assistantToken.findUnique({ where: { hash: hash(key) }, include: { connection: true } })
      : null;
    if (!token || !token.renews || token.connection.clientId !== body.client_id) throw badGrant();
    const { connection } = token;
    if (connection.endedAt || token.expiresAt < new Date() || !(await this.isCustomer(connection.userId))) throw badGrant();
    if (token.usedAt && Date.now() - token.usedAt.getTime() > RETRY_WINDOW) {
      await this.end(connection.userId, connection.id, 'old_key_used');
      throw badGrant();
    }
    return this.prisma.$transaction(async (tx) => {
      await tx.assistantToken.updateMany({ where: { hash: token.hash, usedAt: null }, data: { usedAt: new Date() } });
      // Locks the connection, so one that the customer ends right now gets no new keys.
      const open = await tx.assistantConnection.updateMany({ where: { id: connection.id, endedAt: null }, data: { lastUsedAt: new Date() } });
      if (open.count !== 1) throw badGrant();
      return this.issue(tx, connection);
    });
  }

  private async issue(tx: Prisma.TransactionClient, connection: { id: string; scopes: string[] }) {
    const access = newKey('at');
    const renewal = newKey('rt');
    await tx.assistantToken.createMany({
      data: [
        { hash: hash(access), connectionId: connection.id, renews: false, expiresAt: new Date(Date.now() + ACCESS_LIFE) },
        { hash: hash(renewal), connectionId: connection.id, renews: true, expiresAt: new Date(Date.now() + RENEW_LIFE) },
      ],
    });
    return {
      access_token: access,
      token_type: 'Bearer',
      expires_in: ACCESS_LIFE / 1000,
      refresh_token: renewal,
      scope: connection.scopes.join(' '),
    };
  }

  private async end(userId: string, id: string, by: string, actorId = userId) {
    const ended = await this.prisma.$transaction((tx) => endAssistants(tx, { userId, id }));
    if (ended) await this.audit.log(actorId, 'assistant.disconnected', 'AssistantConnection', id, { by });
    return ended > 0;
  }

  /** Every step checks the whole request again; nothing from the browser is trusted. */
  private async check(params: OAuthParams) {
    const clientId = text(params.client_id, 100);
    const redirectUri = text(params.redirect_uri);
    const client = clientId ? await this.prisma.assistantClient.findUnique({ where: { id: clientId } }) : null;
    const name = assistantAt(redirectUri);
    if (!client || !redirectUri || !name || !isRegistered(redirectUri, client.redirectUris)) {
      throw new BadRequestException('This assistant is not known. Remove the connection in your assistant and add it again.');
    }
    const challenge = text(params.code_challenge, 43);
    if (params.response_type !== 'code' || params.code_challenge_method !== 'S256' || !challenge || !/^[\w-]{43}$/.test(challenge)) {
      throw new BadRequestException('The assistant sent an incomplete request. Start again in your assistant.');
    }
    this.assertOurs(params.resource);
    const asked = text(params.scope)?.split(' ') ?? [];
    const scopes = withReading(asked);
    return {
      clientId: client.id,
      redirectUri,
      name,
      challenge,
      state: text(params.state, 2000),
      scopes: scopes.length ? scopes : (['bookings:read'] as AssistantScope[]),
    };
  }

  /** RFC 8707: a key for us must not be asked for in the name of another address. */
  private assertOurs(resource: unknown) {
    if (resource === undefined || resource === '') return;
    if (typeof resource === 'string' && resource.replace(/\/$/, '') === mcpAddress()) return;
    throw new OAuthError('invalid_target', `The resource must be ${mcpAddress()}.`);
  }

  private back(request: { redirectUri: string; state?: string }, answer: Record<string, string>) {
    const url = new URL(request.redirectUri);
    for (const [key, value] of Object.entries({ ...answer, iss: apiBaseUrl() })) url.searchParams.set(key, value);
    if (request.state !== undefined) url.searchParams.set('state', request.state);
    return url.toString();
  }

  /** An admin account opens other people's data, so it never goes to an assistant. */
  private async assertCustomer(userId: string) {
    const user = await activeAccount(this.prisma, userId);
    if (user.role === 'ADMIN') throw new ForbiddenException('An admin account cannot be connected to an assistant.');
  }

  private async isCustomer(userId: string) {
    try {
      await this.assertCustomer(userId);
      return true;
    } catch (error) {
      if (error instanceof UnauthorizedException || error instanceof ForbiddenException) return false;
      throw error;
    }
  }
}
