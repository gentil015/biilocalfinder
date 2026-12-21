import { AiAdapterGenerateInput, AiProviderAdapter, ToolCall } from '../ai.types';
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
      .map((m) => {
        if (m.role === 'tool') {
          return {
            role: 'user',
            parts: [{ functionResponse: { name: m.name || m.toolCallId || 'tool', response: { result: m.content } } }],
          };
        }
        const parts: any[] = [];
        if (m.content) parts.push({ text: m.content });
        for (const call of m.toolCalls ?? []) {
          parts.push({ functionCall: { name: call.name, args: call.arguments } });
        }
        return { role: m.role === 'assistant' ? 'model' : 'user', parts: parts.length ? parts : [{ text: '' }] };
      });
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
      ...(input.tools?.length
        ? {
            tools: [
              {
                functionDeclarations: input.tools.map((tool) => ({
                  name: tool.name,
                  description: tool.description,
                  parameters: tool.parameters,
                })),
              },
            ],
          }
        : {}),
    };
  }

  private toolCallFromPart(part: any, index: number): ToolCall | null {
    const call = part?.functionCall;
    if (!call?.name) return null;
    const args = call.args && typeof call.args === 'object' ? call.args : {};
    return {
      id: typeof call.id === 'string' && call.id ? call.id : `gemini-${index}-${call.name}`,
      name: String(call.name),
      arguments: args as Record<string, unknown>,
    };
  }

  private toolCalls(parts: any[] | undefined): ToolCall[] {
    return (parts ?? [])
      .map((part, index) => this.toolCallFromPart(part, index))
      .filter((call): call is ToolCall => call !== null);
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
    const parts = res.json?.candidates?.[0]?.content?.parts ?? [];
    const text = parts
      .filter((p: any) => !p?.thought)
      .map((p: any) => p?.text || '')
      .join('');
    const toolCalls = this.toolCalls(parts);
    if (!text && toolCalls.length === 0) throw new Error('AI provider gemini returned empty response');
    return { text, model, toolCalls };
  }

  async *stream(input: AiAdapterGenerateInput): AsyncGenerator<
    { delta: string },
    { text: string; model: string; toolCalls: ToolCall[] },
    void
  > {
    const model = input.model || this.defaultModel;
    const linked = linkedSignal(input.timeoutMs ?? 20000, input.signal);
    let full = '';
    const calls = new Map<number, { id?: string; name: string; args: string; parsed?: Record<string, unknown> }>();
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
        const parts: any[] = parsed?.candidates?.[0]?.content?.parts ?? [];
        const delta = parts
          .filter((p: any) => !p?.thought)
          .map((p: any) => p?.text || '')
          .join('');
        if (delta) {
          full += delta;
          yield { delta };
        }
        parts.forEach((part, index) => {
          const call = part?.functionCall;
          if (!call?.name) return;
          const existing = calls.get(index) ?? { name: String(call.name), args: '' };
          if (typeof call.name === 'string') existing.name = call.name;
          if (typeof call.id === 'string' && call.id) existing.id = call.id;
          if (call.args && typeof call.args === 'object') existing.parsed = call.args as Record<string, unknown>;
          else if (typeof call.args === 'string') existing.args += call.args;
          calls.set(index, existing);
        });
      }
    } finally {
      linked.clear();
    }
    const toolCalls: ToolCall[] = [];
    for (const [index, call] of calls.entries()) {
      let args = call.parsed;
      if (!args && call.args.trim()) {
        try {
          const parsedArgs = JSON.parse(call.args);
          args = parsedArgs && typeof parsedArgs === 'object' && !Array.isArray(parsedArgs) ? parsedArgs : undefined;
        } catch {
          throw new Error(`AI provider gemini returned invalid tool arguments`);
        }
      }
      toolCalls.push({ id: call.id || `gemini-${index}-${call.name}`, name: call.name, arguments: args ?? {} });
    }
    if (!full && toolCalls.length === 0) throw new Error('AI provider gemini returned empty response');
    return { text: full, model, toolCalls };
  }
}
