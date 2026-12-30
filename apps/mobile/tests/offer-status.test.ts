import { offerStatus } from '@/src/utils/offer-status';

const quote = (status: string, over = {}) => ({ status, revisions: [], ...over });
const rev = (status: string, proposedBy: string) => ({ status, proposedBy });

describe('offerStatus', () => {
  it.each([
    ['first price, client', quote('PENDING'), null, 'CLIENT', 'WAITING', true],
    ['first price, provider', quote('PENDING'), null, 'PROVIDER', 'WAITING', false],
    ['client asked less, provider answers', quote('PENDING'), rev('PENDING', 'CLIENT'), 'PROVIDER', 'WAITING', true],
    ['client asked less, client waits', quote('PENDING'), rev('PENDING', 'CLIENT'), 'CLIENT', 'WAITING', false],
    ['provider said yes, client books', quote('PENDING'), rev('ACCEPTED', 'CLIENT'), 'CLIENT', 'WAITING', true],
    ['old price after a change', quote('PENDING', { revisions: [rev('PENDING', 'PROVIDER')] }), null, 'CLIENT', 'REPLACED', false],
    ['declined change', quote('PENDING'), rev('REJECTED', 'CLIENT'), 'PROVIDER', 'DECLINED', false],
    ['time is over', quote('PENDING', { expiresAt: '2020-01-01T00:00:00Z' }), null, 'CLIENT', 'EXPIRED', false],
    ['another provider was chosen', quote('REJECTED'), null, 'PROVIDER', 'DECLINED', false],
    ['booked', quote('ACCEPTED'), null, 'CLIENT', 'ACCEPTED', false],
    ['booked at another price', quote('ACCEPTED'), rev('SUPERSEDED', 'CLIENT'), 'CLIENT', 'REPLACED', false],
  ])('%s', (_name, q, r, role, status, canAnswer) => {
    expect(offerStatus(q, r, role as 'CLIENT')).toEqual({ status, canAnswer });
  });
});
