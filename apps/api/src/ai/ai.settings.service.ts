import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AiProvider, AiTask } from './ai.types';

export interface AiRuntimeSettings {
  enabled: boolean;
  features: Record<string, boolean>;
  defaultProvider: AiProvider;
  taskProviders: Partial<Record<AiTask, AiProvider>>;
  /** Optional per-task model override for the provider that serves the task. */
  taskModels: Partial<Record<AiTask, string>>;
  models: Partial<Record<AiProvider, string>>;
  limits: { perUserPerMinute: number; maxOutputTokens: number; maxContextChars: number };
}

// Built on every read instead of once at import time. Nest loads `.env`
// through ConfigModule after the imported modules have been evaluated, so a
// module-level constant would freeze the models before `.env` is applied and
// could point Gemini at a stale/unknown model name.
function buildDefaults(): AiRuntimeSettings {
  // Cheap, high-volume tasks can go straight to the fastest configured
  // provider (Groq by default). Complex chat still uses the default provider
  // (Gemini) so answer quality is unchanged. A provider that is not
  // configured is skipped by the gateway, so this is safe on any deployment.
  const fastProvider = (process.env.AI_FAST_PROVIDER || 'groq').trim().toLowerCase() as AiProvider;
  const fastTasks = (process.env.AI_FAST_TASKS || 'translation,search_parse,provider_reply')
    .split(',')
    .map((task) => task.trim())
    .filter(Boolean) as AiTask[];
  const taskProviders: Partial<Record<AiTask, AiProvider>> = {};
  if (['groq', 'gemini', 'anthropic', 'openai'].includes(fastProvider)) {
    for (const task of fastTasks) taskProviders[task] = fastProvider;
  }

  return {
    enabled: true,
    features: {
      assistant_chat: true, search_parse: true, request_assist: true, booking_assist: true,
      provider_description: true, provider_profile_tips: true, provider_reply: true,
      quote_draft: true, business_insights: true, translation: true, support_answer: true,
      ai_assistant: true, ai_voice: true,
    },
    // Gemini is the primary assistant brain; the gateway falls back to Groq
    // (see AI_FALLBACK_PROVIDERS) whenever Gemini is rate-limited or failing.
    defaultProvider: (process.env.AI_DEFAULT_PROVIDER as AiProvider) || 'gemini',
    taskProviders,
    taskModels: {},
    models: {
      groq: process.env.GROQ_MODEL?.trim() || 'openai/gpt-oss-120b',
      gemini: process.env.GEMINI_MODEL?.trim() || 'gemini-flash-latest',
      anthropic: process.env.ANTHROPIC_MODEL?.trim() || 'claude-sonnet-4-6',
      openai: process.env.OPENAI_MODEL?.trim() || 'gpt-4o-mini',
      mock: 'mock',
    },
    limits: { perUserPerMinute: Number(process.env.AI_RATE_LIMIT_PER_MINUTE || 12), maxOutputTokens: 900, maxContextChars: 12000 },
  };
}

const CACHE_TTL_MS = Number(process.env.AI_SETTINGS_CACHE_MS || 30_000);

@Injectable()
export class AiSettingsService {
  // The runtime row changes rarely (an admin edit) but is read on every AI
  // call. A short in-process cache removes one database round-trip from the
  // critical path without making admin changes feel stale for long.
  private cache: { value: AiRuntimeSettings; expiresAt: number } | null = null;

  constructor(private prisma: PrismaService) {}

  invalidate() {
    this.cache = null;
  }

  /** Cached read for the hot path. */
  async getCached(): Promise<AiRuntimeSettings> {
    if (this.cache && this.cache.expiresAt > Date.now()) return this.cache.value;
    const value = await this.get();
    this.cache = { value, expiresAt: Date.now() + CACHE_TTL_MS };
    return value;
  }

  /** Always hits the database; used by the admin settings screen. */
  async get(): Promise<AiRuntimeSettings> {
    const defaults = buildDefaults();
    try {
      const row = await (this.prisma as any).aiSetting.findUnique({ where: { key: 'runtime' } });
      const value = (row?.value ?? {}) as Partial<AiRuntimeSettings>;
      return {
        ...defaults,
        ...value,
        features: { ...defaults.features, ...(value.features || {}) },
        taskProviders: { ...defaults.taskProviders, ...(value.taskProviders || {}) },
        taskModels: { ...defaults.taskModels, ...(value.taskModels || {}) },
        models: { ...defaults.models, ...(value.models || {}) },
        limits: { ...defaults.limits, ...(value.limits || {}) },
      };
    } catch {
      return defaults; // table may not exist yet in local/dev before migration
    }
  }

  async update(patch: Partial<AiRuntimeSettings>, userId?: string) {
    const current = await this.get();
    const next: AiRuntimeSettings = {
      ...current,
      ...patch,
      features: { ...current.features, ...(patch.features || {}) },
      taskProviders: { ...current.taskProviders, ...(patch.taskProviders || {}) },
      taskModels: { ...current.taskModels, ...(patch.taskModels || {}) },
      models: { ...current.models, ...(patch.models || {}) },
      limits: { ...current.limits, ...(patch.limits || {}) },
    };
    await (this.prisma as any).aiSetting.upsert({
      where: { key: 'runtime' },
      update: { value: next as any, updatedBy: userId },
      create: { key: 'runtime', value: next as any, updatedBy: userId },
    });
    // Admin edits apply immediately for this process.
    this.invalidate();
    return next;
  }
}
