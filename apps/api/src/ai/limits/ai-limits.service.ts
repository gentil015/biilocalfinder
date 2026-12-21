import { ForbiddenException, Injectable, Logger, OnModuleDestroy, ServiceUnavailableException } from '@nestjs/common';
import Redis from 'ioredis';
import { PrismaService } from '../../prisma/prisma.service';

export interface AiUsageIncrement {
  userId: string;
  messages?: number;
  tokensIn?: number;
  tokensOut?: number;
  costUsd?: number;
  voiceSeconds?: number;
}

interface LimitConfig {
  messagesPerMinute: number;
  messagesPerDay: number;
  tokensPerDay: number;
  costUsdPerDay: number;
  voiceSecondsPerDay: number;
  toolCallsPerMinute: number;
  circuitFailures: number;
  circuitOpenMs: number;
}

function envNumber(name: string, fallback: number): number {
  const raw = process.env[name];
  if (raw == null || raw.trim() === '') return fallback;
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
}

function dayKey(now = new Date()): string {
  return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}-${String(now.getUTCDate()).padStart(2, '0')}`;
}

/**
 * Shared quotas for the new assistant. The old AiGatewayService keeps its own
 * light in-memory limiter for legacy endpoints; orchestrated conversations use
 * this service so limits survive process restarts and work across instances.
 * Redis failures degrade to a local counter rather than taking AI offline.
 */
@Injectable()
export class AiLimitsService implements OnModuleDestroy {
  private readonly logger = new Logger(AiLimitsService.name);
  private readonly redis: Redis | null;
  private readonly local = new Map<string, { count: number; resetAt: number }>();
  private readonly config: LimitConfig = {
    messagesPerMinute: envNumber('AI_LIMIT_MESSAGES_PER_MINUTE', 20),
    messagesPerDay: envNumber('AI_LIMIT_MESSAGES_PER_DAY', 120),
    tokensPerDay: envNumber('AI_LIMIT_TOKENS_PER_DAY', 400_000),
    costUsdPerDay: envNumber('AI_LIMIT_COST_USD_PER_DAY', 5),
    voiceSecondsPerDay: envNumber('AI_LIMIT_VOICE_SECONDS_PER_DAY', 300),
    toolCallsPerMinute: envNumber('AI_LIMIT_TOOL_CALLS_PER_MINUTE', 60),
    circuitFailures: envNumber('AI_CIRCUIT_FAILURE_THRESHOLD', 5),
    circuitOpenMs: envNumber('AI_CIRCUIT_OPEN_MS', 60_000),
  };

  constructor(private prisma: PrismaService) {
    const url = process.env.REDIS_URL;
    if (!url) {
      this.redis = null;
      return;
    }
    this.redis = new Redis(url, {
      lazyConnect: true,
      maxRetriesPerRequest: null,
      enableOfflineQueue: false,
    });
    this.redis.connect().catch(() => undefined);
    this.redis.on('error', () => undefined);
  }

  async onModuleDestroy() {
    if (this.redis) {
      try {
        await this.redis.quit();
      } catch {
        // Shutdown only; no user-visible error.
      }
    }
  }

  getConfig() {
    return { ...this.config };
  }

  private async increment(key: string, ttlSeconds: number): Promise<number | null> {
    if (this.redis) {
      try {
        const value = await this.redis.incr(key);
        if (value === 1) await this.redis.expire(key, ttlSeconds);
        return value;
      } catch {
        // Fall through to the in-process counter.
      }
    }
    const now = Date.now();
    const current = this.local.get(key);
    if (!current || current.resetAt <= now) {
      this.local.set(key, { count: 1, resetAt: now + ttlSeconds * 1000 });
      return 1;
    }
    current.count += 1;
    return current.count;
  }

  private async today(userId: string): Promise<{ messages: number; tokensIn: number; tokensOut: number; costUsd: number; voiceSeconds: number }> {
    try {
      const row = await (this.prisma as any).aiUsageDaily.findUnique({
        where: { userId_day: { userId, day: new Date(`${dayKey()}T00:00:00.000Z`) } },
      });
      return {
        messages: row?.messages ?? 0,
        tokensIn: row?.tokensIn ?? 0,
        tokensOut: row?.tokensOut ?? 0,
        costUsd: Number(row?.costEstimate ?? 0),
        voiceSeconds: row?.voiceSeconds ?? 0,
      };
    } catch {
      return { messages: 0, tokensIn: 0, tokensOut: 0, costUsd: 0, voiceSeconds: 0 };
    }
  }

  /** Checks minute, daily, token, spend and per-tool ceilings before a call. */
  async assertAllowed(userId: string | undefined, feature: string, tool?: string): Promise<void> {
    if (!userId) return; // Guests are covered by the endpoint's throttler only.
    const minuteKey = `ai:limit:${userId}:${Math.floor(Date.now() / 60000)}`;
    const minute = await this.increment(minuteKey, 60);
    if (minute != null && minute > this.config.messagesPerMinute) {
      throw new ForbiddenException('Assistant rate limit reached. Please wait a moment and try again.');
    }
    if (tool) {
      const toolKey = `ai:tool:${userId}:${tool}:${Math.floor(Date.now() / 60000)}`;
      const count = await this.increment(toolKey, 60);
      if (count != null && count > this.config.toolCallsPerMinute) {
        throw new ForbiddenException(`The ${tool} tool is being used too often. Please try again shortly.`);
      }
    }
    const used = await this.today(userId);
    if (used.messages >= this.config.messagesPerDay) {
      throw new ForbiddenException('Daily assistant limit reached. Please try again tomorrow.');
    }
    if (used.tokensIn + used.tokensOut >= this.config.tokensPerDay) {
      throw new ForbiddenException('Daily AI token budget reached. Please try again tomorrow.');
    }
    if (used.costUsd >= this.config.costUsdPerDay) {
      throw new ForbiddenException('Daily AI spend cap reached. Please try again tomorrow.');
    }
    if (feature === 'ai_voice' && used.voiceSeconds >= this.config.voiceSecondsPerDay) {
      throw new ForbiddenException('Daily voice limit reached. Please try again tomorrow.');
    }
  }

  async recordUsage(input: AiUsageIncrement): Promise<void> {
    if (!input.userId) return;
    try {
      await (this.prisma as any).aiUsageDaily.upsert({
        where: { userId_day: { userId: input.userId, day: new Date(`${dayKey()}T00:00:00.000Z`) } },
        update: {
          messages: { increment: input.messages ?? 0 },
          tokensIn: { increment: input.tokensIn ?? 0 },
          tokensOut: { increment: input.tokensOut ?? 0 },
          costEstimate: { increment: input.costUsd ?? 0 },
          voiceSeconds: { increment: input.voiceSeconds ?? 0 },
        },
        create: {
          userId: input.userId,
          day: new Date(`${dayKey()}T00:00:00.000Z`),
          messages: input.messages ?? 0,
          tokensIn: input.tokensIn ?? 0,
          tokensOut: input.tokensOut ?? 0,
          costEstimate: input.costUsd ?? 0,
          voiceSeconds: input.voiceSeconds ?? 0,
        },
      });
    } catch (err) {
      this.logger.debug(`AI daily usage update skipped: ${(err as Error).message}`);
    }
  }

  async assertProviderHealthy(provider: string): Promise<void> {
    if (this.redis) {
      try {
        const openUntil = Number(await this.redis.get(`ai:circuit:${provider}:open`));
        if (openUntil > Date.now()) {
          throw new ServiceUnavailableException(`${provider} is temporarily cooling down after repeated failures.`);
        }
        return;
      } catch (err) {
        if (err instanceof ServiceUnavailableException) throw err;
        // Redis unavailable: use the local breaker below.
      }
    }
    const open = this.local.get(`ai:circuit:${provider}:open`);
    if (open && open.resetAt > Date.now()) {
      throw new ServiceUnavailableException(`${provider} is temporarily cooling down after repeated failures.`);
    }
  }

  async recordFailure(provider: string): Promise<void> {
    const key = `ai:circuit:${provider}:failures`;
    const count = (await this.increment(key, Math.ceil(this.config.circuitOpenMs / 1000))) ?? 0;
    if (count >= this.config.circuitFailures) {
      if (this.redis) {
        try {
          await this.redis.set(`ai:circuit:${provider}:open`, String(Date.now() + this.config.circuitOpenMs), 'EX', Math.ceil(this.config.circuitOpenMs / 1000));
        } catch {
          this.local.set(`ai:circuit:${provider}:open`, {
            count: 1,
            resetAt: Date.now() + this.config.circuitOpenMs,
          });
        }
      } else {
        this.local.set(`ai:circuit:${provider}:open`, {
          count: 1,
          resetAt: Date.now() + this.config.circuitOpenMs,
        });
      }
      this.logger.warn(`AI circuit opened for ${provider} after ${count} failures`);
    }
  }

  async recordSuccess(provider: string): Promise<void> {
    if (!this.redis) return;
    try {
      await this.redis.del(`ai:circuit:${provider}:failures`, `ai:circuit:${provider}:open`);
    } catch {
      // Best effort only.
    }
  }

  async getStatus(userId?: string) {
    return {
      config: this.getConfig(),
      usage: userId ? await this.today(userId) : null,
    };
  }
}
