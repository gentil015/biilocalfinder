import { AiProviderAdapter, AiMessage } from '../ai.types';
import { postJson } from './http-json.util';

export class GeminiProvider implements AiProviderAdapter {
  name = 'gemini' as const;
  constructor(private readonly apiKey: string | undefined, private readonly defaultModel: string) {}
  isConfigured() { return !!this.apiKey; }
  async generate(input: { model: string; messages: AiMessage[]; temperature?: number; maxTokens?: number; responseFormat?: 'text' | 'json' }) {
    const system = input.messages.filter(m => m.role === 'system').map(m => m.content).join('\n\n');
    const contents = input.messages.filter(m => m.role !== 'system').map(m => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] }));
    const model = input.model || this.defaultModel;
    const json = input.responseFormat === 'json';
    // Gemini 3 models spend part of the token budget on internal "thinking".
    // For structured JSON tasks that silently truncates the answer, the JSON
    // fails to parse and the gateway has to fall back to Groq. Keep a safe
    // output budget and use the low thinking level so the JSON always fits.
    const isGemini3 = /^gemini-3/i.test(model);
    const res = await postJson(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': this.apiKey! },
      body: JSON.stringify({
        ...(system ? { systemInstruction: { parts: [{ text: system }] } } : {}),
        contents,
        generationConfig: {
          temperature: input.temperature ?? 0.2,
          maxOutputTokens: Math.max(input.maxTokens ?? 800, 2048),
          ...(json ? { responseMimeType: 'application/json' } : {}),
          ...(json && isGemini3 ? { thinkingConfig: { thinkingLevel: 'low' } } : {}),
        },
      }),
    });
    if (!res.ok) throw new Error(`AI provider gemini failed (${res.status}): ${String(res.raw).slice(0, 200)}`);
    const text = (res.json?.candidates?.[0]?.content?.parts ?? []).map((p: any) => p?.text || '').join('');
    if (!text) throw new Error('AI provider gemini returned empty response');
    return { text, model };
  }
}
