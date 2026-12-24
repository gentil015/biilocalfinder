/** Where an incoming request stands, from the provider's point of view. */
export type RequestStage = 'new' | 'offered' | 'agreed' | 'past';

export const REQUEST_STAGES: { id: RequestStage; label: string; empty: string }[] = [
  { id: 'new', label: 'New', empty: 'No new requests. We will tell you when one arrives.' },
  { id: 'offered', label: 'Offer sent', empty: 'No offers waiting for an answer.' },
  { id: 'agreed', label: 'Agreed', empty: 'No agreed jobs right now.' },
  { id: 'past', label: 'Past', empty: 'Finished and cancelled requests appear here.' },
];

export function requestStage(request: any): RequestStage {
  const booking = request?.booking?.status;
  const quotes: any[] = request?.quotes ?? [];
  if (['COMPLETED', 'CANCELLED'].includes(booking) || ['CANCELLED', 'EXPIRED'].includes(request?.status)) return 'past';
  if (request?.booking || ['ACCEPTED', 'BOOKED'].includes(request?.status) || quotes.some((q) => q.status === 'ACCEPTED')) {
    return 'agreed';
  }
  return quotes.length > 0 ? 'offered' : 'new';
}
