export type OfferStatus = 'WAITING' | 'ACCEPTED' | 'DECLINED' | 'REPLACED' | 'EXPIRED';

export const OFFER_LABELS: Record<OfferStatus, string> = {
  WAITING: 'Waiting for an answer',
  ACCEPTED: 'Accepted',
  DECLINED: 'Declined',
  REPLACED: 'Replaced by a newer price',
  EXPIRED: 'Expired',
};

/**
 * Where one price card in a chat stands, and whether this person may answer it.
 * `revision` is the changed price the card shows; without it, the card is the
 * provider's first price. The app uses the same rule.
 */
export function offerStatus(
  quote: { status: string; expiresAt?: string | null; revisions?: { status: string; proposedBy?: string }[] },
  revision: { status: string; proposedBy?: string } | null | undefined,
  role: 'CLIENT' | 'PROVIDER',
): { status: OfferStatus; canAnswer: boolean } {
  const closed = (status: OfferStatus) => ({ status, canAnswer: false });
  if (revision?.status === 'REJECTED') return closed('DECLINED');
  if (revision?.status === 'SUPERSEDED') return closed('REPLACED');
  if (quote.status === 'ACCEPTED') return closed(revision && revision.status !== 'ACCEPTED' ? 'REPLACED' : 'ACCEPTED');
  if (quote.status === 'EXPIRED' || (quote.status === 'PENDING' && quote.expiresAt && Date.parse(quote.expiresAt) < Date.now())) {
    return closed('EXPIRED');
  }
  if (quote.status !== 'PENDING') return closed('DECLINED');
  // A price both sides agreed on is still the client's to book.
  if (revision) return { status: 'WAITING', canAnswer: revision.status === 'PENDING' ? revision.proposedBy !== role : role === 'CLIENT' };
  const newer = quote.revisions?.some((r) => r.status === 'ACCEPTED' || (r.status === 'PENDING' && r.proposedBy === 'PROVIDER'));
  return newer ? closed('REPLACED') : { status: 'WAITING', canAnswer: role === 'CLIENT' };
}
