/* eslint-disable no-console */
// Deterministic AI performance harness. It runs the real service classes with
// a fake provider/DB that take fixed amounts of time, so the numbers isolate
// BII's own overhead (settings reads, usage writes, query fan-out, caching,
// serialization) from external network variance.
//
// Run from apps/api: npx ts-node --transpile-only scripts/ai-perf.ts
import { AiSettingsService } from '../src/ai/ai.settings.service';
import { AiGatewayService } from '../src/ai/ai.gateway.service';
import { CustomerAssistService } from '../src/customer-assist/customer-assist.service';
import { FindForMeService } from '../src/find-for-me/find-for-me.service';
import { MessagingAiService } from '../src/messaging/messaging-ai.service';

const AI_MS = Number(process.env.PERF_AI_MS || 350);
const DB_MS = Number(process.env.PERF_DB_MS || 12);
const SEARCH_MS = Number(process.env.PERF_SEARCH_MS || 60);
const AVAIL_MS = Number(process.env.PERF_AVAIL_MS || 30);

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

function now() {
  return Number(process.hrtime.bigint()) / 1e6;
}

async function time<T>(fn: () => Promise<T>): Promise<{ ms: number; value: T }> {
  const start = now();
  const value = await fn();
  return { ms: Math.round((now() - start) * 100) / 100, value };
}

function fakePrisma() {
  return {
    aiSetting: {
      findUnique: async () => {
        await wait(DB_MS);
        return null;
      },
    },
    aiUsageLog: {
      create: async () => {
        await wait(DB_MS);
        return {};
      },
    },
    message: {
      findFirst: async () => {
        await wait(DB_MS);
        return { id: 'msg-1', body: 'Hello, can you come tomorrow?', kind: 'TEXT', senderId: 'user-1' };
      },
    },
    conversation: { findUnique: async () => null },
    clientProfile: { findUnique: async () => null },
    provider: { findUnique: async () => null },
    workspaceMembership: { findMany: async () => [] },
    serviceOffering: { findMany: async () => [] },
    serviceRequest: { findMany: async () => [] },
    booking: { findMany: async () => [] },
    quote: { findMany: async () => [] },
    availability: { findMany: async () => [] },
    availabilityException: { findMany: async () => [] },
  } as any;
}

function fakeServices(count = 80) {
  return {
    findAll: async () => {
      await wait(DB_MS);
      return Array.from({ length: count }, (_, i) => ({
        id: `svc-${i}`,
        categoryId: `cat-${i % 8}`,
        slug: `service-${i}`,
        name: `Service ${i}`,
        category: { id: `cat-${i % 8}`, slug: `cat-${i % 8}`, name: `Category ${i % 8}` },
      }));
    },
  } as any;
}

function fakeCategories() {
  return {
    getAttributesForCategory: async () => {
      await wait(DB_MS / 2);
      return [];
    },
  } as any;
}

async function benchGateway() {
  const prisma = fakePrisma();
  const settings = new AiSettingsService(prisma);
  const gateway = new AiGatewayService(prisma, settings);
  (gateway as any).adapters = [
    {
      name: 'groq',
      isConfigured: () => true,
      generate: async () => {
        await wait(AI_MS);
        return { text: '{"ok":true}', model: 'fake-model' };
      },
    },
  ];

  const cold = await time(() =>
    gateway.generate({ task: 'assistant_chat', feature: 'assistant_chat', messages: [{ role: 'user', content: 'hi' }] }),
  );
  const warm: number[] = [];
  for (let i = 0; i < 5; i++) {
    const r = await time(() =>
      gateway.generate({ task: 'assistant_chat', feature: 'assistant_chat', messages: [{ role: 'user', content: 'hi' }] }),
    );
    warm.push(r.ms);
  }
  const overhead = warm.map((ms) => Math.round((ms - AI_MS) * 100) / 100);
  console.log(JSON.stringify({
    scenario: 'gateway',
    aiMs: AI_MS,
    dbMs: DB_MS,
    coldMs: cold.ms,
    warmMs: warm,
    warmOverheadMs: overhead,
    avgWarmOverheadMs: Math.round((overhead.reduce((a, b) => a + b, 0) / overhead.length) * 100) / 100,
  }, null, 2));
}

async function benchCustomerAssist() {
  const prisma = fakePrisma();
  const provider = {
    suggest: async () => {
      await wait(AI_MS);
      return {
        language: 'en',
        reply: 'You can post a request and providers will send quotes.',
        serviceKeys: [],
        categoryKeys: [],
        questions: [],
        links: [],
        actions: [],
      };
    },
  } as any;
  const service = new CustomerAssistService(fakeServices(), prisma, { addMessage: async () => null } as any, provider);
  const runs: number[] = [];
  for (let i = 0; i < 5; i++) {
    const r = await time(() =>
      service.chat(
        { consentToProcess: true, message: 'How do I post a request?', history: [] },
        undefined,
        undefined,
      ),
    );
    runs.push(r.ms);
  }
  console.log(JSON.stringify({
    scenario: 'customer-assist (guest)',
    aiMs: AI_MS,
    dbMs: DB_MS,
    runsMs: runs,
    avgMs: Math.round((runs.reduce((a, b) => a + b, 0) / runs.length) * 100) / 100,
  }, null, 2));
}

