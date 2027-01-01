import { BadRequestException } from '@nestjs/common';
import { CustomerAssistService } from './customer-assist.service';
import {
  CustomerAssistInput,
  CustomerAssistOutput,
  CustomerAssistProvider,
} from './customer-assist.interface';

const SERVICES = [
  {
    id: 'svc-plumbing',
    name: 'Leak detection and pipe repair',
    slug: 'leak-detection-and-pipe-repair',
    category: { id: 'cat-plumbing', slug: 'plumbing', name: 'Plumbing' },
  },
];

const PLUMBING_KEY = 'plumbing/leak-detection-and-pipe-repair';
const tomorrow = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);

function fakeProvider(output: CustomerAssistOutput): { suggest: jest.Mock } {
  return { suggest: jest.fn().mockResolvedValue(output) };
}

function makePrisma() {
  return {
    clientProfile: { findUnique: jest.fn().mockResolvedValue(null) },
    workspaceMembership: { findMany: jest.fn().mockResolvedValue([]) },
    serviceOffering: { findMany: jest.fn().mockResolvedValue([]) },
    service: { findMany: jest.fn().mockResolvedValue([]) },
    serviceRequest: { findMany: jest.fn().mockResolvedValue([]) },
    booking: { findMany: jest.fn().mockResolvedValue([]) },
    quote: { findMany: jest.fn().mockResolvedValue([]) },
    availability: { findMany: jest.fn().mockResolvedValue([]) },
    availabilityException: { findMany: jest.fn().mockResolvedValue([]) },
  };
}

function makeService(provider: CustomerAssistProvider, prisma = makePrisma()) {
  const servicesService = { findAll: jest.fn().mockResolvedValue(SERVICES) };
  const aiConversations = { addMessage: jest.fn().mockResolvedValue(null) };
  return {
    service: new CustomerAssistService(servicesService as any, prisma as any, aiConversations as any, provider),
    prisma,
  };
}

function clientContext(prisma: ReturnType<typeof makePrisma>) {
  prisma.clientProfile.findUnique.mockResolvedValue({ id: 'client-1', userId: 'user-1' });
  prisma.serviceRequest.findMany.mockResolvedValue([
    {
      id: 'req-1',
      title: 'Leaking sink',
      status: 'OPEN',
      service: { name: 'Leak detection and pipe repair' },
      _count: { quotes: 2 },
      createdAt: new Date(),
    },
  ]);
  prisma.booking.findMany.mockResolvedValue([
    {
      id: 'book-1',
      status: 'CONFIRMED',
      scheduledAt: new Date(),
      provider: { businessName: 'Acme Plumbing' },
      serviceRequest: { service: { name: 'Leak detection and pipe repair' } },
    },
  ]);
  prisma.quote.findMany.mockResolvedValue([]);
}

function providerContext(prisma: ReturnType<typeof makePrisma>, overrides: { status?: string } = {}) {
  prisma.workspaceMembership.findMany.mockResolvedValue([
    {
      id: 'mem-1',
      workspaceId: 'ws-1',
      role: 'OWNER',
      workspace: {
        provider: {
          id: 'prov-1',
          businessName: 'Acme Plumbing',
          description: 'We fix pipes',
          logoUrl: null,
          verificationStatus: 'VERIFIED',
          availabilityStatus: 'UNAVAILABLE',
          rating: 4.8,
          reviewCount: 12,
          onboardingCompletedAt: new Date(),
          location: { city: 'Kigali' },
        },
      },
    },
  ]);
  prisma.serviceOffering.findMany.mockResolvedValue([
    {
      id: 'off-1',
      serviceId: 'svc-plumbing',
      title: 'Emergency leak repair',
      basePrice: 25000,
      isActive: true,
      service: { name: 'Leak detection and pipe repair' },
      createdAt: new Date(),
    },
  ]);
  prisma.serviceRequest.findMany.mockResolvedValue([
    {
      id: 'req-9',
      title: 'Burst pipe',
      status: overrides.status ?? 'OPEN',
      providerId: null,
      isPublic: false,
      serviceId: 'svc-plumbing',
      budgetMin: null,
      budgetMax: null,
      preferredDate: null,
      service: { name: 'Leak detection and pipe repair' },
      _count: { quotes: 0 },
    },
  ]);
}

