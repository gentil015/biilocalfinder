import { hireQuestion } from '../hire/hire-rules';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { MessageKind, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ProviderContextService } from '../providers/provider-context.service';
import { WorkspaceContextService } from '../common/workspace/workspace-context.service';
import { NotificationsService } from '../notifications/notifications.service';
import {
  ALLOWED_AUDIO_MIME_TYPES,
  ALLOWED_IMAGE_MIME_TYPES,
  ALLOWED_VIDEO_MIME_TYPES,
  MAX_UPLOAD_BYTES,
  MAX_VIDEO_UPLOAD_BYTES,
  STORAGE_SERVICE,
  StorageService,
} from '../files/storage.interface';
import { BOOKING_CONTACT_VISIBLE_STATUSES } from '../bookings/booking-contact';
import { sniffMessageMime } from '../verification/file-sniffer';
import { SocketServerRegistry } from '../realtime/socket-server-registry.service';
import { StartConversationDto } from './dto/start-conversation.dto';
import { MAX_MESSAGE_ATTACHMENTS, MessageAttachmentRefDto, MessageLocationDto } from './dto/send-message.dto';
import type { ListConversationsDto } from './dto/list-conversations.dto';
import type { ListMessagesDto } from './dto/list-messages.dto';

export const MESSAGE_ATTACHMENT_PREFIX = 'message-attachments';
export const MESSAGE_EDIT_WINDOW_MS = 15 * 60_000;
const UPDATES_LIMIT = 100;
const LATEST_LIMIT = 50;
// A message saved by a slow transaction can become visible slightly after a
// newer one; looking back a little means it is never skipped.
const CURSOR_OVERLAP_MS = 5_000;
const NOTIFY_TIMEOUT_MS = 4_000;
const OPEN_REQUEST = ['OPEN', 'QUOTED', 'NEGOTIATING', 'ACCEPTED', 'BOOKED'] as const;
// Shown as they are by app versions that still try to open a chat directly.
const ASK_FIRST = 'Send a request first. The chat with this provider opens with it.';
const READ_ONLY = 'This old chat is closed for new messages. Send a request to talk to this provider.';

export interface SendMessageExtras {
  clientMessageId?: string;
  replyToId?: string;
  location?: MessageLocationDto;
}

const MESSAGE_INCLUDE = {
  sender: { select: { id: true, firstName: true, lastName: true, avatarUrl: true } },
  attachments: true,
  reactions: { select: { userId: true, emoji: true } },
  replyTo: {
    select: {
      id: true,
      senderId: true,
      kind: true,
      body: true,
      latitude: true,
      locationLabel: true,
      deletedAt: true,
      sender: { select: { id: true, firstName: true, lastName: true } },
      attachments: { select: { mimeType: true, fileName: true }, take: 1 },
    },
  },
  quote: {
    select: {
      id: true,
      price: true,
      currency: true,
      description: true,
      estimatedDuration: true,
      proposedDate: true,
      place: true,
      expiresAt: true,
      status: true,
    },
  },
  quoteRevision: {
    select: {
      id: true,
      price: true,
      message: true,
      proposedBy: true,
      estimatedDuration: true,
      proposedDate: true,
      status: true,
    },
  },
  agreement: true,
};

// Participants are always needed to render a thread header, and the linked
// request is what ties a conversation to a quote/history in the UI.
const CONVERSATION_INCLUDE = {
  participants: {
    include: {
      client: { include: { user: { select: { id: true, firstName: true, lastName: true, avatarUrl: true } } } },
      provider: {
        select: {
          id: true,
          businessName: true,
          user: { select: { id: true, firstName: true, lastName: true, avatarUrl: true } },
        },
      },
    },
  },
  serviceRequest: { select: { id: true, title: true, status: true } },
} as const;

/** A deleted message keeps its place in the chat but never its content. */
export function hideDeleted<T>(message: T): T {
  const m = message as any;
  if (!m) return message;
  if (m.deletedAt) {
    return {
      ...m,
      body: null,
      latitude: null,
      longitude: null,
      locationLabel: null,
      attachments: [],
      reactions: [],
      replyTo: null,
    };
  }
  if (m.replyTo?.deletedAt) {
    return { ...m, replyTo: { ...m.replyTo, body: null, latitude: null, locationLabel: null, attachments: [] } };
  }
  return message;
}

