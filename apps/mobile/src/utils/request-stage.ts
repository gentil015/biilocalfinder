import type { ServiceRequestItem } from '@/src/types/api';

/** Where an incoming request stands, from the provider's point of view. */
export type RequestStage = 'new' | 'offered' | 'agreed' | 'past';

export const REQUEST_STAGES: RequestStage[] = ['new', 'offered', 'agreed', 'past'];

export function requestStage(request: Pick<ServiceRequestItem, 'status' | 'quotes' | 'booking'>): RequestStage {
  const booking = request.booking?.status;
  const quotes = request.quotes ?? [];
  if (booking === 'COMPLETED' || booking === 'CANCELLED' || request.status === 'CANCELLED' || request.status === 'EXPIRED') {
    return 'past';
  }
  if (request.booking || request.status === 'ACCEPTED' || request.status === 'BOOKED' || quotes.some((quote) => quote.status === 'ACCEPTED')) {
    return 'agreed';
  }
  return quotes.length > 0 ? 'offered' : 'new';
}
