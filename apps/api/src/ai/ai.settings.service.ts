import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AiProvider, AiTask } from './ai.types';

export interface AiRuntimeSettings {
  enabled: boolean;
  features: Record<string, boolean>;
  defaultProvider: AiProvider;
  taskProviders: Partial<Record<AiTask, AiProvider>>;
  models: Partial<Record<AiProvider, string>>;
  limits: { perUserPerMinute: number; maxOutputTokens: number; maxContextChars: number };
}

// Built on every read instead of once at import time. Nest loads `.env`
// through ConfigModule after the imported modules have been evaluated, so a
// module-level constant would freeze the models before `.env` is applied and
// could point Gemini at a stale/unknown model name.
function buildDefaults(): AiRuntimeSettings {
  return {
    enabled: true,
    features: {
      assistant_chat: true, search_parse: true, request_assist: true, booking_assist: true,
      provider_description: true, provider_profile_tips: true, provider_reply: true,
      quote_draft: true, business_insights: true, translation: true, support_answer: true,
    },
    // Gemini is the primary assistant brain; the gateway falls back to Groq
    // (see AI_FALLBACK_PROVIDERS) whenever Gemini is rate-limited or failing.
    defaultProvider: (process.env.AI_DEFAULT_PROVIDER as AiProvider) || 'gemini',
    taskProviders: {},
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

@Injectable()
export class AiSettingsService {
  constructor(private prisma: PrismaService) {}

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
      models: { ...current.models, ...(patch.models || {}) },
      limits: { ...current.limits, ...(patch.limits || {}) },
    };
    await (this.prisma as any).aiSetting.upsert({
      where: { key: 'runtime' },
      update: { value: next as any, updatedBy: userId },
      create: { key: 'runtime', value: next as any, updatedBy: userId },
    });
    return next;
  }
}