async function benchFindForMe() {
  const searchAssist = {
    parse: async () => {
      await wait(AI_MS);
      return {
        reply: 'Looking for a plumber.',
        language: 'en',
        filters: { serviceId: 'svc-1', sort: 'recommended' },
        chips: [{ key: 'service', value: 'Plumbing' }],
        suggestedCount: 1,
        skippedCount: 0,
      };
    },
  } as any;
  const providerSearch = {
    search: async () => {
      await wait(SEARCH_MS);
      return {
        total: 6,
        page: 1,
        limit: 6,
        items: Array.from({ length: 6 }, (_, i) => ({
          id: `p${i}`,
          businessName: `Provider ${i}`,
          score: 1,
          matchReasons: [],
        })),
      };
    },
  } as any;
  const availability = {
    summariesForProviders: async (ids: string[]) => {
      await wait(AVAIL_MS);
      return new Map(ids.map((id) => [id, { availableToday: true }]));
    },
  } as any;
  const service = new FindForMeService(searchAssist, availability, providerSearch);
  const cold = await time(() =>
    service.search({ consentToProcess: true, message: 'Find a plumber in Kigali' }),
  );
  const warm: number[] = [];
  for (let i = 0; i < 5; i++) {
    const r = await time(() =>
      service.search({ consentToProcess: true, message: 'Find a plumber in Kigali' }),
    );
    warm.push(r.ms);
  }
  console.log(JSON.stringify({
    scenario: 'find-for-me',
    aiMs: AI_MS,
    searchMs: SEARCH_MS,
    availMs: AVAIL_MS,
    coldMs: cold.ms,
    warmMs: warm,
    avgWarmMs: Math.round((warm.reduce((a, b) => a + b, 0) / warm.length) * 100) / 100,
  }, null, 2));
}

async function benchTranslation() {
  const prisma = fakePrisma();
  const messaging = { assertParticipant: async () => ({ clientId: 'client-1' }) } as any;
  const gateway = {
    generate: async () => {
      await wait(AI_MS);
      return { text: '{"translatedText":"Bonjour","detectedLanguage":"en"}', provider: 'groq', model: 'fake' };
    },
  } as any;
  const service = new MessagingAiService(prisma, messaging, gateway);
  const dto = { consentToProcess: true, targetLanguage: 'fr' as const };
  const cold = await time(() => service.translateMessage('conv-1', 'msg-1', 'user-1', dto));
  const warm = await time(() => service.translateMessage('conv-1', 'msg-1', 'user-1', dto));
  const otherMessage = await time(() => service.translateMessage('conv-1', 'msg-2', 'user-1', dto));
  console.log(JSON.stringify({
    scenario: 'translation',
    aiMs: AI_MS,
    dbMs: DB_MS,
    coldMs: cold.ms,
    sameMessageCachedMs: warm.ms,
    differentMessageSameTextMs: otherMessage.ms,
  }, null, 2));
}

async function benchFirstToken() {
  const prisma = fakePrisma();
  const settings = new AiSettingsService(prisma);
  const gateway = new AiGatewayService(prisma, settings);
  // The provider needs `first` ms before its first token and another `rest`
  // ms before it finishes. This is the shape of a real chat completion, so
  // the difference below is exactly what streaming saves on perceived latency.
  const first = Number(process.env.PERF_FIRST_TOKEN_MS || 180);
  const rest = Number(process.env.PERF_STREAM_REST_MS || 420);
  const full = 'Here is the answer you asked for.';
  (gateway as any).adapters = [
    {
      name: 'gemini',
      isConfigured: () => true,
      generate: async () => {
        await wait(first + rest);
        return { text: full, model: 'fake-model' };
      },
      stream: async function* () {
        await wait(first);
        yield { delta: 'Here is ' };
        await wait(rest);
        yield { delta: 'the answer you asked for.' };
        return { text: full, model: 'fake-model' };
      },
    },
  ];

  const input = {
    task: 'assistant_chat' as const,
    feature: 'assistant_chat',
    messages: [{ role: 'user' as const, content: 'hi' }],
  };

  const nonStreamingStart = now();
  await gateway.generate(input);
  const nonStreamingMs = now() - nonStreamingStart;

  const streamingStart = now();
  let firstVisible: number | null = null;
  let text = '';
  for await (const event of gateway.stream(input)) {
    if (event.type === 'delta') {
      if (firstVisible == null) firstVisible = now() - streamingStart;
      text += event.delta;
    }
  }
  const streamingMs = now() - streamingStart;

  console.log(JSON.stringify({
    scenario: 'time-to-first-visible-character',
    providerFirstTokenMs: first,
    providerCompleteMs: first + rest,
    nonStreaming: {
      firstVisibleMs: Math.round(nonStreamingMs * 100) / 100,
      completeMs: Math.round(nonStreamingMs * 100) / 100,
    },
    streaming: {
      firstVisibleMs: Math.round((firstVisible ?? streamingMs) * 100) / 100,
      completeMs: Math.round(streamingMs * 100) / 100,
      bytes: text.length,
    },
  }, null, 2));
}

async function main() {
  await benchGateway();
  await benchCustomerAssist();
  await benchFindForMe();
  await benchTranslation();
  await benchFirstToken();
}

void main();
