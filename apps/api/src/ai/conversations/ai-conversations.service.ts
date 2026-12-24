import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { AiLanguage } from '../safety/ai-safety.service';
import {
  AiMessageFeedbackDto,
  CreateAiConversationDto,
  ListAiConversationsDto,
  UpdateAiConversationDto,
} from './dto/ai-conversation.dto';

export interface StoredAiMessage {
  id: string;
  role: string;
  content: string;
  uiBlocks?: unknown;
  toolCalls?: unknown;
  needsReview: boolean;
  reviewReason?: string | null;
  createdAt: Date;
}

@Injectable()
export class AiConversationsService {
  constructor(private prisma: PrismaService) {}

  private db() {
    return this.prisma as any;
  }

  private async owned(userId: string, id: string) {
    const row = await this.db().aiConversation.findFirst({
      where: { id, userId, deletedAt: null },
    });
    if (!row) throw new NotFoundException('Conversation not found.');
    return row;
  }

  private toMessage(row: any): StoredAiMessage {
    return {
      id: row.id,
      role: row.role,
      content: row.content,
      uiBlocks: row.uiBlocks ?? undefined,
      toolCalls: row.toolCalls ?? undefined,
      needsReview: !!row.needsReview,
      reviewReason: row.reviewReason ?? null,
      createdAt: row.createdAt,
    };
  }

  async create(userId: string, dto: CreateAiConversationDto = {}) {
    const row = await this.db().aiConversation.create({
      data: {
        userId,
        title: dto.title?.trim().slice(0, 120) || 'New conversation',
        language: dto.language || 'en',
      },
    });
    return this.toConversation(row);
  }

  private toConversation(row: any) {
    return {
      id: row.id,
      title: row.title,
      language: row.language,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      archivedAt: row.archivedAt ?? null,
    };
  }

  async list(userId: string, dto: ListAiConversationsDto = {}) {
    const rows = await this.db().aiConversation.findMany({
      where: { userId, deletedAt: null },
      orderBy: { updatedAt: 'desc' },
      take: Math.min(dto.limit ?? 30, 100),
    });
    return rows.map((row: any) => this.toConversation(row));
  }

  async get(userId: string, id: string) {
    const conversation = await this.owned(userId, id);
    const messages = await this.db().aiChatMessage.findMany({
      where: { conversationId: id },
      orderBy: { createdAt: 'asc' },
      take: 200,
    });
    return {
      conversation: this.toConversation(conversation),
      messages: messages.map((row: any) => this.toMessage(row)),
    };
  }

  async update(userId: string, id: string, dto: UpdateAiConversationDto) {
    await this.owned(userId, id);
    const row = await this.db().aiConversation.update({
      where: { id },
      data: {
        ...(dto.title != null ? { title: dto.title.trim().slice(0, 120) || 'New conversation' } : {}),
        ...(dto.language != null ? { language: dto.language } : {}),
        ...(dto.archived != null ? { archivedAt: dto.archived ? new Date() : null } : {}),
      },
    });
    return this.toConversation(row);
  }

  async remove(userId: string, id: string) {
    await this.owned(userId, id);
    await this.db().aiConversation.update({ where: { id }, data: { deletedAt: new Date() } });
    return { id, deleted: true };
  }

  async removeAll(userId: string) {
    const result = await this.db().aiConversation.updateMany({
      where: { userId, deletedAt: null },
      data: { deletedAt: new Date() },
    });
    return { deleted: result.count, all: true };
  }

  async addMessage(
    userId: string,
    conversationId: string | undefined,
    input: {
      role: 'user' | 'assistant' | 'tool';
      content: string;
      uiBlocks?: unknown;
      toolCalls?: unknown;
      provider?: string;
      model?: string;
      tokensIn?: number;
      tokensOut?: number;
      latencyMs?: number;
      needsReview?: boolean;
      reviewReason?: string;
    },
  ): Promise<StoredAiMessage | null> {
    if (!conversationId) return null; // Guest turns are intentionally ephemeral.
    await this.owned(userId, conversationId);
    const row = await this.db().aiChatMessage.create({
      data: {
        conversationId,
        role: input.role,
        content: input.content.slice(0, 12000),
        uiBlocks: input.uiBlocks ?? undefined,
        toolCalls: input.toolCalls ?? undefined,
        provider: input.provider ?? null,
        model: input.model ?? null,
        tokensIn: input.tokensIn ?? null,
        tokensOut: input.tokensOut ?? null,
        latencyMs: input.latencyMs ?? null,
        needsReview: input.needsReview ?? false,
        reviewReason: input.reviewReason ?? null,
      },
    });
    await this.db().aiConversation.update({ where: { id: conversationId }, data: { updatedAt: new Date() } });
    return this.toMessage(row);
  }

  async feedback(userId: string, messageId: string, dto: AiMessageFeedbackDto) {
    const message = await this.db().aiChatMessage.findFirst({
      where: { id: messageId, conversation: { userId, deletedAt: null } },
      select: { id: true },
    });
    if (!message) throw new NotFoundException('Message not found.');
    const row = await this.db().aiFeedback.upsert({
      where: { messageId_userId: { messageId, userId } },
      update: { rating: dto.rating, reason: dto.reason ?? null, comment: dto.comment ?? null },
      create: { messageId, userId, rating: dto.rating, reason: dto.reason ?? null, comment: dto.comment ?? null },
    });
    return { id: row.id, rating: row.rating };
  }

  async recordToolCall(input: {
    messageId?: string;
    tool: string;
    argsRedacted: Record<string, unknown>;
    resultSummary?: string;
    status: string;
    durationMs?: number;
  }) {
    await this.db().aiToolCall.create({
      data: {
        messageId: input.messageId ?? null,
        tool: input.tool.slice(0, 80),
        argsRedacted: input.argsRedacted,
        resultSummary: input.resultSummary?.slice(0, 500) ?? null,
        status: input.status,
        durationMs: input.durationMs ?? null,
      },
    });
  }

  async createEscalation(input: {
    userId?: string;
    conversationId?: string;
    messageId?: string;
    reason: string;
    summary?: string;
  }) {
    const row = await this.db().aiSupportEscalation.create({
      data: {
        userId: input.userId ?? null,
        conversationId: input.conversationId ?? null,
        messageId: input.messageId ?? null,
        reason: input.reason.slice(0, 200),
        summary: input.summary?.slice(0, 2000) ?? null,
      },
    });
    return { id: row.id, status: row.status };
  }

  async listReviewQueue(limit = 100) {
    const rows = await this.db().aiChatMessage.findMany({
      where: { needsReview: true },
      orderBy: { createdAt: 'desc' },
      take: Math.min(limit, 200),
      select: {
        id: true,
        content: true,
        reviewReason: true,
        createdAt: true,
        conversation: { select: { language: true, userId: true } },
      },
    });
    return rows.map((row: any) => ({
      id: row.id,
      content: row.content,
      reviewReason: row.reviewReason,
      language: row.conversation?.language ?? 'en',
      createdAt: row.createdAt,
    }));
  }

  async resolveReview(messageId: string) {
    const row = await this.db().aiChatMessage.update({
      where: { id: messageId },
      data: { needsReview: false, reviewReason: null },
    });
    return { id: row.id, needsReview: false };
  }

  languageFor(userId: string | undefined, requested?: AiLanguage): AiLanguage {
    return requested ?? 'en';
  }
}
