import { apiRequest } from '../client';

export type PromiseReason = 'NO_SHOW' | 'CANCELLED' | 'BAD_WORK';
export type PromiseStatus = 'NEW' | 'WORKING' | 'HELPED' | 'CLOSED';
export interface PromiseState {
  /** What the client can ask for today; empty when it is too early, too late or already asked. */
  reasons: PromiseReason[];
  claim: { reason: PromiseReason; status: PromiseStatus; createdAt: string } | null;
}

export const promiseApi = {
  find: (bookingId: string) => apiRequest<PromiseState>(`/bookings/${bookingId}/promise`),
  ask: (bookingId: string, data: { reason: PromiseReason; note?: string }) =>
    apiRequest<PromiseState>(`/bookings/${bookingId}/promise`, { method: 'POST', body: JSON.stringify(data) }),
};
