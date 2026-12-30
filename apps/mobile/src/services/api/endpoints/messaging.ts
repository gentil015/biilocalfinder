import { apiRequest, toQueryString } from '../client';
import type { ChatMessage, ConversationItem } from '@/src/types/api';

export interface ConversationQuery {
  page?: number;
  limit?: number;
}

export interface MessageQuery {
  limit?: number;
  before?: string;
}

type RawConversation = {
  id: string;
  providerId?: string | null;
  clientId?: string | null;
  serviceRequestId?: string | null;
  createdAt: string;
  updatedAt: string;
  unreadCount?: number;
  contactPhone?: string | null;
  hire?: ConversationItem['hire'];
  serviceRequest?: { id: string; title: string } | null;
  provider?: { id: string; businessName?: string; avatarUrl?: string | null; user?: { avatarUrl?: string | null } | null } | null;
  client?: { id: string; firstName?: string; lastName?: string; avatarUrl?: string | null; user?: { firstName?: string; lastName?: string; avatarUrl?: string | null } | null } | null;
  participants?: Array<{
    id?: string;
    clientId?: string | null;
    providerId?: string | null;
    lastReadAt?: string | null;
    client?: { user?: { id?: string; firstName?: string; lastName?: string; avatarUrl?: string | null } | null } | null;
    provider?: {
      id?: string;
      businessName?: string;
      user?: { id?: string; firstName?: string; lastName?: string; avatarUrl?: string | null } | null;
    } | null;
  }>;
  lastMessage?: ChatMessage | null;
  messages?: ChatMessage[];
};

function normalizeConversation(raw: RawConversation): ConversationItem {
  const participants = (raw.participants ?? [])
    .map((participant) => {
      const user = participant.client?.user ?? participant.provider?.user;
      return {
        id: user?.id ?? participant.id ?? '',
        firstName: user?.firstName,
        lastName: user?.lastName,
        avatarUrl: user?.avatarUrl ?? undefined,
        role: participant.client ? 'CLIENT' : participant.provider ? 'PROVIDER' : undefined,
        lastReadAt: participant.lastReadAt ?? undefined,
      };
    })
    .filter((participant) => participant.id);

  const providerRecord = raw.provider ?? raw.participants?.find((participant) => participant.provider)?.provider ?? null;
  const provider = providerRecord?.id
    ? {
        id: providerRecord.id,
        businessName: providerRecord.businessName,
        avatarUrl:
          ('avatarUrl' in providerRecord ? providerRecord.avatarUrl : undefined) ??
          providerRecord.user?.avatarUrl ??
          null,
      }
    : null;

  return {
    id: raw.id,
    providerId: raw.providerId ?? provider?.id ?? null,
    clientId: raw.clientId ?? raw.client?.id ?? null,
    serviceRequestId: raw.serviceRequestId ?? raw.serviceRequest?.id ?? null,
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
    participants,
    lastMessage: raw.lastMessage ?? raw.messages?.[0] ?? null,
    serviceRequest: raw.serviceRequest ?? null,
    provider,
    unreadCount: raw.unreadCount ?? 0,
    ...(raw.contactPhone ? { contactPhone: raw.contactPhone } : {}),
    ...(raw.hire ? { hire: raw.hire } : {}),
  };
}

export const messagingApi = {
  conversations: async (query: ConversationQuery = {}) => {
    const suffix = toQueryString({ ...query });
    const rows = await apiRequest<RawConversation[]>(`/conversations${suffix}`);
    return rows.map(normalizeConversation);
  },
  conversation: async (id: string) =>
    normalizeConversation(await apiRequest<RawConversation>(`/conversations/${id}`)),
  messages: (id: string, query: MessageQuery = {}) =>
    apiRequest<ChatMessage[]>(`/conversations/${id}/messages${toQueryString({ ...query })}`),
  /** The chat about a request. Without `requestId`: the open job with this provider, or an error 409. */
  createConversation: async (providerId: string, requestId?: string) => {
    const raw = await apiRequest<RawConversation & { created: boolean; message?: ChatMessage }>('/conversations', {
      method: 'POST',
      body: JSON.stringify({ providerId, requestId }),
    });
    return { ...normalizeConversation(raw), created: raw.created, message: raw.message };
  },
  /** The client: did you hire this provider? Price and day only with a yes. */
  answerHire: (id: string, answer: { hired: boolean; price?: number; doneOn?: string }) =>
    apiRequest<{ ok: true }>(`/conversations/${id}/hire`, { method: 'POST', body: JSON.stringify(answer) }),
  /** The provider: did you do this job? */
  confirmHire: (id: string, yes: boolean) =>
    apiRequest<{ bookingId: string | null }>(`/conversations/${id}/hire/confirm`, { method: 'POST', body: JSON.stringify({ yes }) }),
  /** Everything that changed since the cursor; without one, the latest messages. */
  updates: (id: string, since?: string) =>
    apiRequest<{ cursor: string; reset: boolean; partnerLastReadAt: string | null; messages: ChatMessage[] }>(
      `/conversations/${id}/updates${toQueryString({ since })}`,
    ),
  editMessage: (id: string, messageId: string, body: string) =>
    apiRequest<ChatMessage>(`/conversations/${id}/messages/${messageId}`, {
      method: 'PATCH',
      body: JSON.stringify({ body }),
    }),
  deleteMessage: (id: string, messageId: string) =>
    apiRequest<ChatMessage>(`/conversations/${id}/messages/${messageId}`, { method: 'DELETE' }),
  react: (id: string, messageId: string, emoji: string | null) =>
    apiRequest<ChatMessage>(`/conversations/${id}/messages/${messageId}/reaction`, {
      method: 'PUT',
      body: JSON.stringify(emoji ? { emoji } : {}),
    }),
  sendMessage: (
    id: string,
    body?: string,
    attachments?: Array<{ storageKey: string; durationMs?: number }>,
    extras: {
      clientMessageId?: string;
      replyToId?: string;
      location?: { latitude: number; longitude: number; label?: string };
    } = {},
  ) => {
    const trimmed = body?.trim();
    return apiRequest<ChatMessage>(`/conversations/${id}/messages`, {
      method: 'POST',
      body: JSON.stringify({
        ...(trimmed ? { body: trimmed } : {}),
        ...(attachments?.length ? { attachments } : {}),
        ...extras,
      }),
    });
  },
  markRead: (id: string) => apiRequest<{ success: boolean }>(`/conversations/${id}/read`, { method: 'PATCH' }),
  // Connect For Me: translation returns an extra rendering alongside the
  // untouched original; drafting help never sends anything by itself.
  translateMessage: (conversationId: string, messageId: string, targetLanguage: string) =>
    apiRequest<{
      messageId: string;
      originalText: string;
      translatedText: string;
      sourceLanguage: string | null;
      targetLanguage: string;
      provider: string;
      cached: boolean;
    }>(`/conversations/${conversationId}/messages/${messageId}/translate`, {
      method: 'POST',
      body: JSON.stringify({ consentToProcess: true, targetLanguage }),
    }),
  assist: (
    conversationId: string,
    data: { mode: 'suggest-reply' | 'summary' | 'clarify'; language?: string; tone?: string },
  ) =>
    apiRequest<{
      mode: 'suggest-reply' | 'summary' | 'clarify';
      draft?: string;
      notes?: string;
      summary?: string;
      points?: string[];
      openQuestions?: string[];
      nextSteps?: string[];
      questions?: string[];
      provider: string;
      model: string;
    }>(`/conversations/${conversationId}/assist`, {
      method: 'POST',
      body: JSON.stringify({ consentToProcess: true, ...data }),
    }),
};