function attachmentPreview(mimeType: string) {
  if (mimeType.startsWith('video/')) return 'Sent a video';
  if (mimeType.startsWith('audio/')) return 'Sent a voice message';
  if (mimeType === 'application/pdf') return 'Sent a document';
  return 'Sent a photo';
}

/**
 * Text stored with a shared place. Older app versions show only the text, so it
 * has to work on its own: a name and a link any phone can open.
 */
function locationText(location: MessageLocationDto) {
  const label = location.label?.trim() || 'Shared location';
  return `📍 ${label}\nhttps://www.google.com/maps/search/?api=1&query=${location.latitude},${location.longitude}`;
}

function providerFromParticipants(conversation: any) {
  return conversation?.participants?.find((participant: any) => participant?.provider)?.provider ?? null;
}

@Injectable()
export class MessagingService {
  private readonly logger = new Logger('MessagingService');

  constructor(
    private prisma: PrismaService,
    private providerContext: ProviderContextService,
    private notifications: NotificationsService,
    private workspaceContext?: WorkspaceContextService,
    @Inject(STORAGE_SERVICE) private storage?: StorageService,
    private registry?: SocketServerRegistry,
  ) {}

  private emit(conversationId: string, event: string, payload: unknown) {
    this.registry?.emitToRoom(SocketServerRegistry.conversationRoom(conversationId), event, payload);
  }

  private emitToUser(userId: string, event: string, payload: unknown) {
    this.registry?.emitToRoom(SocketServerRegistry.userRoom(userId), event, payload);
  }

  private async isConversationParticipant(conversationId: string, userId: string, db: any = this.prisma) {
    const [clientProfile, providerIds] = await Promise.all([
      db.clientProfile.findUnique({ where: { userId } }),
      this.providerContext.getProviderIdsForUser(userId),
    ]);
    if (!clientProfile && providerIds.length === 0) return false;
    const participant = await db.conversationParticipant.findFirst({
      where: {
        conversationId,
        OR: [
          ...(clientProfile ? [{ clientId: clientProfile.id }] : []),
          ...providerIds.map((providerId: string) => ({ providerId })),
        ],
      },
      select: { id: true },
    });
    return !!participant;
  }

  /** Unread totals for a page of conversations in one query, not one per row. */
  private async unreadCounts(lastReadByConversation: Map<string, Date | null | undefined>, userId: string) {
    if (lastReadByConversation.size === 0) return new Map<string, number>();
    const groups = await this.prisma.message.groupBy({
      by: ['conversationId'],
      where: {
        senderId: { not: userId },
        deletedAt: null,
        OR: [...lastReadByConversation].map(([conversationId, lastReadAt]) => ({
          conversationId,
          ...(lastReadAt ? { createdAt: { gt: lastReadAt } } : {}),
        })),
      },
      _count: { _all: true },
    });
    return new Map(groups.map((group) => [group.conversationId, group._count._all] as const));
  }

  private async unreadCount(conversationId: string, userId: string, lastReadAt?: Date | null) {
    return this.prisma.message.count({
      where: {
        conversationId,
        senderId: { not: userId },
        deletedAt: null,
        ...(lastReadAt ? { createdAt: { gt: lastReadAt } } : {}),
      },
    });
  }

  /**
   * A chat always belongs to a service request. With a request this opens the
   * chat with one provider of it; with only a provider it opens the chat of a
   * job that is still going on. Otherwise the client has to send a request.
   */
  async startConversation(userId: string, dto: StartConversationDto) {
    const clientProfile = await this.prisma.clientProfile.findUnique({ where: { userId } });
    if (!clientProfile) {
      throw new ForbiddenException('Only client accounts can start a conversation with a provider');
    }
    const request = await this.prisma.serviceRequest.findFirst({
      where: {
        clientId: clientProfile.id,
        ...(dto.requestId ? { id: dto.requestId } : { status: { in: [...OPEN_REQUEST] } }),
        // Only a provider the client asked, or who sent a price.
        OR: [{ providerId: dto.providerId }, { quotes: { some: { providerId: dto.providerId } } }],
      },
      orderBy: { createdAt: 'desc' },
      select: { id: true },
    });
    if (!request) throw new ConflictException(ASK_FIRST);

    const { id, created } = await this.prisma.$transaction((tx) =>
      this.chatOf(tx, request.id, clientProfile.id, dto.providerId),
    );
    const message = dto.body ? await this.sendMessage(id, userId, dto.body.trim()) : null;
    const conversation = await this.getConversation(id, userId);
    return { ...conversation, created, message };
  }

