import { BadRequestException, ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { BookingStateMachine } from '../bookings/booking-state-machine';
import { McpActionsService } from './mcp-actions.service';

const ME = { userId: 'me', connectionId: 'c1', scopes: ['bookings:read', 'bookings:write'] };
const ARGS = { offering_id: 'o1', description: 'The kitchen pipe leaks', place: 'Remera, Kigali', date: '2027-01-05', time: '14:00' };

describe('Changes by an assistant', () => {
  let drafts: any[];
  let openRequest: any;
  let busy: Promise<unknown>;
  const market = { availabilityOn: jest.fn(), providerServices: jest.fn(), providerDetails: jest.fn() };
  const customer = { mine: jest.fn(), details: jest.fn(), priceRequests: jest.fn() };
  const requests = { create: jest.fn(), cancel: jest.fn() };
  const bookings = { updateStatus: jest.fn() };
  const audit = { log: jest.fn() };

  const fits = (row: any, where: any) =>
    Object.entries(where).every(([key, want]: [string, any]) =>
      want?.in ? want.in.includes(row[key]) : want?.gte ? row[key] >= want.gte : row[key] === want,
    );
  const db: any = {
    $queryRaw: jest.fn(),
    clientProfile: { findUnique: jest.fn() },
    serviceOffering: {
      findFirst: async ({ where }: any) => (where.id === 'o1' ? { id: 'o1', providerId: 'p1', serviceId: 's1' } : null),
      findUnique: async () => ({ providerId: 'p1', serviceId: 's1' }),
    },
    serviceRequest: { findFirst: async () => openRequest },
    assistantDraft: {
      create: async ({ data }: any) => {
        const row = { id: `d${drafts.length + 1}`, createdAt: new Date(), usedAt: null, resultId: null, ...data };
        drafts.push(row);
        return { ...row };
      },
      count: async ({ where }: any) => drafts.filter((row) => fits(row, where)).length,
      findFirst: async ({ where }: any) => drafts.find((row) => fits(row, where)) ?? null,
      update: async ({ where, data }: any) => Object.assign(drafts.find((row) => row.id === where.id), data),
    },
    // One after the other, as the lock on the customer's row does.
    $transaction: (run: any) => (busy = busy.catch(() => undefined).then(() => run(db))),
  };
  const service = new McpActionsService(db, market as any, customer as any, requests as any, bookings as any, new BookingStateMachine(), audit as any);

  beforeEach(() => {
    jest.resetAllMocks();
    drafts = [];
    openRequest = null;
    busy = Promise.resolve();
    db.clientProfile.findUnique.mockResolvedValue({ id: 'cp' });
    market.availabilityOn.mockResolvedValue({ status: 'open', next_open_day: null });
    market.providerServices.mockResolvedValue({ services: [{ offering_id: 'o1', name: 'Leak fixing', listed_price: 5000, currency: 'RWF' }] });
    market.providerDetails.mockResolvedValue({ name: 'Aline' });
    requests.create.mockImplementation(async () => ({ id: 'r1' }));
  });

  it('shows everything first and sends nothing', async () => {
    const prepared = await service.prepareRequest(ME, ARGS);
    expect(prepared).toMatchObject({ sent: false, draft_id: 'd1', details: { provider: 'Aline', service: 'Leak fixing', listed_price: 5000, date: '2027-01-05', time: '14:00', place: 'Remera, Kigali' } });
    expect(requests.create).not.toHaveBeenCalled();
  });

  it('sends exactly what was shown, through the service of the website', async () => {
    const { draft_id } = await service.prepareRequest(ME, ARGS);
    expect(await service.send(ME, draft_id)).toMatchObject({ sent: true, request_id: 'r1' });
    expect(requests.create).toHaveBeenCalledWith('me', expect.objectContaining({ serviceOfferingId: 'o1', description: ARGS.description, locationNote: ARGS.place, preferredDate: ARGS.date, preferredTime: '14:00' }));
    expect(audit.log).toHaveBeenCalledWith('me', 'assistant.sent_request', 'ServiceRequest', 'r1', { connectionId: 'c1' });
  });

  it('sends once, also when asked again or twice at the same moment', async () => {
    const { draft_id } = await service.prepareRequest(ME, ARGS);
    await Promise.allSettled([service.send(ME, draft_id), service.send(ME, draft_id)]);
    expect(await service.send(ME, draft_id)).toMatchObject({ request_id: 'r1', note: expect.stringContaining('already sent') });
    expect(requests.create).toHaveBeenCalledTimes(1);
  });

  it('sends one of two equal drafts', async () => {
    const one = await service.prepareRequest(ME, ARGS);
    const two = await service.prepareRequest(ME, ARGS);
    const results = await Promise.allSettled([service.send(ME, one.draft_id), service.send(ME, two.draft_id)]);
    expect(results.map((result) => result.status)).toEqual(['fulfilled', 'rejected']);
    expect(requests.create).toHaveBeenCalledTimes(1);
  });

  it('does not repeat a try that broke half way', async () => {
    const { draft_id } = await service.prepareRequest(ME, ARGS);
    requests.create.mockRejectedValueOnce(new Error('lost connection'));
    await expect(service.send(ME, draft_id)).rejects.toThrow('lost connection');
    await expect(service.send(ME, draft_id)).rejects.toThrow(ConflictException);
    expect(requests.create).toHaveBeenCalledTimes(1);
  });

  it('refuses an invented, old or strange draft, and one of another kind', async () => {
    await expect(service.send(ME, 'd9')).rejects.toThrow(NotFoundException);
    const { draft_id } = await service.prepareRequest(ME, ARGS);
    await expect(service.send({ ...ME, userId: 'other', connectionId: 'c2' }, draft_id)).rejects.toThrow(NotFoundException);
    await expect(service.cancel(ME, draft_id)).rejects.toThrow(NotFoundException);
    drafts[0].expiresAt = new Date(Date.now() - 1);
    await expect(service.send(ME, draft_id)).rejects.toThrow(BadRequestException);
    expect(requests.create).not.toHaveBeenCalled();
  });

  it('respects closed days, a service that is gone and an open request', async () => {
    market.availabilityOn.mockResolvedValueOnce({ status: 'closed', next_open_day: '2027-01-06' });
    await expect(service.prepareRequest(ME, ARGS)).rejects.toThrow('2027-01-06');
    await expect(service.prepareRequest(ME, { ...ARGS, offering_id: 'o2' })).rejects.toThrow(NotFoundException);
    const { draft_id } = await service.prepareRequest(ME, ARGS);
    openRequest = { id: 'r0' };
    await expect(service.prepareRequest(ME, ARGS)).rejects.toThrow('/requests/r0');
    await expect(service.send(ME, draft_id)).rejects.toThrow('/requests/r0');
    expect(drafts).toHaveLength(1);
  });

  it('says when a provider never shared working days', async () => {
    market.availabilityOn.mockResolvedValue({ status: 'not_shared', next_open_day: null });
    expect((await service.prepareRequest(ME, ARGS)).details.provider_works_that_day).toBeNull();
  });

  it('stops a flood', async () => {
    const { draft_id } = await service.prepareRequest(ME, ARGS);
    for (let i = 0; i < 10; i++) drafts.push({ id: `x${i}`, userId: 'me', kind: 'REQUEST', target: 'o9', usedAt: new Date(), createdAt: new Date(0) });
    await expect(service.send(ME, draft_id)).rejects.toThrow(ForbiddenException);
    for (let i = 0; i < 40; i++) drafts.push({ id: `y${i}`, userId: 'me', createdAt: new Date() });
    await expect(service.prepareRequest(ME, ARGS)).rejects.toThrow(ForbiddenException);
  });

  it('cancels a booking in two steps, through the service of the website', async () => {
    customer.mine.mockResolvedValue({ id: 'b1', status: 'CONFIRMED' });
    customer.details.mockResolvedValue({ booking_id: 'b1' });
    const { draft_id } = await service.prepareCancellation(ME, { booking_id: 'b1', reason: 'We moved' });
    expect(bookings.updateStatus).not.toHaveBeenCalled();
    expect(await service.cancel(ME, draft_id)).toEqual({ cancelled: true, booking_id: 'b1' });
    expect(bookings.updateStatus).toHaveBeenCalledWith('b1', 'me', { status: 'CANCELLED', note: 'We moved' });
    expect(await service.cancel(ME, draft_id)).toMatchObject({ cancelled: true, note: 'It was already cancelled.' });
    expect(bookings.updateStatus).toHaveBeenCalledTimes(1);
  });

  it.each(['IN_PROGRESS', 'COMPLETED', 'CANCELLED'])('does not cancel a booking that is %s', async (status) => {
    customer.mine.mockResolvedValue({ id: 'b1', status });
    await expect(service.prepareCancellation(ME, { booking_id: 'b1' })).rejects.toThrow(BadRequestException);
  });

  it("does not touch another person's booking or request", async () => {
    customer.mine.mockRejectedValue(new NotFoundException('Booking not found'));
    customer.priceRequests.mockResolvedValue({ requests: [{ request_id: 'r1' }] });
    await expect(service.prepareCancellation(ME, { booking_id: 'b2' })).rejects.toThrow('Booking not found');
    await expect(service.prepareCancellation(ME, { request_id: 'r2' })).rejects.toThrow(NotFoundException);
    for (const args of [{}, { booking_id: 'b1', request_id: 'r1' }]) await expect(service.prepareCancellation(ME, args)).rejects.toThrow(BadRequestException);
    const { draft_id } = await service.prepareCancellation(ME, { request_id: 'r1' });
    await service.cancel(ME, draft_id);
    expect(requests.cancel).toHaveBeenCalledWith('r1', 'me');
  });
});
