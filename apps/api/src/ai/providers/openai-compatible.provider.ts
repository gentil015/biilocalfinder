import { AiProviderAdapter, AiMessage } from '../ai.types';
import { postJson } from './http-json.util';

export class OpenAiCompatibleProvider implements AiProviderAdapter {
  constructor(
    public readonly name: 'groq' | 'openai',
    private readonly apiKey: string | undefined,
    private readonly baseUrl: string,
    private readonly defaultModel: string,
  ) {}
  isConfigured() { return !!this.apiKey; }
  async generate(input: { model: string; messages: AiMessage[]; temperature?: number; maxTokens?: number; responseFormat?: 'text' | 'json' }) {
    const res = await postJson(`${this.baseUrl.replace(/\/$/, '')}/chat/completions`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${this.apiKey}` },
      body: JSON.stringify({
        model: input.model || this.defaultModel,
        messages: input.messages,
        temperature: input.temperature ?? 0.2,
        max_tokens: input.maxTokens ?? 800,
        ...(input.responseFormat === 'json' ? { response_format: { type: 'json_object' } } : {}),
      }),
    });
    if (!res.ok) throw new Error(`AI provider ${this.name} failed (${res.status}): ${String(res.raw).slice(0, 200)}`);
    const text = res.json?.choices?.[0]?.message?.content ?? '';
    if (!text) throw new Error(`AI provider ${this.name} returned empty response`);
    return { text, model: res.json?.model || input.model || this.defaultModel, inputTokens: res.json?.usage?.prompt_tokens, outputTokens: res.json?.usage?.completion_tokens };
  }
}
