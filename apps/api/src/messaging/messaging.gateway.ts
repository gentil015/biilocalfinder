import { Logger, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { RestrictionType } from '@prisma/client';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  OnGatewayInit,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { MessagingService } from './messaging.service';
import { SocketServerRegistry } from '../realtime/socket-server-registry.service';
import { PrismaService } from '../prisma/prisma.service';
import { ACCESS_COOKIE, getCookie } from '../auth/session-cookies';
import { isAllowedOrigin } from '../common/utils/cors';

interface AuthedSocket extends Socket {
  data: { userId: string; activeConversationId?: string };
}

const onlineCounts = new Map<string, number>();
const typingTimers = new Map<string, ReturnType<typeof setTimeout>>();
const messageRate = new Map<string, number[]>();
const typingRate = new Map<string, number[]>();

function allow(counter: Map<string, number[]>, key: string, max: number, windowMs: number) {
  const now = Date.now();
  const recent = (counter.get(key) ?? []).filter((timestamp) => now - timestamp < windowMs);
  if (recent.length >= max) {
    counter.set(key, recent);
    return false;
  }
  recent.push(now);
  counter.set(key, recent);
  return true;
}

@WebSocketGateway({
  cors: { origin: (origin, callback) => callback(null, isAllowedOrigin(origin)), credentials: true },
  // `cors` only covers the polling transport. Browsers do not apply CORS to
  // WebSocket upgrades but do attach cookies, so without this check any site
  // could open a socket as a signed-in visitor.
  allowRequest: (req, callback) => callback(null, isAllowedOrigin(req.headers.origin)),
})
export class MessagingGateway implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect {
  private readonly logger = new Logger('MessagingGateway');

  @WebSocketServer() server: Server;

  constructor(
    private jwt: JwtService,
    private messagingService: MessagingService,
    private registry: SocketServerRegistry,
    private prisma: PrismaService,
  ) {}

  afterInit(server: Server) {
    this.registry.setServer(server);
  }

  private readonly signIns = new WeakMap<Socket, Promise<void>>();

  handleConnection(socket: AuthedSocket) {
    const signIn = this.signIn(socket);
    this.signIns.set(socket, signIn);
    return signIn;
  }

  /**
   * Phones and browsers say which chat they opened as soon as they are
   * connected, before we have checked who they are. Without this wait the join
   * failed and that chat got no live messages.
   */
  private async signedIn(socket: AuthedSocket) {
    await this.signIns.get(socket);
    if (!socket.data?.userId) throw new UnauthorizedException();
    return socket.data.userId;
  }

  private async signIn(socket: AuthedSocket) {
    try {
      const token =
        (socket.handshake.auth?.token as string | undefined) ??
        getCookie(socket.handshake as any, ACCESS_COOKIE);
      if (!token) throw new UnauthorizedException();
      const payload = this.jwt.verify(token, {
        secret: process.env.JWT_SECRET,
        algorithms: ['HS256'],
      });
      const user = await this.prisma.user.findUnique({
        where: { id: payload.sub },
        select: {
          id: true,
          status: true,
          accountRestrictions: {
            where: {
              status: 'ACTIVE',
              restrictionType: {
                in: [RestrictionType.TEMPORARY_SUSPENSION, RestrictionType.PERMANENT_SUSPENSION],
              },
              OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
            },
            select: { id: true },
            take: 1,
          },
        },
      });
      if (!user || user.status !== 'ACTIVE' || user.accountRestrictions.length > 0) {
        throw new UnauthorizedException();
      }

      socket.data.userId = payload.sub;
      socket.join(SocketServerRegistry.userRoom(payload.sub));
      const partners = await this.messagingService.conversationPartnerUserIds(payload.sub);
      const count = (onlineCounts.get(payload.sub) ?? 0) + 1;
      onlineCounts.set(payload.sub, count);
      socket.emit('presence:snapshot', {
        userIds: partners.filter((userId) => (onlineCounts.get(userId) ?? 0) > 0),
      });

      if (count === 1) {
        partners.forEach((userId) =>
          this.registry.emitToRoom(SocketServerRegistry.userRoom(userId), 'presence:update', {
            userId: payload.sub,
            online: true,
          }),
        );
      }
    } catch {
      this.logger.warn('Rejected unauthenticated socket connection');
      socket.disconnect(true);
    }
  }

  async handleDisconnect(socket: AuthedSocket) {
    const userId = socket.data?.userId;
    if (!userId) return;
    typingTimers.forEach((timer, key) => {
      if (key.startsWith(`${socket.id}:`)) {
        clearTimeout(timer);
        typingTimers.delete(key);
      }
    });
    messageRate.delete(socket.id);
    typingRate.delete(socket.id);
    // Only what this socket had open: the same person may still be reading a
    // conversation in another tab or on their phone.
    if (socket.data.activeConversationId) {
      this.registry.clearActiveConversation(userId, socket.data.activeConversationId);
    }
    const count = Math.max((onlineCounts.get(userId) ?? 1) - 1, 0);
    if (count > 0) {
      onlineCounts.set(userId, count);
    } else {
      onlineCounts.delete(userId);
      const partners = await this.messagingService.conversationPartnerUserIds(userId).catch(() => []);
      partners.forEach((partnerId) =>
        this.registry.emitToRoom(SocketServerRegistry.userRoom(partnerId), 'presence:update', {
          userId,
          online: false,
        }),
      );
    }
  }

  @SubscribeMessage('conversation:join')
  async onJoinConversation(@ConnectedSocket() socket: AuthedSocket, @MessageBody() conversationId: string) {
    if (typeof conversationId !== 'string') throw new Error('Invalid conversation');
    await this.messagingService.assertParticipant(conversationId, await this.signedIn(socket));
    socket.join(SocketServerRegistry.conversationRoom(conversationId));
    socket.data.activeConversationId = conversationId;
    this.registry.setActiveConversation(socket.data.userId, conversationId);
  }

  @SubscribeMessage('typing')
  async onTyping(
    @ConnectedSocket() socket: AuthedSocket,
    @MessageBody() payload: { conversationId: string; isTyping: boolean },
  ) {
    if (!payload || typeof payload.conversationId !== 'string' || typeof payload.isTyping !== 'boolean') {
      throw new Error('Invalid typing payload');
    }
    if (!allow(typingRate, socket.id, 20, 10_000)) throw new Error('Too many typing updates');
    await this.messagingService.assertParticipant(payload.conversationId, await this.signedIn(socket));

    const key = `${socket.id}:${payload.conversationId}`;
    const existing = typingTimers.get(key);
    if (existing) clearTimeout(existing);
    this.sendTyping(socket, payload.conversationId, payload.isTyping);

    if (payload.isTyping) {
      typingTimers.set(
        key,
        setTimeout(() => {
          typingTimers.delete(key);
          this.sendTyping(socket, payload.conversationId, false);
        }, 3000),
      );
    }
  }

  private sendTyping(socket: AuthedSocket, conversationId: string, isTyping: boolean) {
    const room = SocketServerRegistry.conversationRoom(conversationId);
    const event = { conversationId, userId: socket.data.userId, isTyping };
    socket.to(room).emit('typing', event);
    this.registry.publish(room, 'typing', event);
  }

  @SubscribeMessage('conversation:leave')
  async onLeaveConversation(@ConnectedSocket() socket: AuthedSocket, @MessageBody() conversationId: string) {
    if (typeof conversationId !== 'string') return;
    await this.signIns.get(socket);
    socket.leave(SocketServerRegistry.conversationRoom(conversationId));
    if (socket.data.activeConversationId === conversationId) socket.data.activeConversationId = undefined;
    this.registry.clearActiveConversation(socket.data?.userId, conversationId);
  }

  @SubscribeMessage('message:send')
  async onMessageSend(
    @ConnectedSocket() socket: AuthedSocket,
    @MessageBody()
    payload: {
      conversationId: string;
      body?: string;
      attachments?: { storageKey: string }[];
      clientMessageId?: string;
    },
  ) {
    if (!payload || typeof payload.conversationId !== 'string') throw new Error('Invalid message payload');
    if (!allow(messageRate, socket.id, 10, 10_000)) throw new Error('Too many messages');
    const body = typeof payload.body === 'string' ? payload.body : undefined;
    if (body && body.length > 5000) throw new Error('Invalid message body');
    const attachments = Array.isArray(payload.attachments) ? payload.attachments : [];
    if ((!body || body.trim().length === 0) && attachments.length === 0) {
      throw new Error('A message needs text or at least one attachment');
    }
    if (attachments.some((attachment) => typeof attachment?.storageKey !== 'string')) {
      throw new Error('Invalid attachment');
    }
    const clientMessageId =
      typeof payload.clientMessageId === 'string' && /^[A-Za-z0-9_-]{8,64}$/.test(payload.clientMessageId)
        ? payload.clientMessageId
        : undefined;
    return this.messagingService.sendMessage(
      payload.conversationId,
      await this.signedIn(socket),
      body,
      attachments.map(({ storageKey }) => ({ storageKey })),
      { clientMessageId },
    );
  }

  @SubscribeMessage('message:read')
  async onMessageRead(@ConnectedSocket() socket: AuthedSocket, @MessageBody() conversationId: string) {
    if (typeof conversationId !== 'string') throw new Error('Invalid conversation');
    return this.messagingService.markRead(conversationId, await this.signedIn(socket));
  }
}
