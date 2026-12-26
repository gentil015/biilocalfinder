import { Injectable, Logger, ServiceUnavailableException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  AiGenerateInput,
  AiGenerateResult,
  AiProvider,
  AiProviderAdapter,
  AiStreamEvent,
  AiTask,
} from './ai.types';
import { AiSettingsService } from './ai.settings.service';
import { OpenAiCompatibleProvider } from './providers/openai-compatible.provider';
import { GeminiProvider } from './providers/gemini.provider';
import { AnthropicProvider } from './providers/anthropic.provider';
import { extractJsonObject } from './providers/http-json.util';

const TASK_TO_ENUM: Record<string, string> = {
  assistant_chat: 'ASSISTANT_CHAT', search_parse: 'SEARCH_PARSE', request_assist: 'REQUEST_ASSIST', booking_assist: 'BOOKING_ASSIST',
  provider_description: 'PROVIDER_DESCRIPTION', provider_profile_tips: 'PROVIDER_PROFILE_TIPS', provider_reply: 'PROVIDER_REPLY',
  quote_draft: 'QUOTE_DRAFT', business_insights: 'BUSINESS_INSIGHTS', translation: 'TRANSLATION', support_answer: 'SUPPORT_ANSWER',
};

// Short, structured tasks get a tighter deadline: if a provider cannot answer
// a translation or a search parse quickly, falling back is better than making
// the user wait. Complex chat keeps the longer ceiling.
const SIMPLE_TASKS = new Set<AiTask>(['translation', 'search_parse', 'provider_reply', 'support_answer']);
const DEFAULT_TIMEOUT_MS = Number(process.env.AI_TIMEOUT_MS || 12_000);
const SIMPLE_TIMEOUT_MS = Number(process.env.AI_TIMEOUT_MS_SIMPLE || 8_000);

function nowMs() {
  return Number(process.hrtime.bigint()) / 1e6;
}

@Injectable()
export class AiGatewayService {
  private readonly logger = new Logger(AiGatewayService.name);
  private readonly adapters: AiProviderAdapter[];
  private readonly rate = new Map<string, { count: number; resetAt: number }>();
  // When a provider is rate-limited (Gemini free tier, for example) we skip
  // it for a short window instead of retrying it on every turn. The request
  // falls through to the next provider in the chain (Groq) and Gemini comes
  // back automatically once the cooldown expires.
  private readonly cooldown = new Map<AiProvider, number>();
  private readonly cooldownMs = Number(process.env.AI_PROVIDER_COOLDOWN_MS || 60_000);

