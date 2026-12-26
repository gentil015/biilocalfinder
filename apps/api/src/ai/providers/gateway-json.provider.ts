import { AiGatewayService } from '../ai.gateway.service';
import { AiTask } from '../ai.types';
import { extractJsonObject } from './http-json.util';

export async function gatewayJson<T>(gateway: AiGatewayService, opts: { task: AiTask; feature: string; system: string; user: string; userId?: string; temperature?: number; maxTokens?: number; timeoutMs?: number; totalTimeoutMs?: number; }): Promise<T> {
  const out = await gateway.generate({
    task: opts.task,
    feature: opts.feature,
    userId: opts.userId,
    temperature: opts.temperature ?? 0.2,
    maxTokens: opts.maxTokens ?? 900,
    responseFormat: 'json',
    // timeoutMs limits each provider; totalTimeoutMs limits them all together.
    timeoutMs: opts.timeoutMs,
    signal: opts.totalTimeoutMs ? AbortSignal.timeout(opts.totalTimeoutMs) : undefined,
    messages: [
      { role: 'system', content: opts.system },
      { role: 'user', content: opts.user },
    ],
  });
  return extractJsonObject(out.text) as T;
}
