type Revision = { id: string; status: string; proposedBy: string; price: unknown; proposedDate?: Date | null };
type Quote = { price: unknown; proposedDate?: Date | null };

export type OfferState = 'NEW' | 'CHANGED' | 'ASKED' | 'AGREED' | 'KEPT';

/**
 * Where an open offer stands for the client, from its latest price proposal:
 * NEW      the provider's price, nothing to discuss yet
 * CHANGED  the provider suggested another price (`revisionId` accepts it)
 * ASKED    the client asked for another price and waits for an answer
 * AGREED   the provider said yes to the client's price
 * KEPT     the provider said no to the client's price
 */
export function describeOffer(quote: Quote, latest?: Revision | null) {
  const pending = latest?.status === 'PENDING';
  let state: OfferState = 'NEW';
  if (latest?.proposedBy === 'PROVIDER' && pending) state = 'CHANGED';
  else if (latest?.proposedBy === 'CLIENT') {
    if (pending) state = 'ASKED';
    else if (latest.status === 'ACCEPTED') state = 'AGREED';
    else if (latest.status === 'REJECTED') state = 'KEPT';
  }
  const changed = state === 'CHANGED' ? latest : null;
  return {
    state,
    /** What the client pays by accepting now. */
    price: Number(changed?.price ?? quote.price),
    proposedDate: (changed?.proposedDate ?? quote.proposedDate)?.toISOString() ?? null,
    askedPrice: state === 'ASKED' ? Number(latest!.price) : null,
    revisionId: changed?.id ?? null,
  };
}
