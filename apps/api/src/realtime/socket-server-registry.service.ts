import { Injectable } from '@nestjs/common';
import { Server } from 'socket.io';

@Injectable()
export class SocketServerRegistry {
  private server?: Server;
  private readonly activeConversations = new Map<string, Map<string, number>>();

  setServer(server: Server) {
    this.server = server;
  }

  emitToRoom(room: string, event: string, payload: unknown) {
    this.server?.to(room).emit(event, payload);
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