  /** The one chat of this provider about this request, made when it is missing. */
  private async chatOf(tx: Prisma.TransactionClient, serviceRequestId: string, clientId: string, providerId: string) {
    const find = () =>
      tx.conversation.findFirst({
        where: { serviceRequestId, participants: { some: { providerId } } },
        select: { id: true },
      });
    const existing = await find();
    if (existing) return { id: existing.id, created: false };
    // Two at the same moment: the database lets one through, the other waits for it.
    const { count } = await tx.conversation.createMany({ data: [{ serviceRequestId, providerId }], skipDuplicates: true });
    if (!count) return { id: (await find())!.id, created: false };
    const { id } = await tx.conversation.findFirstOrThrow({ where: { serviceRequestId, providerId }, select: { id: true } });
    await tx.conversationParticipant.createMany({
      data: [{ conversationId: id, clientId }, { conversationId: id, providerId }],
    });
    return { id, created: true };
  }

  /** Old chats without a request can be read but not written in. */
  private async assertHasRequest(conversationId: string) {
    const chat = await this.prisma.conversation.findUnique({
      where: { id: conversationId },
      select: { serviceRequestId: true },
    });
    if (!chat?.serviceRequestId) throw new ForbiddenException(READ_ONLY);
  }

  async getConversation(conversationId: string, userId: string) {
    const viewer = await this.assertParticipant(conversationId, userId);
    const conversation = await this.prisma.conversation.findUnique({
      where: { id: conversationId },
      include: { ...CONVERSATION_INCLUDE, hireCheck: true },
    });
    if (!conversation) throw new NotFoundException('Conversation not found');
    const { hireCheck, ...shared } = conversation;
    return {
      ...shared,
      hire: hireQuestion(hireCheck, conversation.serviceRequest?.status, viewer.clientId ? 'CLIENT' : 'PROVIDER'),
      provider: providerFromParticipants(conversation),
      contactPhone: await this.contactPhone(conversation, viewer),
      unreadCount: await this.unreadCount(conversationId, userId, viewer.lastReadAt),
    };
  }

  // The same rule as the booking page: a phone number is only shared once the
  // two sides have an accepted booking, never because they opened a chat.
  private async contactPhone(
    conversation: { participants: { clientId: string | null; providerId: string | null }[] },
    viewer: { clientId: string | null },
  ): Promise<string | null> {
    const clientId = conversation.participants.find((p) => p.clientId)?.clientId;
    const providerId = conversation.participants.find((p) => p.providerId)?.providerId;
    if (!clientId || !providerId) return null;
    const booking = await this.prisma.booking.findFirst({
      where: { clientId, providerId, status: { in: [...BOOKING_CONTACT_VISIBLE_STATUSES] } },
      select: {
        client: { select: { user: { select: { phone: true } } } },
        provider: { select: { phone: true, user: { select: { phone: true } } } },
      },
    });
    if (!booking) return null;
    return viewer.clientId === clientId
      ? booking.provider.phone ?? booking.provider.user.phone ?? null
      : booking.client.user.phone ?? null;
  }

