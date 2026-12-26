import { apiRequest, apiStreamRequest, toQueryString } from '../client';
import { ApiError } from '../errors';

export const DISPUTE_CATEGORIES = [
  'SERVICE_NOT_AS_DESCRIBED',
  'NO_SHOW',
  'DAMAGE_OR_LOSS',
  'UNPROFESSIONAL_CONDUCT',
  'PAYMENT_DISAGREEMENT',
  'OTHER',
] as const;

export type DisputeCategory = (typeof DISPUTE_CATEGORIES)[number];

export const REPORT_CATEGORIES = [
  'FAKE_PROVIDER_IDENTITY',
  'SUSPICIOUS_PROVIDER_BEHAVIOR',
  'MISLEADING_SERVICE_INFO',
  'SUSPECTED_SCAM',
  'SUSPICIOUS_BOOKING_ACTIVITY',
  'IMPERSONATION',
  'OTHER',
] as const;

export type ReportCategory = (typeof REPORT_CATEGORIES)[number];

export interface SavedSearch {
  id: string;
  name: string;
  serviceId?: string | null;
  categoryId?: string | null;
  city?: string | null;
  verifiedOnly?: boolean;
  maxPrice?: number | null;
  service?: { name: string } | null;
  category?: { name: string } | null;
  createdAt?: string;
}

export interface CreateSavedSearchDto {
  name: string;
  serviceId?: string;
  categoryId?: string;
  city?: string;
  verifiedOnly?: boolean;
  maxPrice?: number;
}

export interface CompareProvider {
  id: string;
  businessName: string;
  avatarUrl?: string | null;
  city?: string | null;
  rating: number;
  reviewCount: number;
  verifiedReviewCount?: number | null;
  yearsOfExperience: number;
  completedJobCount: number;
  responseRateSummary?: { percentage: number; answeredRequests: number; totalRequests: number } | null;
  verificationStatus: string;
  businessVerified?: boolean;
  adminVerified?: boolean;
  startingPrice?: number | null;
  currency?: string;
  availabilityStatus?: 'AVAILABLE' | 'BUSY' | 'UNAVAILABLE';
  availability?: { availableToday?: boolean; nextAvailableLabel?: string | null; paused?: boolean } | null;
}

export interface ParsedSearch {
  reply: string;
  language: string;
  filters: {
    q?: string;
    serviceId?: string;
    categoryId?: string;
    lat?: number;
    lng?: number;
    radiusKm?: number;
    minRating?: number;
    minPrice?: number;
    maxPrice?: number;
    minExperience?: number;
    availableNow?: boolean;
    verifiedOnly?: boolean;
    sort?: string;
  };
  attributes?: Record<string, string>;
  chips?: Array<{ key: string; value: string; name?: string }>;
  suggestedCount?: number;
  skippedCount?: number;
}

export interface InteractionDto {
  type: string;
  entityType?: string;
  entityId?: string;
  metadata?: Record<string, unknown>;
}

export interface PersonalizationPreferences {
  userId?: string;
  personalizationEnabled: boolean;
  locationBasedEnabled: boolean;
  recentlyViewedEnabled: boolean;
  preferredCategories?: string[];
  preferredServices?: string[];
  preferredPriceMin?: number | null;
  preferredPriceMax?: number | null;
  preferredSearchRadiusKm?: number | null;
}

export type UpdatePersonalizationPreferencesDto = Partial<PersonalizationPreferences>;

export interface PersonalizationInterest {
  categoryId?: string | null;
  categoryName?: string | null;
  serviceId?: string | null;
  serviceName?: string | null;
  effectiveScore: number;
}

export interface RequestAssistSuggestion {
  title?: string;
  description?: string;
  attributeValues: Record<string, unknown>;
  suggestedCount?: number;
  skippedCount?: number;
}

export type AssistLanguage = 'en' | 'rw' | 'fr' | 'sw' | 'es';