  constructor(private prisma: PrismaService, private settings: AiSettingsService) {
    this.adapters = [
      new OpenAiCompatibleProvider('groq', process.env.GROQ_API_KEY, 'https://api.groq.com/openai/v1', process.env.GROQ_MODEL || 'openai/gpt-oss-120b'),
      new GeminiProvider(process.env.GEMINI_API_KEY, process.env.GEMINI_MODEL || 'gemini-2.0-flash'),
      new AnthropicProvider(process.env.ANTHROPIC_API_KEY, process.env.ANTHROPIC_MODEL || 'claude-sonnet-4-6'),
      new OpenAiCompatibleProvider('openai', process.env.OPENAI_API_KEY, process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1', process.env.OPENAI_MODEL || 'gpt-4o-mini'),
    ];
  }

  listProviders() {
    return this.adapters.map(a => ({ name: a.name, configured: a.isConfigured(), streaming: !!a.stream }));
  }

  // Provider order for one call: the preferred provider first, then the
  // configured fallback chain (Gemini → Groq by default), then anything else
  // that happens to be configured. A provider that is unset or missing its
  // key is never in the candidate list, so a Groq/Gemini quota error simply
  // moves the request to the next provider.
  private pickProvider(preferred: AiProvider): AiProviderAdapter[] {
    const configured = this.adapters.filter(a => a.isConfigured());
    const chain = (process.env.AI_FALLBACK_PROVIDERS || 'gemini,groq')
      .split(',')
      .map(p => p.trim().toLowerCase())
      .filter((p): p is AiProvider => !!p && p !== 'mock');
    const order = [preferred, ...chain.filter(p => p !== preferred)];
    const rank = (name: AiProvider) => {
      const i = order.indexOf(name);
      return i === -1 ? order.length + 1 : i;
    };
    const ordered = [...configured].sort((a, b) => rank(a.name) - rank(b.name));
    const now = Date.now();
    const ready = ordered.filter(a => (this.cooldown.get(a.name) ?? 0) <= now);
    // If every provider is cooling down, still try them rather than fail.
    return ready.length > 0 ? ready : ordered;
  }

  private isRateLimit(err: unknown): boolean {
    const message = err instanceof Error ? err.message : String(err ?? '');
    return /\b429\b|rate.?limit|quota|resource_exhausted/i.test(message);
  }

  // A wrong key or a retired model name fails the same way on every call, so
  // it is skipped for the cooldown window just like a rate limit.
  private isMisconfigured(err: unknown): boolean {
    const message = err instanceof Error ? err.message : String(err ?? '');
    return /failed \((401|403|404)\)/.test(message);
  }

  // Waiting for a provider's full deadline on every search makes each one
  // slow, so a provider that just timed out is skipped for the same window.
  private isTimeout(err: unknown): boolean {
    const message = err instanceof Error ? err.message : String(err ?? '');
    return /timed out/i.test(message);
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

  private timeoutFor(task: AiTask, override?: number) {
    if (override && override > 0) return override;
    return SIMPLE_TASKS.has(task) ? SIMPLE_TIMEOUT_MS : DEFAULT_TIMEOUT_MS;
  }

  private modelFor(settings: Awaited<ReturnType<AiSettingsService['getCached']>>, task: AiTask, provider: AiProvider) {
    // A per-task override wins; otherwise use the provider's configured model.
    // This lets an operator point, say, translation at a cheaper fast model
    // without touching the default chat model. It names a model of the task's
    // own provider, so it must never be sent to a fallback provider.
    const taskProvider = settings.taskProviders[task] || settings.defaultProvider;
    const override = provider === taskProvider ? settings.taskModels?.[task]?.trim() : '';
    return override || settings.models[provider] || '';
  }

  async generate(input: AiGenerateInput): Promise<AiGenerateResult> {
    const started = nowMs();
    const settingsStart = nowMs();
    const settings = await this.settings.getCached();
    const settingsMs = nowMs() - settingsStart;

    if (!settings.enabled || settings.features[input.feature] === false) {
      throw new ServiceUnavailableException('This AI feature is currently unavailable.');
    }
    this.checkRate(input.userId, settings.limits.perUserPerMinute);

    const preferred = settings.taskProviders[input.task] || settings.defaultProvider;
    const candidates = this.pickProvider(preferred);
    if (candidates.length === 0) throw new ServiceUnavailableException('AI service is not configured.');

    const maxTokens = Math.min(input.maxTokens ?? 800, settings.limits.maxOutputTokens);
    const messages = input.messages.map(m => ({ ...m, content: m.content.slice(0, settings.limits.maxContextChars) }));
    const timeoutMs = this.timeoutFor(input.task, input.timeoutMs);
    const failures: string[] = [];

    for (const [i, adapter] of candidates.entries()) {
      const providerStart = nowMs();
      try {
        const model = this.modelFor(settings, input.task, adapter.name);
        const out = await adapter.generate({
          model,
          messages,
          temperature: input.temperature,
          maxTokens,
          responseFormat: input.responseFormat,
          tools: input.tools,
          timeoutMs,
          signal: input.signal,
        });
        // Unusable JSON is a provider failure like any other: the next
        // provider gets a chance instead of the user getting an error.
        if (input.responseFormat === 'json') extractJsonObject(out.text);
        const providerMs = nowMs() - providerStart;
        const result: AiGenerateResult = {
          text: out.text,
          provider: adapter.name,
          model: out.model,
          latencyMs: Math.round(nowMs() - started),
          fallbackUsed: i > 0,
          toolCalls: out.toolCalls ?? [],
          inputTokens: out.inputTokens,
          outputTokens: out.outputTokens,
          timings: {
            settingsMs: Math.round(settingsMs),
            providerMs: Math.round(providerMs),
            totalMs: Math.round(nowMs() - started),
          },
        };
        // Usage logging is diagnostics: never make the user wait for it.
        void this.log({ ...input, ...result, status: i > 0 ? 'fallback' : 'success', inputTokens: out.inputTokens, outputTokens: out.outputTokens });
        this.logger.debug(
          `AI ${input.task} ${adapter.name}/${result.model} settings=${result.timings?.settingsMs}ms provider=${result.timings?.providerMs}ms total=${result.timings?.totalMs}ms${i > 0 ? ' (fallback)' : ''}`,
        );
        return result;
      } catch (err) {
        failures.push(`${adapter.name}: ${(err as Error)?.message ?? err}`.slice(0, 200));
        // The caller is gone; do not start another paid provider call.
        if (input.signal?.aborted) break;
        if (this.isRateLimit(err)) {
          this.cooldown.set(adapter.name, Date.now() + this.cooldownMs);
          this.logger.warn(
            `AI ${input.task} rate-limited on ${adapter.name}; trying the next provider for ${this.cooldownMs}ms`,
          );
        } else {
          if (this.isMisconfigured(err) || this.isTimeout(err)) this.cooldown.set(adapter.name, Date.now() + this.cooldownMs);
          this.logger.warn(`AI ${input.task} failed on ${adapter.name}: ${(err as Error).message}`);
        }
      }
    }

    void this.log({ ...input, provider: preferred, model: settings.models[preferred] || '', latencyMs: Math.round(nowMs() - started), status: 'error', errorMessage: failures.join(' | ').slice(0, 900) });
    throw new ServiceUnavailableException('AI service is temporarily unavailable. Please try again later.');
  }

  /**
   * Streams user-facing text deltas from the first healthy provider. Errors
   * before the first token fall through to the next provider exactly like
   * `generate`; an error mid-stream is reported as an `error` event because
   * switching providers would duplicate text.
   */
  async *stream(input: AiGenerateInput): AsyncGenerator<AiStreamEvent, void, void> {
    const started = nowMs();
    const settingsStart = nowMs();
    const settings = await this.settings.getCached();
    const settingsMs = nowMs() - settingsStart;

    if (!settings.enabled || settings.features[input.feature] === false) {
      yield { type: 'error', message: 'This AI feature is currently unavailable.' };
      return;
    }
    try {
      this.checkRate(input.userId, settings.limits.perUserPerMinute);
    } catch (err) {
      yield { type: 'error', message: (err as Error).message };
      return;
    }

    const preferred = settings.taskProviders[input.task] || settings.defaultProvider;
    const candidates = this.pickProvider(preferred);
    if (candidates.length === 0) {
      yield { type: 'error', message: 'AI service is not configured.' };
      return;
    }

    const maxTokens = Math.min(input.maxTokens ?? 800, settings.limits.maxOutputTokens);
    const messages = input.messages.map(m => ({ ...m, content: m.content.slice(0, settings.limits.maxContextChars) }));
    const timeoutMs = this.timeoutFor(input.task, input.timeoutMs);
    let lastErr: any;

    for (const [i, adapter] of candidates.entries()) {
      const providerStart = nowMs();
      let emitted = false;
      let firstTokenMs: number | undefined;
      let text = '';
      let model = '';
      let toolCalls: AiGenerateResult['toolCalls'] = [];
      let inputTokens: number | undefined;
      let outputTokens: number | undefined;
      try {
        if (adapter.stream) {
          const generator = adapter.stream({
            model: this.modelFor(settings, input.task, adapter.name),
            messages,
            temperature: input.temperature,
            maxTokens,
            responseFormat: input.responseFormat,
            tools: input.tools,
            timeoutMs,
            signal: input.signal,
          });
          // Iterate manually so the generator's return value (the final
          // text/model) is not lost the way it is with `for await`.
          for (;;) {
            const step = await generator.next();
            if (step.done) {
              if (step.value) {
                text = step.value.text || text;
                model = step.value.model || model;
                toolCalls = step.value.toolCalls ?? toolCalls;
                inputTokens = step.value.inputTokens ?? inputTokens;
                outputTokens = step.value.outputTokens ?? outputTokens;
              }
              break;
            }
            const chunk = step.value;
            if (!chunk || !('delta' in chunk) || !chunk.delta) continue;
            emitted = true;
            if (firstTokenMs == null) firstTokenMs = nowMs() - started;
            text += chunk.delta;
            yield { type: 'delta', delta: chunk.delta };
          }
        } else {
          const out = await adapter.generate({
            model: this.modelFor(settings, input.task, adapter.name),
            messages,
            temperature: input.temperature,
            maxTokens,
            responseFormat: input.responseFormat,
            tools: input.tools,
            timeoutMs,
            signal: input.signal,
          });
          text = out.text;
          model = out.model;
          toolCalls = out.toolCalls ?? [];
          inputTokens = out.inputTokens;
          outputTokens = out.outputTokens;
          if (text) {
            emitted = true;
            if (firstTokenMs == null) firstTokenMs = nowMs() - started;
            yield { type: 'delta', delta: text };
          }
        }

        if (!text && toolCalls.length === 0) throw new Error('AI provider returned empty response');
        const result: AiGenerateResult = {
          text,
          provider: adapter.name,
          model: model || this.modelFor(settings, input.task, adapter.name),
          latencyMs: Math.round(nowMs() - started),
          fallbackUsed: i > 0,
          toolCalls,
          inputTokens,
          outputTokens,
          timings: {
            settingsMs: Math.round(settingsMs),
            providerMs: Math.round(nowMs() - providerStart),
            firstTokenMs: firstTokenMs == null ? undefined : Math.round(firstTokenMs),
            totalMs: Math.round(nowMs() - started),
          },
        };
        void this.log({
          ...input,
          ...result,
          status: i > 0 ? 'fallback' : 'success',
          inputTokens: result.inputTokens,
          outputTokens: result.outputTokens,
          metadata: { firstTokenMs: result.timings?.firstTokenMs, toolCalls: result.toolCalls?.length ?? 0 },
        });
        this.logger.debug(
          `AI ${input.task} stream ${adapter.name}/${result.model} first=${result.timings?.firstTokenMs}ms provider=${result.timings?.providerMs}ms total=${result.timings?.totalMs}ms${i > 0 ? ' (fallback)' : ''}`,
        );
        yield { type: 'done', result };
        return;
      } catch (err) {
        lastErr = err;
        if (this.isRateLimit(err)) {
          this.cooldown.set(adapter.name, Date.now() + this.cooldownMs);
          this.logger.warn(`AI ${input.task} stream rate-limited on ${adapter.name}`);
        } else {
          this.logger.warn(`AI ${input.task} stream failed on ${adapter.name}: ${(err as Error).message}`);
        }
        // Once bytes have reached the user we cannot transparently switch
        // providers without duplicating text. A client cancellation is also
        // not a provider failure, so stop instead of starting another call.
        if (emitted || input.signal?.aborted) {
          if (!input.signal?.aborted) {
            void this.log({ ...input, provider: adapter.name, model, latencyMs: Math.round(nowMs() - started), status: 'error', errorMessage: (err as Error)?.message?.slice(0, 500) });
            yield { type: 'error', message: 'The response was interrupted. Please try again.' };
          }
          return;
        }
      }
    }

    void this.log({ ...input, provider: preferred, model: settings.models[preferred] || '', latencyMs: Math.round(nowMs() - started), status: 'error', errorMessage: (lastErr as Error)?.message?.slice(0, 500) });
    yield { type: 'error', message: 'AI service is temporarily unavailable. Please try again later.' };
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
