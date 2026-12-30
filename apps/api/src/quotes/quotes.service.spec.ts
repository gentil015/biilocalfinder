import { ForbiddenException } from '@nestjs/common';
import { describeOffer } from './offer-state';
import { QuotesService } from './quotes.service';

describe('describeOffer', () => {
  const quote = { price: 200000, proposedDate: new Date('2027-01-16T00:00:00Z') };
  const revision = (proposedBy: string, status: string) => ({ id: 'rev-1', proposedBy, status, price: 180000 });

  it('shows the provider price when nothing is being discussed', () => {
    expect(describeOffer(quote)).toEqual({
      state: 'NEW',
      price: 200000,
      proposedDate: '2027-01-16T00:00:00.000Z',
      askedPrice: null,
      revisionId: null,
    });
  });

  it.each([
    ['PROVIDER', 'PENDING', 'CHANGED', 180000, null, 'rev-1'],
    ['CLIENT', 'PENDING', 'ASKED', 200000, 180000, null],
    ['CLIENT', 'ACCEPTED', 'AGREED', 200000, null, null],
    ['CLIENT', 'REJECTED', 'KEPT', 200000, null, null],
    ['PROVIDER', 'REJECTED', 'NEW', 200000, null, null],
  ])('%s %s is %s', (by, status, state, price, askedPrice, revisionId) => {
    expect(describeOffer(quote, revision(by, status))).toMatchObject({ state, price, askedPrice, revisionId });
  });
});