export interface BookingAssistFields {
  serviceId?: string;
  title?: string;
  description?: string;
  preferredDate?: string;
  preferredTime?: string;
  budgetMin?: number;
  budgetMax?: number;
  additionalNotes?: string;
  [key: string]: unknown;
}

export interface BookingAssistSuggestion {
  reply: string;
  language: string;
  fields: BookingAssistFields;
  missingFields: string[];
  questions: string[];
  suggestedCount?: number;
  skippedCount?: number;
}

export interface AssistTurn {
  role: 'user' | 'assistant';
  text: string;
}

export interface CustomerAssistAction {
  kind: string;
  label: string;
  href?: string;
  summary?: string;
  payload?: Record<string, unknown>;
  requiresConfirmation?: boolean;
}

export interface CustomerAssistResult {
  reply: string;
  language: string;
  role: string;
  questions: string[];
  suggestions: {
    services: Array<{ id: string; name: string; category: string; providerCount: number; key?: string }>;
    providers: Array<{ id: string; businessName: string; city: string | null; rating: number; reviewCount: number; verified: boolean; avatarUrl: string | null }>;
  };
  actions: CustomerAssistAction[];
  /** Offers to show as cards. Missing from an older API. */
  offerIds?: string[];
}

export interface DisputeMessage {
  id: string;
  body: string;
  createdAt: string;
  author?: { id?: string; firstName?: string; lastName?: string };
}

export interface DisputeEvidence {
  id: string;
  url?: string | null;
  description?: string | null;
  sizeBytes?: number;
  mimeType?: string;
  createdAt?: string;
}

export interface Dispute {
  id: string;
  bookingId: string;
  category: DisputeCategory | string;
  reason: string;
  details?: string | null;
  status: 'OPEN' | 'RESPONDED' | 'UNDER_REVIEW' | 'RESOLVED' | 'REJECTED' | string;
  createdAt: string;
  updatedAt?: string;
  resolution?: string | null;
  resolutionType?: string | null;
  messages: DisputeMessage[];
  evidence: DisputeEvidence[];
  booking?: { id: string; request?: { title?: string } | null } | null;
}

export interface CreateDisputeDto {
  bookingId: string;
  category: DisputeCategory;
  reason: string;
  details?: string;
}

export interface ReportItem {
  id: string;
  targetType: string;
  targetId?: string;
  category: string;
  reason: string;
  details?: string | null;
  status: string;
  resolution?: string | null;
  createdAt: string;
  resolvedAt?: string | null;
}

export interface TrustReport {
  id: string;
  category: ReportCategory | string;
  description: string;
  status: string;
  resolution: string | null;
  createdAt: string;
  resolvedAt: string | null;
  reportedUser?: { id: string; firstName: string; lastName: string } | null;
}

export interface CreateReportDto {
  targetType: string;
  targetId: string;
  category: string;
  reason: string;
  details?: string;
}

export interface CreateTrustReportDto {
  category: ReportCategory;
  description: string;
}

function post<T>(path: string, body: unknown): Promise<T> {
  return apiRequest<T>(path, { method: 'POST', body: JSON.stringify(body) });
}

type CustomerAssistChatDto = {
  message: string;
  history?: AssistTurn[];
  language?: string;
  conversationId?: string;
  consentToProcess: boolean;
};

export interface CustomerAssistStreamHandlers {
  onDelta?: (text: string) => void;
  signal?: AbortSignal;
}

/**
 * Minimal streaming UTF-8 decoder. Hermes/React Native does not guarantee a
 * global `TextDecoder`, and an accent or Kinyarwanda character can be split
 * across two network chunks — so incomplete byte sequences are carried over
 * to the next chunk instead of being dropped or corrupted.
 */
class Utf8Stream {
  private pending: number[] = [];

