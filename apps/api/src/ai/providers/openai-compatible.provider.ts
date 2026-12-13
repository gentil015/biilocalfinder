import { AiAdapterGenerateInput, AiProviderAdapter } from '../ai.types';
import { linkedSignal, postJson, readSseData } from './http-json.util';

export class OpenAiCompatibleProvider implements AiProviderAdapter {
  constructor(
    public readonly name: 'groq' | 'openai',
    private readonly apiKey: string | undefined,
    private readonly baseUrl: string,
    private readonly defaultModel: string,
  ) {}
  isConfigured() { return !!this.apiKey; }

  private url() {
    return `${this.baseUrl.replace(/\/$/, '')}/chat/completions`;
  }

  private body(input: AiAdapterGenerateInput, model: string, stream: boolean) {
    return JSON.stringify({
      model: input.model || this.defaultModel || model,
      messages: input.messages,
      temperature: input.temperature ?? 0.2,
      max_tokens: input.maxTokens ?? 800,
      ...(stream ? { stream: true } : {}),
      ...(input.responseFormat === 'json' ? { response_format: { type: 'json_object' } } : {}),
    });
  }

  async generate(input: AiAdapterGenerateInput) {
    const model = input.model || this.defaultModel;
    const res = await postJson(
      this.url(),
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${this.apiKey}` },
        body: this.body(input, model, false),
      },
      input.timeoutMs ?? 20000,
      input.signal,
    );
    if (!res.ok) throw new Error(`AI provider ${this.name} failed (${res.status}): ${String(res.raw).slice(0, 200)}`);
    const text = res.json?.choices?.[0]?.message?.content ?? '';
    if (!text) throw new Error(`AI provider ${this.name} returned empty response`);
    return {
      text,
      model: res.json?.model || model,
      inputTokens: res.json?.usage?.prompt_tokens,
      outputTokens: res.json?.usage?.completion_tokens,
    };
  }

  async *stream(input: AiAdapterGenerateInput): AsyncGenerator<{ delta: string }, { text: string; model: string }, void> {
    const model = input.model || this.defaultModel;
    const linked = linkedSignal(input.timeoutMs ?? 20000, input.signal);
    let full = '';
    try {
      const res = await fetch(this.url(), {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${this.apiKey}` },
        body: this.body(input, model, true),
        signal: linked.signal,
      });
      if (!res.ok) {
        const raw = await res.text().catch(() => '');
        throw new Error(`AI provider ${this.name} failed (${res.status}): ${raw.slice(0, 200)}`);
      }
      for await (const data of readSseData(res)) {
        if (!data || data === '[DONE]') continue;
        let parsed: any;
        try { parsed = JSON.parse(data); } catch { continue; }
        const delta = parsed?.choices?.[0]?.delta?.content;
        if (typeof delta === 'string' && delta) {
          full += delta;
          yield { delta };
        }
      }
    } finally {
      linked.clear();
    }
    if (!full) throw new Error(`AI provider ${this.name} returned empty response`);
    return { text: full, model };
  }
}