describe('QuotesService', () => {
  function setup(role: 'CLIENT' | 'PROVIDER', revision: Record<string, unknown> | null) {
    const prisma = {
      quote: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'q1', requestId: 'r1', providerId: 'p1', status: 'PENDING', price: 200000, currency: 'RWF', expiresAt: null,
        }),
        findMany: jest.fn().mockResolvedValue([]),
      },
      provider: { findUniqueOrThrow: jest.fn().mockResolvedValue({ userId: 'provider-user' }) },
      accountRestriction: { findFirst: jest.fn().mockResolvedValue(null) },
      serviceRequest: { findUnique: jest.fn().mockResolvedValue({ id: 'r1', clientId: 'c1', status: 'QUOTED' }) },
      clientProfile: {
        findUnique: jest.fn().mockResolvedValue({ id: 'c1' }),
        findUniqueOrThrow: jest.fn().mockResolvedValue({ id: 'c1', userId: 'client-user' }),
      },
      quoteRevision: { findFirst: jest.fn().mockResolvedValue(revision) },
      $transaction: jest.fn().mockRejectedValue(new Error('reached the booking step')),
    };
    const providerContext = { userHasAccessToProvider: jest.fn().mockResolvedValue(role === 'PROVIDER') };
    const service = new QuotesService(prisma as any, {} as any, {} as any, {} as any, {} as any, providerContext as any);
    return { service, prisma };
  }

  it.each([
    ['a client accepting the lower price they asked for', 'CLIENT', { id: 'rev', status: 'PENDING', proposedBy: 'CLIENT' }],
    ['a provider accepting their own change', 'PROVIDER', { id: 'rev', status: 'PENDING', proposedBy: 'PROVIDER' }],
    ['a provider accepting their own offer', 'PROVIDER', null],
  ])('does not book for %s', async (_name, role, revision) => {
    const { service, prisma } = setup(role as 'CLIENT' | 'PROVIDER', revision);
    await expect(service.accept('q1', 'u1', revision ? { revisionId: 'rev' } : {})).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it.each([
    ['a client accepting the offer', 'CLIENT', null],
    ['a client accepting a price the provider changed', 'CLIENT', { id: 'rev', status: 'PENDING', proposedBy: 'PROVIDER' }],
    ['a client after the provider agreed to their price', 'CLIENT', { id: 'rev', status: 'ACCEPTED', proposedBy: 'CLIENT' }],
    ['a provider accepting the price the client asked for', 'PROVIDER', { id: 'rev', status: 'PENDING', proposedBy: 'CLIENT' }],
  ])('books for %s', async (_name, role, revision) => {
    const { service } = setup(role as 'CLIENT' | 'PROVIDER', revision);
    await expect(service.accept('q1', 'u1', revision ? { revisionId: 'rev' } : {})).rejects.toThrow('reached the booking step');
  });

  function setupBooking(updateStatus: jest.Mock) {
    const { service, prisma } = setup('CLIENT', null);
    const tx = {
      quote: { update: jest.fn(), updateMany: jest.fn() },
      quoteRevision: { updateMany: jest.fn() },
      serviceRequest: { update: jest.fn() },
      priceAgreement: { create: jest.fn().mockResolvedValue({ id: 'a1' }) },
      booking: { create: jest.fn().mockResolvedValue({ id: 'b1', status: 'ACCEPTED' }) },
      bookingStatusHistory: { create: jest.fn() },
      message: { updateMany: jest.fn() },
    };
    prisma.serviceRequest.findUnique.mockResolvedValue({ id: 'r1', clientId: 'c1', status: 'QUOTED', title: 'Paint', service: { name: 'Painting' } });
    Object.assign(prisma.serviceRequest, { findUniqueOrThrow: jest.fn().mockResolvedValue({ clientId: 'c1', client: { userId: 'client-user' } }) });
    prisma.$transaction.mockImplementation((work: any) => work(tx));
    const notify = jest.fn();
    Object.assign(service as any, {
      bookings: { updateStatus },
      logger: { error: jest.fn() },
      notifications: { notify },
      interactions: { record: jest.fn() },
      messaging: { createConversationEvent: jest.fn().mockResolvedValue(null), publishConversationEvent: jest.fn() },
    });
    return { service, notify };
  }

  it('confirms the booking at once, because both sides said yes to the price', async () => {
    const updateStatus = jest.fn();
    const { service, notify } = setupBooking(updateStatus);
    await expect(service.accept('q1', 'client-user')).resolves.toMatchObject({ id: 'b1', status: 'CONFIRMED' });
    expect(updateStatus).toHaveBeenCalledWith('b1', 'client-user', { status: 'CONFIRMED' }, { quiet: true });
    // One message for each side, not a second one for the confirmation.
    expect(notify).toHaveBeenCalledTimes(2);
  });

  it('keeps the agreed price when confirming fails', async () => {
    const { service } = setupBooking(jest.fn().mockRejectedValue(new Error('down')));
    await expect(service.accept('q1', 'client-user')).resolves.toMatchObject({ id: 'b1', status: 'ACCEPTED' });
  });

  it('leaves a job that is booked later to the hire check', async () => {
    const updateStatus = jest.fn();
    const { service } = setupBooking(updateStatus);
    await service.accept('q1', 'client-user', {}, { confirmedLater: true });
    expect(updateStatus).not.toHaveBeenCalled();
  });

  it('lists only this client\'s offers that can still be accepted', async () => {
    const { service, prisma } = setup('CLIENT', null);
    await service.openForClient('client-user');
    expect(prisma.quote.findMany.mock.calls[0][0].where).toMatchObject({
      status: 'PENDING',
      request: { client: { userId: 'client-user' }, status: { in: ['OPEN', 'QUOTED', 'NEGOTIATING'] } },
    });
  });

  it('writes the day and place on the price and puts it in the chat', async () => {
    const created = { id: 'q1', currency: 'RWF' };
    const prisma = {
      accountRestriction: { findFirst: jest.fn().mockResolvedValue(null) },
      serviceRequest: { findUnique: jest.fn().mockResolvedValue({ id: 'r1', clientId: 'c1', providerId: 'p1', status: 'OPEN' }), update: jest.fn() },
      serviceRequestProviderMatch: { findUnique: jest.fn().mockResolvedValue(null) },
      clientProfile: { findUniqueOrThrow: jest.fn().mockResolvedValue({ userId: 'client-user' }) },
      quote: { create: jest.fn().mockResolvedValue(created) },
    };
    const messaging = { createConversationEvent: jest.fn() };
    const providerContext = { resolveForUser: jest.fn().mockResolvedValue({ id: 'p1', businessName: 'Keza', onboardingStep: 'COMPLETED' }) };
    const service = new QuotesService(prisma as any, { notify: jest.fn() } as any, messaging as any, {} as any, {} as any, providerContext as any);
    await service.create('u1', { requestId: 'r1', price: 45000, proposedDate: '2027-02-10', place: ' Kimironko ' });
    expect(prisma.quote.create.mock.calls[0][0].data).toMatchObject({ place: 'Kimironko', proposedDate: new Date('2027-02-10') });
    expect(messaging.createConversationEvent).toHaveBeenCalledWith(expect.objectContaining({ kind: 'PRICE_OFFER', quoteId: 'q1', providerId: 'p1' }));
  });

  it('marks the chat cards as changed when a price is declined', async () => {
    const { service, prisma } = setup('CLIENT', null);
    Object.assign(prisma.quote, { update: jest.fn().mockResolvedValue({ status: 'REJECTED' }) });
    const updateMany = jest.fn();
    Object.assign(prisma, { message: { updateMany } });
    (service as any).notifications = { notify: jest.fn() };
    await service.reject('q1', 'u1');
    expect(updateMany).toHaveBeenCalledWith({
      where: { conversation: { serviceRequestId: 'r1' }, kind: { not: 'TEXT' } },
      data: { updatedAt: expect.any(Date) },
    });
  });
});
