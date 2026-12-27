import { apiRequest } from '../client';

export const EVENT_KINDS = ['WEDDING', 'INTRODUCTION', 'BIRTHDAY', 'GRADUATION', 'MEETING', 'OTHER'] as const;
export type EventKind = (typeof EVENT_KINDS)[number];
export type Thing =
  | 'venue' | 'photography' | 'catering' | 'decoration' | 'mc' | 'dj' | 'planner' | 'car' | 'cake' | 'clothes' | 'invitations' | 'cleaning';

export interface PlanDetails {
  date?: string | null;
  guests?: number | null;
  place?: string | null;
}

interface PlanBase {
  id: string;
  kind: EventKind;
  date: string | null;
  guests: number | null;
  place: string | null;
  agreed: { currency: string; amount: number }[];
}
export interface PlanSummary extends PlanBase {
  total: number;
  ready: number;
}

export interface PlanItem {
  id: string;
  key: Thing | null;
  name: string | null;
  state: 'open' | 'asked' | 'prices' | 'booked' | 'done';
  requestId?: string;
  prices?: number;
  bookingId?: string;
  providerName?: string;
  price?: number;
  currency?: string;
  /** Who can do it here; null when nobody offers it. */
  category: { id: string; slug: string; name: string; providers: number; service: { id: string; name: string } | null } | null;
}

export interface Plan extends PlanBase {
  items: PlanItem[];
  more: Thing[];
}

const send = <T>(path: string, method: string, body?: unknown) =>
  apiRequest<T>(path, { method, ...(body ? { body: JSON.stringify(body) } : {}) });

export const plansApi = {
  list: () => apiRequest<PlanSummary[]>('/plans'),
  one: (id: string) => apiRequest<Plan>(`/plans/${id}`),
  create: (plan: PlanDetails & { kind: EventKind }) => send<Plan>('/plans', 'POST', plan),
  update: (id: string, details: PlanDetails) => send<Plan>(`/plans/${id}`, 'PATCH', details),
  remove: (id: string) => send(`/plans/${id}`, 'DELETE'),
  addItem: (id: string, item: { key: Thing } | { name: string }) => send<Plan>(`/plans/${id}/items`, 'POST', item),
  updateItem: (itemId: string, change: { done?: boolean; requestId?: string }) => send<Plan>(`/plans/items/${itemId}`, 'PATCH', change),
  removeItem: (itemId: string) => send<Plan>(`/plans/items/${itemId}`, 'DELETE'),
};