describe('CustomerAssistService', () => {
  it('rejects an empty message before calling the model', async () => {
    const provider = fakeProvider({});
    const { service } = makeService(provider);

    await expect(service.chat({ consentToProcess: true, message: '  ' })).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(provider.suggest).not.toHaveBeenCalled();
  });

  it('treats an anonymous caller as a guest and never exposes account actions', async () => {
    const provider = fakeProvider({
      actions: [
        { kind: 'prefill-request', serviceKey: PLUMBING_KEY },
        { kind: 'send-quote', requestRef: 'pr1', price: 1000 },
        { kind: 'open-booking', bookingRef: 'cb1' },
      ],
    });
    const { service } = makeService(provider);

    const result = await service.chat({ consentToProcess: true, message: 'Find a plumber' });

    expect(result.role).toBe('GUEST');
    expect(result.actions).toEqual([]);
    expect(provider.suggest).toHaveBeenCalledWith(
      expect.objectContaining({ role: 'GUEST', context: undefined }),
    );
  });

  it('replaces ungrounded live claims in the model reply', async () => {
    const provider = fakeProvider({
      reply: 'Post a request and compare quotes. The provider is available now at 50000 RWF.',
    });
    const { service } = makeService(provider);

    const result = await service.chat({ consentToProcess: true, message: 'Find a plumber' });

    expect(result.reply).toMatch(/^Post a request and compare quotes\. I can't verify that live detail/);
  });

  it('keeps a live claim that is backed by the caller\'s own data', async () => {
    const prisma = makePrisma();
    clientContext(prisma);
    prisma.quote.findMany.mockResolvedValue([
      {
        id: 'quote-1',
        price: 50000,
        status: 'PENDING',
        request: { title: 'Leaking sink', service: { name: 'Plumbing' } },
        provider: { businessName: 'Acme Plumbing' },
        revisions: [],
        createdAt: new Date(),
      },
    ]);
    const provider = fakeProvider({ reply: 'Your quote of 50000 RWF is PENDING.' });
    const { service } = makeService(provider, prisma);

    const result = await service.chat(
      { consentToProcess: true, message: 'My quotes' },
      { id: 'user-1', role: 'CLIENT' },
    );

    expect(result.reply).toBe('Your quote of 50000 RWF is PENDING.');
  });

  it('builds a pre-filled request link for a client and sanitizes every field', async () => {
    const prisma = makePrisma();
    clientContext(prisma);
    const provider = fakeProvider({
      actions: [
        {
          kind: 'prefill-request',
          serviceKey: PLUMBING_KEY,
          title: 'Fix <sink>',
          description: 'Pipe under the sink',
          preferredDate: tomorrow,
          preferredTime: '10:30',
          budgetMin: 20000,
          budgetMax: 50000,
          additionalNotes: 'Bring tools',
        },
      ],
    });
    const { service } = makeService(provider, prisma);

    const result = await service.chat(
      { consentToProcess: true, message: 'Post a plumbing request' },
      { id: 'user-1', role: 'CLIENT' },
    );

    expect(result.role).toBe('CLIENT');
    const action = result.actions.find((a) => a.kind === 'prefill-request');
    expect(action).toBeDefined();
    const url = new URL(action!.href!, 'https://example.test');
    expect(url.pathname).toBe('/requests/new');
    expect(url.searchParams.get('serviceId')).toBe('svc-plumbing');
    expect(url.searchParams.get('title')).toBe('Fix <sink>');
    expect(url.searchParams.get('preferredDate')).toBe(tomorrow);
    expect(url.searchParams.get('budgetMin')).toBe('20000');
    expect(action!.requiresConfirmation).not.toBe(true);
  });

  it('only opens records the caller actually owns', async () => {
    const prisma = makePrisma();
    clientContext(prisma);
    const provider = fakeProvider({
      actions: [
        { kind: 'open-request', requestRef: 'cr1' },
        { kind: 'open-request', requestRef: 'cr9' },
        { kind: 'open-booking', bookingRef: 'cb1' },
        { kind: 'open-booking', bookingRef: 'cb9' },
      ],
    });
    const { service } = makeService(provider, prisma);

    const result = await service.chat(
      { consentToProcess: true, message: 'My requests' },
      { id: 'user-1', role: 'CLIENT' },
    );

    const hrefs = result.actions.map((a) => a.href);
    expect(hrefs).toEqual(['/requests/req-1', '/bookings/book-1']);
  });

  it('proposes a provider quote and availability change as confirmed writes', async () => {
    const prisma = makePrisma();
    providerContext(prisma);
    const provider = fakeProvider({
      actions: [
        {
          kind: 'send-quote',
          requestRef: 'pr1',
          price: 50000,
          estimatedDuration: '2 hours',
          description: 'Parts included',
        },
        { kind: 'toggle-availability', status: 'AVAILABLE' },
      ],
    });
    const { service } = makeService(provider, prisma);

    const result = await service.chat(
      { consentToProcess: true, message: 'Quote the burst pipe and go available' },
      { id: 'user-1', role: 'PROVIDER' },
      'ws-1',
    );

    expect(result.role).toBe('PROVIDER');
    expect(result.actions).toEqual([
      expect.objectContaining({
        kind: 'send-quote',
        requiresConfirmation: true,
        payload: {
          requestId: 'req-9',
          price: 50000,
          estimatedDuration: '2 hours',
          description: 'Parts included',
        },
      }),
      expect.objectContaining({
        kind: 'toggle-availability',
        requiresConfirmation: true,
        payload: { status: 'AVAILABLE' },
      }),
    ]);
  });

  it('drops a quote for an unknown request, a negative price, or a request no longer accepting quotes', async () => {
    const prisma = makePrisma();
    providerContext(prisma, { status: 'BOOKED' });
    const provider = fakeProvider({
      actions: [
        { kind: 'send-quote', requestRef: 'pr9', price: 1000 },
        { kind: 'send-quote', requestRef: 'pr1', price: -5 },
        { kind: 'send-quote', requestRef: 'pr1', price: 1000 },
        { kind: 'toggle-availability', status: 'BUSY' },
      ],
    });
    const { service } = makeService(provider, prisma);

    const result = await service.chat(
      { consentToProcess: true, message: 'Quote it' },
      { id: 'user-1', role: 'PROVIDER' },
      'ws-1',
    );

    expect(result.actions).toEqual([]);
  });

  it('does not guess a provider workspace when none was selected', async () => {
    const prisma = makePrisma();
    providerContext(prisma);
    const first = (await prisma.workspaceMembership.findMany()) as unknown[];
    prisma.workspaceMembership.findMany.mockResolvedValue([
      ...first,
      {
        id: 'mem-2',
        workspaceId: 'ws-2',
        role: 'OWNER',
        workspace: { provider: { id: 'prov-2' } },
      },
    ]);
    const provider = fakeProvider({
      actions: [{ kind: 'send-quote', requestRef: 'pr1', price: 1000 }],
    });
    const { service } = makeService(provider, prisma);

    const result = await service.chat(
      { consentToProcess: true, message: 'Quote it' },
      { id: 'user-1', role: 'PROVIDER' },
    );

    expect(result.actions).toEqual([]);
    expect(provider.suggest).toHaveBeenCalledWith(
      expect.objectContaining({ role: 'PROVIDER', context: undefined }),
    );
  });

  it('passes only the caller-owned snapshot to the model', async () => {
    const prisma = makePrisma();
    clientContext(prisma);
    const provider = fakeProvider({});
    const { service } = makeService(provider, prisma);

    await service.chat(
      { consentToProcess: true, message: 'What are my requests?' },
      { id: 'user-1', role: 'CLIENT' },
    );

    const input = provider.suggest.mock.calls[0][0] as CustomerAssistInput;
    expect(input.context?.client?.requests).toEqual([
      expect.objectContaining({ ref: 'cr1', title: 'Leaking sink', quoteCount: 2 }),
    ]);
    expect(input.context?.provider).toBeUndefined();
  });

  describe('chatStream', () => {
    it('streams only the visible reply and validates the final result', async () => {
      const provider = {
        suggest: jest.fn(),
        suggestStream: async function* () {
          yield '{"reply":"Hello';
          yield ' there","language":"en","serviceKeys":["' + PLUMBING_KEY + '"]}';
        },
      };
      const { service } = makeService(provider as unknown as CustomerAssistProvider);
      const deltas: string[] = [];

      const result = await service.chatStream(
        { consentToProcess: true, message: 'Find a plumber' },
        (delta) => deltas.push(delta),
      );

      expect(deltas.join('')).toBe('Hello there');
      expect(result.reply).toBe('Hello there');
      expect(result.suggestions.services[0]?.id).toBe('svc-plumbing');
      expect(provider.suggest).not.toHaveBeenCalled();
    });

    it('falls back to the one-shot call when the stream fails before any text', async () => {
      const provider = {
        suggest: jest.fn().mockResolvedValue({ reply: 'Fallback answer', language: 'en' }),
        suggestStream: async function* () {
          throw new Error('SSE unavailable');
        },
      };
      const { service } = makeService(provider as unknown as CustomerAssistProvider);
      const deltas: string[] = [];

      const result = await service.chatStream(
        { consentToProcess: true, message: 'Hello' },
        (delta) => deltas.push(delta),
      );

      expect(provider.suggest).toHaveBeenCalledTimes(1);
      expect(deltas.join('')).toBe('Fallback answer');
      expect(result.reply).toBe('Fallback answer');
    });

    it('never duplicates text when the stream dies after the first delta', async () => {
      const provider = {
        suggest: jest.fn(),
        suggestStream: async function* () {
          yield '{"reply":"Partial';
          throw new Error('connection lost');
        },
      };
      const { service } = makeService(provider as unknown as CustomerAssistProvider);

      await expect(
        service.chatStream({ consentToProcess: true, message: 'Hello' }, () => {}),
      ).rejects.toThrow('connection lost');
      expect(provider.suggest).not.toHaveBeenCalled();
    });

    it('does not start a fallback call after the client cancelled', async () => {
      const controller = new AbortController();
      controller.abort();
      const provider = {
        suggest: jest.fn(),
        suggestStream: async function* () {
          throw new Error('aborted');
        },
      };
      const { service } = makeService(provider as unknown as CustomerAssistProvider);

      await expect(
        service.chatStream({ consentToProcess: true, message: 'Hello' }, () => {}, undefined, undefined, controller.signal),
      ).rejects.toThrow('aborted');
      expect(provider.suggest).not.toHaveBeenCalled();
    });
  });

  describe('offers', () => {
    const quote = (id: string, over: Record<string, unknown> = {}) => ({
      id,
      price: 200000,
      currency: 'RWF',
      status: 'PENDING',
      expiresAt: null,
      proposedDate: null,
      createdAt: new Date(),
      provider: { businessName: 'Moshe Studio' },
      request: { title: 'Wedding photos', status: 'QUOTED', service: { name: 'Wedding photography' } },
      revisions: [],
      ...over,
    });

    it('shows only the client\'s own open offers, and never an accept action', async () => {
      const prisma = makePrisma();
      clientContext(prisma);
      prisma.quote.findMany.mockResolvedValue([
        quote('q-open'),
        quote('q-declined', { status: 'REJECTED' }),
        quote('q-expired', { expiresAt: new Date(Date.now() - 1000) }),
      ]);
      const provider = fakeProvider({
        reply: 'Moshe Studio can do it for 200,000.',
        actions: ['cq1', 'cq1', 'cq2', 'cq3', 'cq9', 'q-open'].map((quoteRef) => ({ kind: 'show-offer', quoteRef })),
      });
      const { service } = makeService(provider, prisma);

      const result = await service.chat({ consentToProcess: true, message: 'Any price yet?' }, { id: 'user-1', role: 'CLIENT' });

      expect(result.offerIds).toEqual(['q-open']);
      expect(result.actions).toEqual([]);
      expect(result.reply).toBe('Moshe Studio can do it for 200,000.');
      expect(provider.suggest.mock.calls[0][0].context.client.quotes.map((q: any) => q.canAnswer)).toEqual([true, false, false]);
    });

    it('shows no offers to a guest', async () => {
      const { service } = makeService(fakeProvider({ reply: 'Sign in.', actions: [{ kind: 'show-offer', quoteRef: 'cq1' }] }));
      const result = await service.chat({ consentToProcess: true, message: 'Any price yet?' });
      expect(result.offerIds).toEqual([]);
    });
  });
});
