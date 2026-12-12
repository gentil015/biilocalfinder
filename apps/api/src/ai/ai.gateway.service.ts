import { Injectable, Logger, ServiceUnavailableException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AiGenerateInput, AiGenerateResult, AiProvider, AiProviderAdapter } from './ai.types';
import { AiSettingsService } from './ai.settings.service';
import { OpenAiCompatibleProvider } from './providers/openai-compatible.provider';
import { GeminiProvider } from './providers/gemini.provider';
import { AnthropicProvider } from './providers/anthropic.provider';

const TASK_TO_ENUM: Record<string, string> = {
  assistant_chat: 'ASSISTANT_CHAT', search_parse: 'SEARCH_PARSE', request_assist: 'REQUEST_ASSIST', booking_assist: 'BOOKING_ASSIST',
  provider_description: 'PROVIDER_DESCRIPTION', provider_profile_tips: 'PROVIDER_PROFILE_TIPS', provider_reply: 'PROVIDER_REPLY',
  quote_draft: 'QUOTE_DRAFT', business_insights: 'BUSINESS_INSIGHTS', translation: 'TRANSLATION', support_answer: 'SUPPORT_ANSWER',
};

@Injectable()
export class AiGatewayService {
  private readonly logger = new Logger(AiGatewayService.name);
  private readonly adapters: AiProviderAdapter[];
  private readonly rate = new Map<string, { count: number; resetAt: number }>();

  constructor(private prisma: PrismaService, private settings: AiSettingsService) {
    this.adapters = [
      new OpenAiCompatibleProvider('groq', process.env.GROQ_API_KEY, 'https://api.groq.com/openai/v1', process.env.GROQ_MODEL || 'openai/gpt-oss-120b'),
      new GeminiProvider(process.env.GEMINI_API_KEY, process.env.GEMINI_MODEL || 'gemini-2.0-flash'),
      new AnthropicProvider(process.env.ANTHROPIC_API_KEY, process.env.ANTHROPIC_MODEL || 'claude-sonnet-4-6'),
      new OpenAiCompatibleProvider('openai', process.env.OPENAI_API_KEY, process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1', process.env.OPENAI_MODEL || 'gpt-4o-mini'),
    ];
  }

  listProviders() {
    return this.adapters.map(a => ({ name: a.name, configured: a.isConfigured() }));
  }

  private pickProvider(preferred: AiProvider): AiProviderAdapter[] {
    const configured = this.adapters.filter(a => a.isConfigured());
    const ordered = [...configured].sort((a,b) => (a.name === preferred ? -1 : b.name === preferred ? 1 : 0));
    return ordered;
  }

  private checkRate(userId: string | undefined, limit: number) {
    if (!userId) return;
    const now = Date.now();
    const key = `${userId}:${Math.floor(now / 60000)}`;
    const cur = this.rate.get(key);
    if (!cur || cur.resetAt <= now) this.rate.set(key, { count: 1, resetAt: Math.floor(now / 60000) * 60000 + 60000 });
    else if (cur.count >= limit) throw new ForbiddenException('AI rate limit reached. Please wait a moment and try again.');
    else cur.count++;
  }

  async generate(input: AiGenerateInput): Promise<AiGenerateResult> {
    const settings = await this.settings.get();
    if (!settings.enabled || settings.features[input.feature] === false) {
      throw new ServiceUnavailableException('This AI feature is currently unavailable.');
    }
    this.checkRate(input.userId, settings.limits.perUserPerMinute);

    const preferred = settings.taskProviders[input.task] || settings.defaultProvider;
    const candidates = this.pickProvider(preferred);
    if (candidates.length === 0) throw new ServiceUnavailableException('AI service is not configured.');

    const maxTokens = Math.min(input.maxTokens ?? 800, settings.limits.maxOutputTokens);
    const messages = input.messages.map(m => ({ ...m, content: m.content.slice(0, settings.limits.maxContextChars) }));
    const started = Date.now();
    let lastErr: any;

    for (const [i, adapter] of candidates.entries()) {
      try {
        const model = settings.models[adapter.name] || '';
        const out = await adapter.generate({ model, messages, temperature: input.temperature, maxTokens, responseFormat: input.responseFormat });
        const result = { text: out.text, provider: adapter.name, model: out.model, latencyMs: Date.now() - started, fallbackUsed: i > 0 };
        await this.log({ ...input, ...result, status: i > 0 ? 'fallback' : 'success', inputTokens: out.inputTokens, outputTokens: out.outputTokens });
        return result;
      } catch (err) {
        lastErr = err;
        this.logger.warn(`AI ${input.task} failed on ${adapter.name}: ${(err as Error).message}`);
      }
    }

    await this.log({ ...input, provider: preferred, model: settings.models[preferred] || '', latencyMs: Date.now() - started, status: 'error', errorMessage: (lastErr as Error)?.message?.slice(0, 500) });
    throw new ServiceUnavailableException('AI service is temporarily unavailable. Please try again later.');
  }

  private async log(data: any) {
    if (process.env.AI_USAGE_LOG_ENABLED === 'false') return;
    try {
      await (this.prisma as any).aiUsageLog.create({
        data: {
          userId: data.userId || null,
          workspaceId: data.workspaceId || null,
          taskType: (TASK_TO_ENUM[data.task] || 'ASSISTANT_CHAT') as any,
          feature: data.feature,
          provider: (data.provider || 'mock').toUpperCase() as any,
          model: data.model || null,
          status: data.status,
          latencyMs: data.latencyMs ?? null,
          inputTokens: data.inputTokens ?? null,
          outputTokens: data.outputTokens ?? null,
          errorMessage: data.errorMessage ?? null,
          metadata: data.metadata ?? undefined,
        },
      });
    } catch (err) {
      // logging must never break user flow
      this.logger.debug(`AI usage log skipped: ${(err as Error).message}`);
    }
  }
}