  async listConversations(userId: string, query: ListConversationsDto = {}) {
    const [clientProfile, providerIds] = await Promise.all([
      this.prisma.clientProfile.findUnique({ where: { userId } }),
      this.providerContext.getProviderIdsForUser(userId),
    ]);

    const active = this.workspaceContext?.getForUser(userId);
    const isMember = active?.role === 'MEMBER';
    const memberScope = isMember
      ? {
          AND: [
            {
              OR: [
                { serviceRequest: { assignedMembershipId: active.membershipId } },
                ...(clientProfile ? [{ participants: { some: { clientId: clientProfile.id } } }] : []),
              ],
            },
          ],
        }
      : {};

    const page = Math.max(1, query.page ?? 1);
    const limit = Math.min(50, Math.max(1, query.limit ?? 50));
    const rows = await this.prisma.conversation.findMany({
      where: {
        ...memberScope,
        participants: {
          some: {
            OR: [
              ...(clientProfile ? [{ clientId: clientProfile.id }] : []),
              ...providerIds.map((providerId) => ({ providerId })),
            ],
          },
        },
      },
      include: {
        participants: {
          include: {
            client: { include: { user: { select: { id: true, firstName: true, lastName: true, avatarUrl: true } } } },
            provider: {
              select: {
                id: true,
                businessName: true,
                user: { select: { id: true, firstName: true, lastName: true, avatarUrl: true } },
              },
            },
          },
        },
        messages: {
          orderBy: { createdAt: 'desc' },
          take: 1,
          include: { attachments: { take: 1 } },
        },
        serviceRequest: { select: { id: true, title: true } },
      },
      orderBy: { updatedAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    });

    const viewers = new Map<string, Date | null | undefined>();
    for (const row of rows as any[]) {
      const viewerParticipant = row.participants.find(
        (participant: any) =>
          (clientProfile && participant.clientId === clientProfile.id) ||
          providerIds.includes(participant.providerId),
      );
      viewers.set(row.id, viewerParticipant?.lastReadAt);
    }
    const unread = await this.unreadCounts(viewers, userId);

    return (rows as any[]).map((row) => ({
      ...row,
      messages: row.messages?.map(hideDeleted),
      provider: providerFromParticipants(row),
      unreadCount: unread.get(row.id) ?? 0,
    }));
  }

  async listMessages(conversationId: string, userId: string, query: ListMessagesDto = {}) {
    await this.assertParticipant(conversationId, userId);
    const limit = Math.min(100, Math.max(1, query.limit ?? 50));
    const before = query.before ? new Date(query.before) : undefined;
    const rows = await this.prisma.message.findMany({
      where: {
        conversationId,
        ...(before && !Number.isNaN(before.getTime()) ? { createdAt: { lt: before } } : {}),
      },
      include: MESSAGE_INCLUDE,
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
    return rows.reverse().map(hideDeleted);
  }

  /**
   * Everything that changed since `since`: new, edited, deleted, reacted to and
   * read messages. Without a cursor it returns the latest messages. `reset`
   * tells the app to replace its list because too much happened to send piecemeal.
   */
  async conversationUpdates(conversationId: string, userId: string, since?: string) {
    const viewer = await this.assertParticipant(conversationId, userId);
    const cursor = new Date(Date.now() - CURSOR_OVERLAP_MS).toISOString();
    const partners = await this.prisma.conversationParticipant.findMany({
      where: { conversationId, id: { not: viewer.id } },
      select: { lastReadAt: true },
    });
    const partnerLastReadAt = partners.reduce<Date | null>(
      (latest, { lastReadAt }) => (lastReadAt && (!latest || lastReadAt > latest) ? lastReadAt : latest),
      null,
    );

    if (since) {
      const changed = await this.prisma.message.findMany({
        where: { conversationId, updatedAt: { gt: new Date(since) } },
        include: MESSAGE_INCLUDE,
        orderBy: { createdAt: 'asc' },
        take: UPDATES_LIMIT + 1,
      });
      if (changed.length <= UPDATES_LIMIT) {
        return { cursor, reset: false, partnerLastReadAt, messages: changed.map(hideDeleted) };
      }
    }
    const latest = await this.prisma.message.findMany({
      where: { conversationId },
      include: MESSAGE_INCLUDE,
      orderBy: { createdAt: 'desc' },
      take: LATEST_LIMIT,
    });
    return { cursor, reset: true, partnerLastReadAt, messages: latest.reverse().map(hideDeleted) };
  }

  // Photos, videos, voice notes and PDFs share one upload endpoint so the
  // composer can attach any of them without a mode switch. MIME is sniffed from the bytes and each
  // media kind keeps its own size limit.
  async uploadAttachment(conversationId: string, userId: string, file: Express.Multer.File | undefined) {
    await this.assertParticipant(conversationId, userId);
    await this.assertHasRequest(conversationId);
    if (!file) throw new BadRequestException('No file provided');

    const mime = sniffMessageMime(file.buffer, file.mimetype);
    const isImage = !!mime && ALLOWED_IMAGE_MIME_TYPES.includes(mime);
    const isVideo = !!mime && ALLOWED_VIDEO_MIME_TYPES.includes(mime);
    const isAudio = !!mime && ALLOWED_AUDIO_MIME_TYPES.includes(mime);
    const isPdf = mime === 'application/pdf';
    if (!mime || (!isImage && !isVideo && !isAudio && !isPdf)) {
      throw new BadRequestException('You can send photos, videos, voice messages and PDF documents');
    }
    if ((isAudio || isPdf) && file.size > MAX_UPLOAD_BYTES) {
      throw new BadRequestException('This file must be 8 MB or smaller');
    }
    if (isImage && file.size > MAX_UPLOAD_BYTES) {
      throw new BadRequestException('Images must be 8 MB or smaller');
    }
    if (isVideo && file.size > MAX_VIDEO_UPLOAD_BYTES) {
      throw new BadRequestException('Videos must be 100 MB or smaller');
    }
    if (!this.storage) throw new Error('Storage service unavailable');

    // Namespaced by conversation and sender so sendMessage below can reject
    // a key the sender did not upload for this thread.
    const result = await this.storage.upload(
      file.buffer,
      file.originalname,
      mime,
      `${MESSAGE_ATTACHMENT_PREFIX}/${conversationId}/${userId}`,
    );
    return { storageKey: result.key, url: result.url, mimeType: mime, sizeBytes: file.size };
  }

  async sendMessage(
    conversationId: string,
    senderId: string,
    body?: string | null,
    attachments: MessageAttachmentRefDto[] = [],
    { clientMessageId, replyToId, location }: SendMessageExtras = {},
  ) {
    await this.assertParticipant(conversationId, senderId);

    // The phone never heard back the first time and is trying again.
    if (clientMessageId) {
      const earlier = await this.findByClientId(conversationId, senderId, clientMessageId);
      if (earlier) return earlier;
    }
    await this.assertHasRequest(conversationId);

    const text = location ? locationText(location) : body?.trim() ?? '';
    if (location && attachments.length > 0) {
      throw new BadRequestException('Send a location on its own');
    }
    if (attachments.length > MAX_MESSAGE_ATTACHMENTS) {
      throw new BadRequestException(`A message can include at most ${MAX_MESSAGE_ATTACHMENTS} attachments`);
    }
    if (!text && attachments.length === 0) {
      throw new BadRequestException('A message needs text or at least one attachment');
    }

    const attachmentPrefix = `${MESSAGE_ATTACHMENT_PREFIX}/${conversationId}/${senderId}/`;
    const seenKeys = new Set<string>();
    for (const attachment of attachments) {
      if (!attachment.storageKey.startsWith(attachmentPrefix) || attachment.storageKey.includes('..')) {
        throw new BadRequestException('Invalid attachment reference');
      }
      if (seenKeys.has(attachment.storageKey)) {
        throw new BadRequestException('The same attachment was included twice');
      }
      seenKeys.add(attachment.storageKey);
    }

    if (replyToId) {
      const original = await this.prisma.message.findFirst({
        where: { id: replyToId, conversationId },
        select: { id: true },
      });
      if (!original) throw new BadRequestException('The message you are replying to is not in this chat');
    }

    if (attachments.length > 0 && !this.storage) throw new Error('Storage service unavailable');
    const stats = await Promise.all(
      attachments.map((attachment) => this.storage!.statObject(attachment.storageKey)),
    );
    if (stats.some((stat) => !stat)) {
      throw new BadRequestException('One or more attachments were not found. Upload them again.');
    }

    const attachmentData = attachments.map((attachment, index) => ({
      storageKey: attachment.storageKey,
      url: this.storage!.getUrl(attachment.storageKey),
      mimeType: stats[index]!.mimeType,
      sizeBytes: stats[index]!.sizeBytes,
      ...(attachment.fileName?.trim() ? { fileName: attachment.fileName.trim() } : {}),
      ...(attachment.durationMs ? { durationMs: attachment.durationMs } : {}),
    }));

    let message;
    try {
      [message] = await this.prisma.$transaction([
        this.prisma.message.create({
          data: {
            conversationId,
            senderId,
            kind: MessageKind.TEXT,
            body: text || null,
            ...(clientMessageId ? { clientMessageId } : {}),
            ...(replyToId ? { replyToId } : {}),
            ...(location
              ? {
                  latitude: location.latitude,
                  longitude: location.longitude,
                  locationLabel: location.label?.trim() || null,
                }
              : {}),
            ...(attachmentData.length > 0 ? { attachments: { create: attachmentData } } : {}),
          },
          include: MESSAGE_INCLUDE,
        }),
        this.prisma.conversation.update({ where: { id: conversationId }, data: { updatedAt: new Date() } }),
      ]);
    } catch (error) {
      // Two copies of the same retry arrived together; the other one won.
      if (clientMessageId && (error as { code?: string }).code === 'P2002') {
        const earlier = await this.findByClientId(conversationId, senderId, clientMessageId);
        if (earlier) return earlier;
      }
      throw error;
    }
    message = hideDeleted(message);

    this.emit(conversationId, 'message:new', message);

    // The message is saved. A problem from here on must not look like a failed
    // send, or the sender would send it again.
    try {
      await this.announceMessage(conversationId, senderId, message, location ? undefined : text);
    } catch (error) {
      this.logger.error(`Message ${message.id} was saved but not announced: ${(error as Error).message}`);
    }
    return message;
  }

  private async findByClientId(conversationId: string, senderId: string, clientMessageId: string) {
    const earlier = await this.prisma.message.findUnique({
      where: { senderId_clientMessageId: { senderId, clientMessageId } },
      include: MESSAGE_INCLUDE,
    });
    if (earlier && earlier.conversationId !== conversationId) {
      throw new ConflictException('This message was already sent in another chat');
    }
    return earlier ? hideDeleted(earlier) : null;
  }

  private async announceMessage(conversationId: string, senderId: string, message: any, text?: string) {
    const [conversation, recipientIds] = await Promise.all([
      this.prisma.conversation.findUnique({
        where: { id: conversationId },
        select: { serviceRequestId: true },
      }),
      this.otherParticipantUserIds(conversationId, senderId),
    ]);
    recipientIds.forEach((userId) =>
      this.emitToUser(userId, 'conversation:updated', {
        conversationId,
        serviceRequestId: conversation?.serviceRequestId,
        lastMessage: message,
      }),
    );
    if (recipientIds.length === 0) return;

    const senderName =
      `${message.sender?.firstName ?? ''} ${message.sender?.lastName ?? ''}`.trim() || 'Someone';
    const files = message.attachments ?? [];
    const preview =
      message.latitude != null
        ? 'Shared a location'
        : text
          ? text.slice(0, 140)
          : files.length > 1
            ? `Sent ${files.length} attachments`
            : attachmentPreview(files[0]?.mimeType ?? '');
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error('notifications timed out')), NOTIFY_TIMEOUT_MS);
    });
    try {
      await Promise.race([
        Promise.all(
          recipientIds.map((userId) =>
            this.notifications.notify({
              userId,
              type: 'NEW_MESSAGE',
              title: 'New message',
              body: `${senderName}: ${preview}`,
              data: { conversationId },
              dedupeKey: `message:${message.id}:${userId}`,
            }),
          ),
        ),
        timeout,
      ]);
    } finally {
      clearTimeout(timer);
    }
  }

  /** Loads a message its sender may still change. */
  private async ownMessage(conversationId: string, messageId: string, userId: string) {
    await this.assertParticipant(conversationId, userId);
    const message = await this.prisma.message.findFirst({ where: { id: messageId, conversationId } });
    if (!message || message.deletedAt) throw new NotFoundException('Message not found');
    if (message.senderId !== userId) throw new ForbiddenException('You can only change your own messages');
    if (message.kind !== MessageKind.TEXT) {
      throw new BadRequestException('Offers and bookings cannot be changed from the chat');
    }
    return message;
  }

  private publishChange(conversationId: string, message: unknown) {
    this.emit(conversationId, 'message:updated', message);
  }

  async editMessage(conversationId: string, messageId: string, userId: string, body: string) {
    const message = await this.ownMessage(conversationId, messageId, userId);
    await this.assertHasRequest(conversationId);
    const text = body.trim();
    if (!text) throw new BadRequestException('Write something first');
    if (message.latitude != null || !message.body) {
      throw new BadRequestException('Only text messages can be edited');
    }
    if (Date.now() - message.createdAt.getTime() > MESSAGE_EDIT_WINDOW_MS) {
      throw new BadRequestException('Messages can be edited for 15 minutes after sending');
    }
    const updated = hideDeleted(
      await this.prisma.message.update({
        where: { id: messageId },
        data: { body: text, editedAt: new Date() },
        include: MESSAGE_INCLUDE,
      }),
    );
    this.publishChange(conversationId, updated);
    return updated;
  }

  // Both people stop seeing the content. Text and files stay in the database so
  // someone cannot abuse a customer and erase the evidence before it is
  // reviewed; an exact location is erased for good.
  async deleteMessage(conversationId: string, messageId: string, userId: string) {
    const message = await this.ownMessage(conversationId, messageId, userId);
    const updated = hideDeleted(
      await this.prisma.message.update({
        where: { id: messageId },
        data: {
          deletedAt: new Date(),
          ...(message.latitude != null
            ? { body: null, latitude: null, longitude: null, locationLabel: null }
            : {}),
        },
        include: MESSAGE_INCLUDE,
      }),
    );
    this.publishChange(conversationId, updated);
    return updated;
  }

  async react(conversationId: string, messageId: string, userId: string, emoji?: string) {
    await this.assertParticipant(conversationId, userId);
    const message = await this.prisma.message.findFirst({
      where: { id: messageId, conversationId, deletedAt: null },
      select: { id: true },
    });
    if (!message) throw new NotFoundException('Message not found');
    if (emoji) {
      await this.prisma.messageReaction.upsert({
        where: { messageId_userId: { messageId, userId } },
        create: { messageId, userId, emoji },
        update: { emoji },
      });
    } else {
      await this.prisma.messageReaction.deleteMany({ where: { messageId, userId } });
    }
    // Moves updatedAt so the other person's catch-up request sees the change.
    const updated = hideDeleted(
      await this.prisma.message.update({
        where: { id: messageId },
        data: { updatedAt: new Date() },
        include: MESSAGE_INCLUDE,
      }),
    );
    this.publishChange(conversationId, updated);
    return updated;
  }

  async createConversationEvent(input: {
    requestId: string;
    providerId: string;
    senderId: string;
    kind: MessageKind;
    body?: string | null;
    quoteId?: string;
    quoteRevisionId?: string;
    agreementId?: string;
    tx?: Prisma.TransactionClient;
  }): Promise<{ conversationId: string; message: any } | null> {
    const db = input.tx ?? this.prisma;
    const request = await db.serviceRequest.findUnique({ where: { id: input.requestId }, select: { clientId: true } });
    if (!request) return null;
    // A provider who answers an open request gets their own chat with the first price.
    const open = (tx: Prisma.TransactionClient) => this.chatOf(tx, input.requestId, request.clientId, input.providerId);
    const conversation = input.tx ? await open(input.tx) : await this.prisma.$transaction(open);
    if (!(await this.isConversationParticipant(conversation.id, input.senderId, db))) return null;

    const operations: Prisma.PrismaPromise<any>[] = [
      db.message.create({
        data: {
          conversationId: conversation.id,
          senderId: input.senderId,
          kind: input.kind,
          body: input.body ?? null,
          ...(input.quoteId ? { quoteId: input.quoteId } : {}),
          ...(input.quoteRevisionId ? { quoteRevisionId: input.quoteRevisionId } : {}),
          ...(input.agreementId ? { agreementId: input.agreementId } : {}),
        },
        include: MESSAGE_INCLUDE,
      }),
      db.conversation.update({ where: { id: conversation.id }, data: { updatedAt: new Date() } }),
    ];

    const [message] = input.tx ? await Promise.all(operations) : await this.prisma.$transaction(operations);

    if (!input.tx) {
      this.publishConversationEvent(conversation.id, message, input.senderId);
    }
    return { conversationId: conversation.id, message };
  }

  publishConversationEvent(conversationId: string, message: unknown, senderId: string) {
    this.emit(conversationId, 'message:new', message);
    void Promise.all([
      this.otherParticipantUserIds(conversationId, senderId),
      this.prisma.conversation.findUnique({ where: { id: conversationId }, select: { serviceRequestId: true } }),
    ]).then(([recipientIds, conversation]) =>
      recipientIds.forEach((userId) =>
        this.emitToUser(userId, 'conversation:updated', {
          conversationId,
          serviceRequestId: conversation?.serviceRequestId,
          lastMessage: message,
        }),
      ),
    );
  }

  async markRead(conversationId: string, userId: string) {
    const participant = await this.assertParticipant(conversationId, userId);
    const readAt = new Date();
    await this.prisma.conversationParticipant.update({
      where: { id: participant.id },
      data: { lastReadAt: readAt },
    });
    await this.prisma.message.updateMany({
      where: { conversationId, senderId: { not: userId }, readAt: null },
      data: { readAt },
    });
    // Clear unread-reminder cooldown once a participant reads; future unread
    // messages can trigger a fresh reminder after the delay.
    await this.prisma.conversation.updateMany({
      where: { id: conversationId },
      data: { unreadReminderSentAt: null },
    });
    const recipientIds = await this.otherParticipantUserIds(conversationId, userId);
    recipientIds.forEach((recipientId) =>
      this.emitToUser(recipientId, 'message:read', { conversationId, userId, readAt }),
    );
    return { success: true, readAt };
  }

  // Returns the participant row (also used to identify the *other*
  // participant's user id for targeted notifications/presence).
  async assertParticipant(conversationId: string, userId: string) {
    const [clientProfile, providerIds] = await Promise.all([
      this.prisma.clientProfile.findUnique({ where: { userId } }),
      this.providerContext.getProviderIdsForUser(userId),
    ]);

    const participant = await this.prisma.conversationParticipant.findFirst({
      where: {
        conversationId,
        OR: [
          ...(clientProfile ? [{ clientId: clientProfile.id }] : []),
          ...providerIds.map((providerId) => ({ providerId })),
        ],
      },
    });
    if (!participant) throw new ForbiddenException('Not a participant in this conversation');
    const active = this.workspaceContext?.getForUser(userId);
    const isOwnClientThread = !!clientProfile && participant.clientId === clientProfile.id;
    if (!isOwnClientThread) {
      // The REST controller supplies a workspace context; the socket gateway
      // does not. Fall back to the membership for the provider on this thread
      // so a MEMBER cannot bypass assignment scoping by using the socket.
      let memberScope: { membershipId: string } | null = null;
      if (active?.role === 'MEMBER') {
        memberScope = { membershipId: active.membershipId };
      } else if (!active && participant.providerId) {
        const provider = await this.prisma.provider.findUnique({
          where: { id: participant.providerId },
          select: { workspaceId: true },
        });
        const membership = provider
          ? await this.prisma.workspaceMembership.findUnique({
              where: {
                workspaceId_userId: { workspaceId: provider.workspaceId, userId },
              },
              select: { id: true, role: true, status: true },
            })
          : null;
        if (membership?.status === 'ACTIVE' && membership.role === 'MEMBER') {
          memberScope = { membershipId: membership.id };
        }
      }
      if (memberScope) {
        const conversation = await this.prisma.conversation.findUnique({
          where: { id: conversationId },
          select: { serviceRequest: { select: { assignedMembershipId: true } } },
        });
        if (conversation?.serviceRequest?.assignedMembershipId !== memberScope.membershipId) {
          throw new ForbiddenException('This conversation is not assigned to you');
        }
      }
    }
    return participant;
  }

  async conversationPartnerUserIds(userId: string): Promise<string[]> {
    const [clientProfile, providerIds] = await Promise.all([
      this.prisma.clientProfile.findUnique({ where: { userId } }),
      this.providerContext.getProviderIdsForUser(userId),
    ]);
    if (!clientProfile && providerIds.length === 0) return [];
    const active = this.workspaceContext?.getForUser(userId);
    const memberScope =
      active?.role === 'MEMBER'
        ? {
            OR: [
              { serviceRequest: { assignedMembershipId: active.membershipId } },
              ...(clientProfile ? [{ participants: { some: { clientId: clientProfile.id } } }] : []),
            ],
          }
        : {};
    const conversations = await this.prisma.conversation.findMany({
      where: {
        AND: [
          {
            participants: {
              some: {
                OR: [
                  ...(clientProfile ? [{ clientId: clientProfile.id }] : []),
                  ...providerIds.map((providerId) => ({ providerId })),
                ],
              },
            },
          },
          memberScope,
        ],
      },
      select: {
        participants: {
          include: {
            client: { select: { userId: true } },
            provider: { select: { userId: true } },
          },
        },
      },
    });
    const userIds = conversations
      .flatMap((conversation: any) => conversation.participants)
      .map((participant: any) => participant.client?.userId ?? participant.provider?.userId);
    return [...new Set(userIds)].filter((id: string | undefined): id is string => !!id && id !== userId);
  }

  async otherParticipantUserIds(conversationId: string, excludeUserId: string): Promise<string[]> {
    const participants = await this.prisma.conversationParticipant.findMany({
      where: { conversationId },
      include: { client: { select: { userId: true } }, provider: { select: { userId: true } } },
    });
    return participants
      .map((p: (typeof participants)[number]) => p.client?.userId ?? p.provider?.userId)
      .filter((id: string | undefined): id is string => !!id && id !== excludeUserId);
  }
}