  push(bytes: Uint8Array): string {
    const data = this.pending.length ? [...this.pending, ...Array.from(bytes)] : Array.from(bytes);
    this.pending = [];
    let out = '';
    let i = 0;
    while (i < data.length) {
      const b = data[i];
      if (b < 0x80) {
        out += String.fromCharCode(b);
        i += 1;
        continue;
      }
      let need: number;
      let codepoint: number;
      if (b >= 0xc2 && b <= 0xdf) {
        need = 1;
        codepoint = b & 0x1f;
      } else if (b >= 0xe0 && b <= 0xef) {
        need = 2;
        codepoint = b & 0x0f;
      } else if (b >= 0xf0 && b <= 0xf4) {
        need = 3;
        codepoint = b & 0x07;
      } else {
        // Invalid lead byte (e.g. stray continuation) — skip it.
        i += 1;
        continue;
      }
      if (i + need >= data.length) {
        this.pending = data.slice(i);
        return out;
      }
      let valid = true;
      for (let k = 1; k <= need; k += 1) {
        const cont = data[i + k];
        if ((cont & 0xc0) !== 0x80) {
          valid = false;
          break;
        }
        codepoint = (codepoint << 6) | (cont & 0x3f);
      }
      if (!valid) {
        i += 1;
        continue;
      }
      out += String.fromCodePoint(codepoint);
      i += need + 1;
    }
    return out;
  }
}

const customerAssistChat = (dto: CustomerAssistChatDto) =>
  post<CustomerAssistResult>('/customer-assist/chat', {
    ...dto,
    consentToProcess: dto.consentToProcess === true,
  });

// Streams the visible reply over server-sent events and resolves with the
// same result shape as the one-shot call. Falls back to `customerAssistChat`
// when the deployment does not expose the SSE route yet.
async function customerAssistChatStream(
  dto: CustomerAssistChatDto,
  handlers: CustomerAssistStreamHandlers = {},
): Promise<CustomerAssistResult> {
  const response = await apiStreamRequest('/customer-assist/chat/stream', {
    method: 'POST',
    headers: { Accept: 'text/event-stream' },
    body: JSON.stringify({ ...dto, consentToProcess: dto.consentToProcess === true }),
    signal: handlers.signal,
  });

  if (response.status === 404 || response.status === 405) return customerAssistChat(dto);
  if (!response.ok) throw await ApiError.fromResponse(response);

  const contentType = response.headers.get('content-type') ?? '';
  if (!contentType.includes('text/event-stream') || !response.body) {
    const text = await response.text();
    try {
      return JSON.parse(text) as CustomerAssistResult;
    } catch {
      return customerAssistChat(dto);
    }
  }

  const reader = response.body.getReader();
  const decoder = new Utf8Stream();
  const outcome: {
    final: CustomerAssistResult | null;
    error: string | null;
    sawDelta: boolean;
  } = { final: null, error: null, sawDelta: false };
  let buffer = '';

  const handleBlock = (block: string) => {
    let event = 'message';
    const data: string[] = [];
    for (const line of block.split(/\r?\n/)) {
      if (line.startsWith('event:')) event = line.slice(6).trim();
      else if (line.startsWith('data:')) data.push(line.slice(5).trim());
    }
    if (data.length === 0) return;
    let payload: any;
    try {
      payload = JSON.parse(data.join('\n'));
    } catch {
      return;
    }
    if (event === 'delta' && typeof payload?.text === 'string' && payload.text) {
      outcome.sawDelta = true;
      handlers.onDelta?.(payload.text);
    } else if (event === 'done' && payload) {
      outcome.final = payload as CustomerAssistResult;
    } else if (event === 'error') {
      outcome.error =
        typeof payload?.message === 'string'
          ? payload.message
          : 'The assistant is temporarily unavailable.';
    }
  };

  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.push(value);
      let index: number;
      while ((index = buffer.indexOf('\n\n')) !== -1) {
        const block = buffer.slice(0, index);
        buffer = buffer.slice(index + 2);
        if (block.trim()) handleBlock(block);
      }
    }
    if (buffer.trim()) handleBlock(buffer);
  } finally {
    reader.releaseLock?.();
  }

  if (outcome.final) return outcome.final;
  if (outcome.error) throw new ApiError(502, outcome.error);
  if (outcome.sawDelta) throw new ApiError(502, 'The response was interrupted. Please try again.');
  return customerAssistChat(dto);
}

