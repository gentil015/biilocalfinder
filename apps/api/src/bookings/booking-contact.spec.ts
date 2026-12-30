import { DocumentsService } from '../business/documents.service';
import { MessagingService } from '../messaging/messaging.service';
import { ProvidersService } from '../providers/providers.service';
import { contactThroughJob } from './booking-contact';

const people = {
  client: { user: { phone: '+250788000001', email: 'aline@example.com' } },
  provider: { phone: '+250788000002', user: { phone: '+250788000003', email: 'keza@example.com' } },
};
const db = (found: unknown = people) => ({ booking: { findFirst: jest.fn().mockResolvedValue(found) } }) as any;

describe('contact details follow an accepted price', () => {
  it('gives each side the other one, never for a cancelled job', async () => {
    const prisma = db();
    expect(await contactThroughJob(prisma, { id: 'b1' }, 'CLIENT')).toEqual({ phone: '+250788000002', email: 'keza@example.com' });
    expect(await contactThroughJob(prisma, { id: 'b1' }, 'PROVIDER')).toEqual({ phone: '+250788000001', email: 'aline@example.com' });
    const [job, state] = prisma.booking.findFirst.mock.calls[0][0].where.AND;
    expect(job).toEqual({ id: 'b1' });
    expect(state.status.in).toEqual(['ACCEPTED', 'CONFIRMED', 'IN_PROGRESS', 'COMPLETED']);
    expect(await contactThroughJob(db(null), { id: 'b1' }, 'CLIENT')).toBeNull();
  });

  it('in a chat, asks only about the job of that chat', async () => {
    const chat = { id: 'c1', serviceRequestId: 'new-job', providerId: 'p1', participants: [], hireCheck: null, serviceRequest: { status: 'OPEN' } };
    const prisma = { ...db(null), conversation: { findUnique: jest.fn().mockResolvedValue(chat) } };
    const messaging = Object.create(MessagingService.prototype);
    Object.assign(messaging, { prisma, assertParticipant: async () => ({ clientId: 'cp1' }), unreadCount: async () => 0 });
    expect((await messaging.getConversation('c1', 'u1')).contactPhone).toBeNull();
    expect(prisma.booking.findFirst.mock.calls[0][0].where.AND[0]).toEqual({ serviceRequestId: 'new-job', providerId: 'p1' });
    // A chat from before every chat had a request belongs to no job.
    chat.serviceRequestId = null as any;
    prisma.booking.findFirst.mockResolvedValue(people);
    expect((await messaging.getConversation('c1', 'u1')).contactPhone).toBeNull();
  });

  it('on the profile, only while a job is still to be done', async () => {
    const prisma = { ...db(null), provider: { findUnique: jest.fn().mockResolvedValue(people.provider) } };
    const providers = Object.create(ProvidersService.prototype);
    Object.assign(providers, { prisma, providerContext: { userHasAccessToProvider: jest.fn().mockResolvedValue(false) } });
    await expect(providers.getContactForViewer('p1', 'u1')).rejects.toThrow('unlock after');
    expect(prisma.booking.findFirst.mock.calls[0][0].where.AND[0]).toEqual({
      providerId: 'p1',
      client: { userId: 'u1' },
      status: { in: ['ACCEPTED', 'CONFIRMED', 'IN_PROGRESS'] },
    });
  });

  it.each([
    [undefined, false],
    ['CANCELLED', false],
    ['ACCEPTED', true],
  ])('prints the number on the offer only after a yes (booking %s)', async (status, shown) => {
    const quote = { providerId: 'p1', price: 1, currency: 'RWF', includedItems: [], excludedItems: [], booking: status && { status }, request: { title: 'Paint', service: { name: 'Painting' }, client: { user: { firstName: 'A', lastName: 'B' } } } };
    const documents = Object.create(DocumentsService.prototype);
    const start = jest.fn().mockRejectedValue(new Error('stop'));
    Object.assign(documents, {
      prisma: { quote: { findUnique: async () => ({ requestId: 'r1' }), findUniqueOrThrow: async () => quote } },
      quotes: { findForRequest: async () => [{ id: 'q1' }] },
      start,
    });
    await expect(documents.quotePdf('q1', 'u1')).rejects.toThrow('stop');
    expect(start.mock.calls[0][5]).toBe(shown);
  });
});
