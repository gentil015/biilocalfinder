import { randomUUID } from 'crypto';
import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import Redis from 'ioredis';
import { Server } from 'socket.io';

const CHANNEL = 'bii:realtime';

@Injectable()
export class SocketServerRegistry implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger('Realtime');
  private readonly instanceId = randomUUID();
  private server?: Server;
  private pub?: Redis;
  private sub?: Redis;
  private warned = false;
  private readonly activeConversations = new Map<string, Map<string, number>>();

  // The API runs as several copies at once, and two people in one chat are often
  // connected to different copies. Redis passes each event to the others. When
  // it is unavailable, people on the same copy still get live events and
  // everyone else receives them from the catch-up request.
  onModuleInit() {
    const url = process.env.REDIS_URL;
    if (!url || process.env.NODE_ENV === 'test') return;
    const retryStrategy = (attempt: number) => Math.min(attempt * 1_000, 30_000);
    this.pub = new Redis(url, { maxRetriesPerRequest: 1, enableOfflineQueue: false, retryStrategy });
    this.sub = new Redis(url, { maxRetriesPerRequest: null, retryStrategy });
    this.pub.on('error', (error) => this.warnOnce(error));
    this.sub.on('error', (error) => this.warnOnce(error));
    this.pub.on('ready', () => (this.warned = false));
    this.sub.on('message', (_channel, raw) => this.receive(raw));
    this.sub.subscribe(CHANNEL).catch((error) => this.warnOnce(error));
  }

  onModuleDestroy() {
    this.pub?.disconnect();
    this.sub?.disconnect();
  }

  private warnOnce(error: Error) {
    if (this.warned) return;
    this.warned = true;
    this.logger.warn(`Live events are limited to this server copy: ${error.message}`);
  }

  private receive(raw: string) {
    try {
      const { from, room, event, payload } = JSON.parse(raw);
      if (from !== this.instanceId) this.server?.to(room).emit(event, payload);
    } catch (error) {
      this.logger.warn(`Ignored an unreadable live event: ${(error as Error).message}`);
    }
  }

  /** Passes an event to the other API copies only. */
  publish(room: string, event: string, payload: unknown) {
    if (!this.pub) return;
    this.pub
      .publish(CHANNEL, JSON.stringify({ from: this.instanceId, room, event, payload }))
      .catch((error) => this.warnOnce(error));
  }

  setServer(server: Server) {
    this.server = server;
  }

  emitToRoom(room: string, event: string, payload: unknown) {
    this.server?.to(room).emit(event, payload);
    this.publish(room, event, payload);
  }

  setActiveConversation(userId: string, conversationId: string, ttlMs = 300_000) {
    const rooms = this.activeConversations.get(userId) ?? new Map<string, number>();
    rooms.set(conversationId, Date.now() + ttlMs);
    this.activeConversations.set(userId, rooms);
  }

  clearActiveConversation(userId: string, conversationId?: string) {
    if (!conversationId) {
      this.activeConversations.delete(userId);
      return;
    }
    const rooms = this.activeConversations.get(userId);
    if (!rooms) return;
    rooms.delete(conversationId);
    if (rooms.size === 0) this.activeConversations.delete(userId);
  }

  isViewingConversation(userId: string, conversationId: string): boolean {
    const rooms = this.activeConversations.get(userId);
    if (!rooms) return false;
    const expiresAt = rooms.get(conversationId);
    if (!expiresAt) return false;
    if (expiresAt < Date.now()) {
      this.clearActiveConversation(userId, conversationId);
      return false;
    }
    return true;
  }

  static userRoom(userId: string) {
    return `user:${userId}`;
  }

  static conversationRoom(conversationId: string) {
    return `conversation:${conversationId}`;
  }
}
