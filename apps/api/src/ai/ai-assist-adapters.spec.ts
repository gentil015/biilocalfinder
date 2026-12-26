import { AiGatewayBookingAssistProvider } from './ai-booking-assist.adapter';
import { linkedSignal } from './providers/http-json.util';
import { AiGatewayService } from './ai.gateway.service';
import { AiGatewaySearchAssistProvider } from './ai-search-assist.adapter';

const services = [{ key: 'home-services-plumbing/leak-fixing', name: 'Leak fixing', category: 'Plumbing' }];

describe('AI assist adapters', () => {
  it('sends the whole conversation to the booking model, not just the last message', async () => {
    const generate = jest.fn().mockResolvedValue({ text: '{"description":"ok"}' });
    await new AiGatewayBookingAssistProvider({ generate } as any).suggest({
      language: 'en',
      services,
      attributes: [],
      messages: [
        { role: 'user', text: 'Paint my four bedroom house' },
        { role: 'user', text: 'On Saturday' },
      ],
    });
    const payload = JSON.parse(generate.mock.calls[0][0].messages[1].content);
    expect(payload.conversation.map((m: any) => m.text)).toEqual(['Paint my four bedroom house', 'On Saturday']);
    expect(payload.today).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(payload.todayWeekday).toMatch(/day$/);
  });

  it('keeps every client message when AI booking help is unavailable', async () => {
    const generate = jest.fn().mockRejectedValue(new Error('down'));
    const out = await new AiGatewayBookingAssistProvider({ generate } as any).suggest({
      language: 'en',
      services,
      attributes: [],
      messages: [
        { role: 'user', text: 'My tap is leaking' },
        { role: 'user', text: 'budget 20000 RWF' },
      ],
    });
    expect(out.description).toContain('My tap is leaking');
    expect(out.budgetMax).toBe(20000);
  });

  it('falls back to keyword matching when AI search is unavailable', async () => {
    const generate = jest.fn().mockRejectedValue(new Error('down'));
    const out = await new AiGatewaySearchAssistProvider({ generate } as any).parse({
      language: 'en',
      message: 'I need plumbing in Kigali, budget 50000 RWF',
      services,
      attributes: [],
    });
    expect(out.serviceKey).toBe('home-services-plumbing/leak-fixing');
    expect(out.city).toBe('Kigali');
    expect(out.budgetMax).toBe(50000);
  });

  it('stops waiting for slow AI within 5 seconds and still answers', async () => {
    const hang = (name: string) => ({
      name,
      isConfigured: () => true,
      generate: jest.fn((i: any) => new Promise((_, reject) => {
        const { signal, clear } = linkedSignal(i.timeoutMs, i.signal);
        signal.addEventListener('abort', () => { clear(); reject(signal.reason); });
      })),
    });
    const settings = { getCached: async () => ({
      enabled: true, features: {}, taskProviders: {}, taskModels: {}, models: {}, defaultProvider: 'groq',
      limits: { perUserPerMinute: 12, maxOutputTokens: 1200, maxContextChars: 12000 },
    }) };
    const gateway = new AiGatewayService({ aiUsageLog: { create: async () => undefined } } as any, settings as any);
    (gateway as any).adapters = [hang('groq'), hang('gemini'), hang('openai')];
    // Keeps the event loop alive: both deadline timers are unref'd.
    const alive = setInterval(() => undefined, 100);
    const started = Date.now();
    const out = await new AiGatewaySearchAssistProvider(gateway).parse({
      language: 'en', message: 'I need plumbing in Kigali', services, attributes: [],
    });
    clearInterval(alive);
    expect(Date.now() - started).toBeLessThan(5_500);
    expect(out.serviceKey).toBe('home-services-plumbing/leak-fixing');
  }, 10_000);

  it.each([
    ['Find a wedding photographer in Kigali', 'photography/wedding-photography'],
    ['I need a wedding DJ', 'dj/wedding-dj'],
    ['Paint my four bedroom house', 'painting/interior-painting'],
    ['Nkeneye umuntu ukora amazi i Kigali', 'plumbing/leak-fixing'],
    ['I need a carpenter', undefined],
  ])('without AI, reads "%s" as %s', async (message, key) => {
    const generate = jest.fn().mockRejectedValue(new Error('down'));
    const catalog = [
      ['dj/wedding-dj', 'Wedding DJ', 'DJ'],
      ['electrical/circuit-breaker-repair', 'Circuit breaker repair', 'Electrical'],
      ['cleaning/house-cleaning', 'House cleaning', 'Cleaning'],
      ['plumbing/leak-fixing', 'Leak fixing', 'Plumbing'],
      ['painting/interior-painting', 'Interior painting', 'Painting'],
      ['photography/wedding-photography', 'Wedding photography', 'Photography'],
    ].map(([k, name, category]) => ({ key: k, name, category }));
    const out = await new AiGatewaySearchAssistProvider({ generate } as any).parse({
      language: 'en', message, services: catalog, attributes: [],
    });
    expect(out.serviceKey).toBe(key);
  });
});
