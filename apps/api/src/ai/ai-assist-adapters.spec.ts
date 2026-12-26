import { AiGatewayBookingAssistProvider } from './ai-booking-assist.adapter';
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
