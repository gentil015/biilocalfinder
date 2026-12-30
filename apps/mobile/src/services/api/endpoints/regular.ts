import { apiRequest } from '@/src/services/api/client';

export const REGULAR_EVERY = ['WEEK', 'TWO_WEEKS', 'MONTH'] as const;
export type RegularEvery = (typeof REGULAR_EVERY)[number];

export interface RegularRow {
  id: string;
  every: RegularEvery;
  status: 'ASKED' | 'ACTIVE';
  nextAt: string;
  side: 'CLIENT' | 'PROVIDER';
  with: string;
  bookingId: string;
}

export const regularApi = {
  mine: () => apiRequest<RegularRow[]>('/regular-bookings'),
  ask: (data: { bookingId: string; every: RegularEvery; startAt: string }) =>
    apiRequest<{ id: string }>('/regular-bookings', { method: 'POST', body: JSON.stringify(data) }),
  answer: (id: string, yes: boolean) => apiRequest<unknown>(`/regular-bookings/${id}/answer`, { method: 'POST', body: JSON.stringify({ yes }) }),
  stop: (id: string) => apiRequest<unknown>(`/regular-bookings/${id}/stop`, { method: 'POST' }),
};