export const parityCustomerApi = {
  savedSearches: () => apiRequest<SavedSearch[]>('/saved-searches'),
  createSavedSearch: (dto: CreateSavedSearchDto) => post<SavedSearch>('/saved-searches', dto),
  deleteSavedSearch: (id: string) => apiRequest<{ success: boolean }>(`/saved-searches/${id}`, { method: 'DELETE' }),
  compareProviders: (ids: string[]) => apiRequest<CompareProvider[]>(`/providers/compare${toQueryString({ ids: ids.join(',') })}`),
  parseSearch: (dto: {
    message: string;
    language?: 'en' | 'rw' | 'fr';
    lat?: number;
    lng?: number;
    radiusKm?: number;
    consentToProcess: boolean;
  }) => post<ParsedSearch>('/search-assist/parse', { ...dto, consentToProcess: dto.consentToProcess === true }),
  recordInteraction: (dto: InteractionDto) => post<unknown>('/personalization/interactions', dto),
  preferences: () => apiRequest<PersonalizationPreferences>('/personalization/preferences'),
  updatePreferences: (dto: UpdatePersonalizationPreferencesDto) =>
    apiRequest<PersonalizationPreferences>('/personalization/preferences', { method: 'PATCH', body: JSON.stringify(dto) }),
  interests: () => apiRequest<PersonalizationInterest[]>('/personalization/interests'),
  suggestRequest: (dto: { serviceId: string; description?: string; imageKey?: string; consentToProcess: boolean }) =>
    post<RequestAssistSuggestion>('/request-assist/suggest', { ...dto, consentToProcess: dto.consentToProcess === true }),
  suggestBooking: (dto: {
    message: string;
    history?: AssistTurn[];
    serviceId?: string;
    filledFields?: string[];
    language?: AssistLanguage;
    consentToProcess: boolean;
  }) => post<BookingAssistSuggestion>('/booking-assist/suggest', { ...dto, consentToProcess: dto.consentToProcess === true }),
  customerAssistChat,
  customerAssistChatStream,
  aiConversations: {
    list: () => apiRequest<{ conversations: Array<{ id: string; title: string; language: string; createdAt: string; updatedAt: string }> }>('/ai/conversations'),
    get: (conversationId: string) => apiRequest<{ conversation: any; messages: Array<{ id: string; role: 'user' | 'assistant' | 'tool'; content: string; createdAt: string }> }>(`/ai/conversations/${conversationId}`),
    create: (title = 'New conversation') => apiRequest<{ conversation: any }>('/ai/conversations', {
      method: 'POST',
      body: JSON.stringify({ title }),
    }),
    deleteAll: () => apiRequest<{ deleted: number; all: boolean }>('/ai/conversations', { method: 'DELETE' }),
  },
  myDisputes: () => apiRequest<Dispute[]>('/disputes/mine'),
  getDispute: (id: string) => apiRequest<Dispute>(`/disputes/${id}`),
  createDispute: (dto: CreateDisputeDto) => post<Dispute>('/disputes', dto),
  addDisputeMessage: (id: string, body: string) => post<DisputeMessage>(`/disputes/${id}/messages`, { body }),
  addDisputeEvidence: (id: string, file: { uri: string; name: string; type: string }, description?: string) => {
    const form = new FormData();
    form.append('file', { uri: file.uri, name: file.name, type: file.type } as unknown as Blob);
    if (description) form.append('description', description);
    return apiRequest<Dispute>(`/disputes/${id}/evidence`, { method: 'POST', body: form });
  },
  myReports: () => apiRequest<ReportItem[]>('/reports/mine'),
  createReport: (dto: CreateReportDto) => post<ReportItem>('/reports', dto),
  myTrustReports: () => apiRequest<TrustReport[]>('/trust/reports/mine'),
  reportProvider: (providerId: string, dto: CreateTrustReportDto) =>
    post<TrustReport>(`/trust/reports/providers/${encodeURIComponent(providerId)}`, dto),
};
