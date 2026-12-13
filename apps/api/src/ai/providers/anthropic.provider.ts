import { AiAdapterGenerateInput, AiProviderAdapter } from '../ai.types';
import { postJson } from './http-json.util';

export class AnthropicProvider implements AiProviderAdapter {
  name = 'anthropic' as const;
  constructor(private readonly apiKey: string | undefined, private readonly defaultModel: string) {}
  isConfigured() { return !!this.apiKey; }
  async generate(input: AiAdapterGenerateInput) {
    const system = input.messages.filter(m => m.role === 'system').map(m => m.content).join('\n\n');
    const messages = input.messages.filter(m => m.role !== 'system').map(m => ({ role: m.role, content: m.content }));
    const model = input.model || this.defaultModel;
    const res = await postJson(
      'https://api.anthropic.com/v1/messages',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-api-key': this.apiKey!, 'anthropic-version': '2023-06-01' },
        body: JSON.stringify({ model, max_tokens: input.maxTokens ?? 800, temperature: input.temperature ?? 0.2, ...(system ? { system } : {}), messages }),
      },
      input.timeoutMs ?? 20000,
      input.signal,
    );
    if (!res.ok) throw new Error(`AI provider anthropic failed (${res.status}): ${String(res.raw).slice(0, 200)}`);
    const text = (res.json?.content ?? []).find((b: any) => b?.type === 'text')?.text ?? '';
    if (!text) throw new Error('AI provider anthropic returned empty response');
    return { text, model, inputTokens: res.json?.usage?.input_tokens, outputTokens: res.json?.usage?.output_tokens };
  }
}
