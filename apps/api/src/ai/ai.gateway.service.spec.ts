import { AiGatewayService } from './ai.gateway.service';
import { AiSettingsService, AiRuntimeSettings } from './ai.settings.service';
import { AiProvider, AiStreamEvent } from './ai.types';

function runtimeSettings(overrides: Partial<AiRuntimeSettings> = {}): AiRuntimeSettings {
  return {
    enabled: true,
    features: { assistant_chat: true, translation: true },
    defaultProvider: 'gemini',
    taskProviders: {},
    taskModels: {},
    models: { gemini: 'gemini-test', groq: 'groq-test' },
    limits: { perUserPerMinute: 100, maxOutputTokens: 900, maxContextChars: 12000 },
    ...overrides,
  };
}

function fakePrisma() {
  return {
    aiUsageLog: { create: jest.fn().mockResolvedValue({}) },
    aiSetting: { findUnique: jest.fn().mockResolvedValue(null), upsert: jest.fn() },
  } as any;
}

function makeGateway(settings: AiRuntimeSettings, adapters: any[]) {
  const prisma = fakePrisma();
  const settingsService = { getCached: jest.fn().mockResolvedValue(settings) } as any;
  const gateway = new AiGatewayService(prisma, settingsService);
  (gateway as any).adapters = adapters;
  return { gateway, prisma };
}

function streamAdapter(name: AiProvider, chunks: string[], opts: { failAfterFirst?: boolean; failBeforeFirst?: boolean } = {}): any {
  return {
    name,
    isConfigured: () => true,
    generate: jest.fn(),
    stream: jest.fn(async function* () {
      if (opts.failBeforeFirst) throw new Error(`${name} exploded`);
      let index = 0;
      for (const delta of chunks) {
        if (opts.failAfterFirst && index === 1) throw new Error(`${name} died mid-stream`);
        yield { delta };
        index += 1;
      }
      return { text: chunks.join(''), model: `${name}-model` };
    }),
  };
}

async function collect(stream: AsyncGenerator<AiStreamEvent, void, void>) {
  const events: AiStreamEvent[] = [];
  for await (const event of stream) events.push(event);
  return events;
}

const input = {
  task: 'assistant_chat' as const,
  feature: 'assistant_chat',
  messages: [{ role: 'user' as const, content: 'hello' }],
};

describe('AiGatewayService.stream', () => {
  it('emits deltas, then a done event with the final text and first-token timing', async () => {
    const { gateway } = makeGateway(runtimeSettings(), [streamAdapter('gemini', ['Hel', 'lo'])]);

    const events = await collect(gateway.stream(input));

    expect(events.filter((e) => e.type === 'delta').map((e: any) => e.delta)).toEqual(['Hel', 'lo']);
    const done = events.at(-1) as any;
    expect(done.type).toBe('done');
    expect(done.result.text).toBe('Hello');
    expect(done.result.provider).toBe('gemini');
    expect(done.result.fallbackUsed).toBe(false);
    expect(typeof done.result.timings.firstTokenMs).toBe('number');
  });

  it('falls back to the next provider when the first one fails before any delta', async () => {
    const first = streamAdapter('gemini', ['never'], { failBeforeFirst: true });
    const second = streamAdapter('groq', ['From ', 'Groq']);
    const { gateway } = makeGateway(runtimeSettings(), [first, second]);

    const events = await collect(gateway.stream(input));

    expect(events.filter((e) => e.type === 'delta').map((e: any) => e.delta)).toEqual(['From ', 'Groq']);
    const done = events.at(-1) as any;
    expect(done.type).toBe('done');
    expect(done.result.provider).toBe('groq');
    expect(done.result.fallbackUsed).toBe(true);
  });

  it('never duplicates text: a mid-stream failure yields a single error event', async () => {
    const first = streamAdapter('gemini', ['Partial', 'more'], { failAfterFirst: true });
    const second = streamAdapter('groq', ['Groq answer']);
    const { gateway } = makeGateway(runtimeSettings(), [first, second]);

    const events = await collect(gateway.stream(input));

    expect(events).toEqual([
      { type: 'delta', delta: 'Partial' },
      { type: 'error', message: 'The response was interrupted. Please try again.' },
    ]);
    expect(second.stream).not.toHaveBeenCalled();
  });

  it('uses one-shot generation when a provider has no stream support', async () => {
    const adapter: any = {
      name: 'gemini',
      isConfigured: () => true,
      generate: jest.fn().mockResolvedValue({ text: 'One shot', model: 'gemini-test' }),
    };
    const { gateway } = makeGateway(runtimeSettings(), [adapter]);

    const events = await collect(gateway.stream(input));

    expect(events[0]).toEqual({ type: 'delta', delta: 'One shot' });
    expect((events.at(-1) as any).result.text).toBe('One shot');
  });

  it('reports an error when every provider is unavailable', async () => {
    const { gateway } = makeGateway(runtimeSettings(), []);

    const events = await collect(gateway.stream(input));

    expect(events).toHaveLength(1);
    expect(events[0]).toEqual({ type: 'error', message: 'AI service is not configured.' });
  });

  it('stops without trying another provider when the caller cancelled', async () => {
    const controller = new AbortController();
    controller.abort();
    const first = streamAdapter('gemini', ['never'], { failBeforeFirst: true });
    const second = streamAdapter('groq', ['Groq answer']);
    const { gateway } = makeGateway(runtimeSettings(), [first, second]);

    const events = await collect(gateway.stream({ ...input, signal: controller.signal }));

    expect(events).toEqual([]);
    expect(second.stream).not.toHaveBeenCalled();
  });
});

describe('AiSettingsService.getCached', () => {
  it('reads the runtime row once across consecutive AI calls', async () => {
    const prisma = fakePrisma();
    const settings = new AiSettingsService(prisma);
    const adapter: any = {
      name: 'gemini',
      isConfigured: () => true,
      generate: jest.fn().mockResolvedValue({ text: 'Hi', model: 'gemini-test' }),
    };
    const gateway = new AiGatewayService(prisma, settings);
    (gateway as any).adapters = [adapter];

    await gateway.generate(input);
    await gateway.generate(input);

    expect(prisma.aiSetting.findUnique).toHaveBeenCalledTimes(1);
  });
});
