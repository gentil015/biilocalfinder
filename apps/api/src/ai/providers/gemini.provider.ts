import { AiAdapterGenerateInput, AiProviderAdapter } from '../ai.types';
import { linkedSignal, postJson, readSseData } from './http-json.util';

const BASE = 'https://generativelanguage.googleapis.com/v1beta/models';

export class GeminiProvider implements AiProviderAdapter {
  name = 'gemini' as const;
  constructor(private readonly apiKey: string | undefined, private readonly defaultModel: string) {}
  isConfigured() { return !!this.apiKey; }

  private body(input: AiAdapterGenerateInput, model: string) {
    const system = input.messages.filter(m => m.role === 'system').map(m => m.content).join('\n\n');
    const contents = input.messages
      .filter(m => m.role !== 'system')
      .map(m => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] }));
    const json = input.responseFormat === 'json';
    // Gemini 3 "thinking" is on by default and accounted for in the output
    // budget. Leaving it at the default made first-token latency and cost
    // several times higher for short chat/search answers. Flash models support
    // the lowest level ("minimal"); Pro keeps "low". Both are overridable with
    // GEMINI_THINKING_LEVEL for deployments that need deeper reasoning.
    const isGemini3 = /^gemini-3/i.test(model);
    const isGemini25Flash = /^gemini-2\.5.*flash/i.test(model);
    const thinkingConfig = (() => {
      if (isGemini3) {
        const preferred = /flash/i.test(model) ? 'minimal' : 'low';
        const level = (process.env.GEMINI_THINKING_LEVEL || preferred).trim().toLowerCase();
        return { thinkingLevel: level };
      }
      // Gemini 2.5 Flash can disable thinking entirely; these are short,
      // structured answers where reasoning adds latency without value.
      if (isGemini25Flash) {
        const raw = process.env.GEMINI_THINKING_BUDGET;
        const budget = raw != null && raw.trim() !== '' ? Number(raw) : 0;
        return Number.isFinite(budget) ? { thinkingBudget: budget } : { thinkingBudget: 0 };
      }
      return undefined;
    })();
    return {
      ...(system ? { systemInstruction: { parts: [{ text: system }] } } : {}),
      contents,
      generationConfig: {
        temperature: input.temperature ?? 0.2,
        maxOutputTokens: Math.max(input.maxTokens ?? 800, 2048),
        ...(json ? { responseMimeType: 'application/json' } : {}),
        ...(thinkingConfig ? { thinkingConfig } : {}),
      },
    };
  }

  async generate(input: AiAdapterGenerateInput) {
    const model = input.model || this.defaultModel;
    const res = await postJson(
      `${BASE}/${model}:generateContent`,
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-goog-api-key': this.apiKey! },
        body: JSON.stringify(this.body(input, model)),
      },
      input.timeoutMs ?? 20000,
      input.signal,
    );
    if (!res.ok) throw new Error(`AI provider gemini failed (${res.status}): ${String(res.raw).slice(0, 200)}`);
    const text = (res.json?.candidates?.[0]?.content?.parts ?? [])
      .filter((p: any) => !p?.thought)
      .map((p: any) => p?.text || '')
      .join('');
    if (!text) throw new Error('AI provider gemini returned empty response');
    return { text, model };
  }

  async *stream(input: AiAdapterGenerateInput): AsyncGenerator<{ delta: string }, { text: string; model: string }, void> {
    const model = input.model || this.defaultModel;
    const linked = linkedSignal(input.timeoutMs ?? 20000, input.signal);
    let full = '';
    try {
      const res = await fetch(`${BASE}/${model}:streamGenerateContent?alt=sse`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-goog-api-key': this.apiKey! },
        body: JSON.stringify(this.body(input, model)),
        signal: linked.signal,
      });
      if (!res.ok) {
        const raw = await res.text().catch(() => '');
        throw new Error(`AI provider gemini failed (${res.status}): ${raw.slice(0, 200)}`);
      }
      for await (const data of readSseData(res)) {
        if (!data || data === '[DONE]') continue;
        let parsed: any;
        try { parsed = JSON.parse(data); } catch { continue; }
        const delta = (parsed?.candidates?.[0]?.content?.parts ?? [])
          .filter((p: any) => !p?.thought)
          .map((p: any) => p?.text || '')
          .join('');
        if (delta) {
          full += delta;
          yield { delta };
        }
      }
    } finally {
      linked.clear();
    }
    if (!full) throw new Error('AI provider gemini returned empty response');
    return { text: full, model };
  }
}
