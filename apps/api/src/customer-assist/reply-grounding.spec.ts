import { GroundedReplyStream, groundReply, trustedFactsFromContext } from './reply-grounding';

describe('reply grounding', () => {
  it('collects only DB-loaded values from the account snapshot', () => {
    expect(trustedFactsFromContext({
      client: {
        requests: [{ title: 'Leaking sink', status: 'OPEN' }],
        quotes: [{ price: 50000, status: 'PENDING' }],
      },
    } as any)).toEqual(expect.arrayContaining(['Leaking sink', 'OPEN', '50000', 'PENDING']));

    expect(trustedFactsFromContext(undefined)).toEqual([]);
  });

  it('keeps general product guidance untouched', () => {
    const reply = 'Providers may be verified. You can publish offerings with prices and set your availability.';
    expect(groundReply(reply, 'en', [])).toBe(reply);
  });

  it.each([
    'This provider is available now and costs 50000 RWF.',
    'It has 4.8 stars and 12 reviews.',
    'Your booking is CONFIRMED.',
    'This is a verified provider with licensed technicians.',
  ])('replaces the ungrounded claim in %j', (reply) => {
    const grounded = groundReply(reply, 'en', []);
    expect(grounded).toMatch(/can't verify that live detail/i);
    expect(grounded).not.toMatch(/50000|4\.8|CONFIRMED|verified provider/i);
  });

  it('keeps a concrete claim when its values came from the caller\'s own data', () => {
    const reply = 'Your quote is 50000 RWF and is PENDING.';
    expect(groundReply(reply, 'en', ['50000', 'PENDING', 'Burst pipe'])).toBe(reply);
  });

  it('replaces only the unsupported sentence in a mixed reply', () => {
    const reply = 'Post a request and compare quotes. The provider is available now at 50000 RWF.';
    const grounded = groundReply(reply, 'en', []);

    expect(grounded.startsWith('Post a request and compare quotes.')).toBe(true);
    expect(grounded).toMatch(/can't verify that live detail/i);
  });

  it('localizes the fallback in every supported language', () => {
    for (const [language, snippet] of [
      ['rw', 'Sinshobora'],
      ['fr', 'vérifier'],
      ['sw', 'kuthibitisha'],
      ['es', 'verificar'],
    ] as const) {
      expect(groundReply('The provider is available now.', language, [])).toContain(snippet);
    }
  });

  it('streams only grounded sentences and matches the final validated reply', async () => {
    const streamed: string[] = [];
    const reply = 'Post a request and compare quotes. The provider is available now at 50000 RWF.';
    const trusted: string[] = [];
    const emitter = new GroundedReplyStream('en', trusted, (delta) => streamed.push(delta));

    emitter.push('Post a request and compare quotes. The provider is');
    expect(streamed.join('')).toBe('Post a request and compare quotes.');

    emitter.push(' available now at 50000 RWF.');
    emitter.finish();

    expect(streamed.join('')).toBe(groundReply(reply, 'en', trusted));
  });
});
