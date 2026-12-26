import { AiAdapterGenerateInput, AiProviderAdapter, ToolCall } from '../ai.types';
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

  private messages(input: AiAdapterGenerateInput) {
    const hasToolFields = input.messages.some((m) => m.role === 'tool' || m.toolCalls?.length);
    if (!hasToolFields) return input.messages;
    return input.messages.map((m) => {
      if (m.role === 'tool') {
        return { role: 'tool', tool_call_id: m.toolCallId || m.name || 'tool', content: m.content };
      }
      if (m.toolCalls?.length) {
        return {
          role: 'assistant',
          content: m.content || null,
          tool_calls: m.toolCalls.map((call) => ({
            id: call.id,
            type: 'function',
            function: { name: call.name, arguments: JSON.stringify(call.arguments) },
          })),
        };
      }
      return { role: m.role, content: m.content };
    });
  }

  private body(input: AiAdapterGenerateInput, model: string, stream: boolean) {
    const resolved = input.model || this.defaultModel || model;
    // Groq's gpt-oss models spend hidden reasoning tokens from the same output
    // budget. With a small cap the JSON is cut off and Groq answers 400
    // "json_validate_failed", so keep reasoning low and leave room to finish.
    const groqReasoning = this.name === 'groq' && /gpt-oss/i.test(resolved);
    return JSON.stringify({
      model: resolved,
      messages: this.messages(input),
      temperature: input.temperature ?? 0.2,
      max_tokens: groqReasoning ? Math.max(input.maxTokens ?? 800, 2048) : input.maxTokens ?? 800,
      ...(groqReasoning ? { reasoning_effort: 'low' } : {}),
      ...(stream ? { stream: true } : {}),
      ...(input.responseFormat === 'json' ? { response_format: { type: 'json_object' } } : {}),
      ...(input.tools?.length
        ? {
            tools: input.tools.map((tool) => ({
              type: 'function',
              function: { name: tool.name, description: tool.description, parameters: tool.parameters },
            })),
          }
        : {}),
    });
  }

  private toolCalls(message: any): ToolCall[] {
    return (message?.tool_calls ?? [])
      .filter((call: any) => call?.function?.name)
      .map((call: any) => {
        const raw = call.function.arguments;
        let args: unknown = {};
        if (typeof raw === 'string' && raw.trim()) {
          try {
            args = JSON.parse(raw);
          } catch {
            throw new Error(`AI provider ${this.name} returned invalid tool arguments`);
          }
        } else if (raw && typeof raw === 'object') args = raw;
        if (!args || typeof args !== 'object' || Array.isArray(args)) {
          throw new Error(`AI provider ${this.name} returned invalid tool arguments`);
        }
        return {
          id: typeof call.id === 'string' && call.id ? call.id : `${this.name}-${call.function.name}`,
          name: String(call.function.name),
          arguments: args as Record<string, unknown>,
        };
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
    const message = res.json?.choices?.[0]?.message;
    const text = message?.content ?? '';
    const toolCalls = this.toolCalls(message);
    if (!text && toolCalls.length === 0) throw new Error(`AI provider ${this.name} returned empty response`);
    return {
      text,
      model: res.json?.model || model,
      inputTokens: res.json?.usage?.prompt_tokens,
      outputTokens: res.json?.usage?.completion_tokens,
      toolCalls,
    };
  }

  async *stream(input: AiAdapterGenerateInput): AsyncGenerator<
    { delta: string },
    { text: string; model: string; toolCalls: ToolCall[] },
    void
  > {
    const model = input.model || this.defaultModel;
    const linked = linkedSignal(input.timeoutMs ?? 20000, input.signal);
    let full = '';
    const calls = new Map<number, { id?: string; name: string; args: string }>();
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
        const choice = parsed?.choices?.[0];
        const delta = choice?.delta?.content;
        if (typeof delta === 'string' && delta) {
          full += delta;
          yield { delta };
        }
        for (const call of choice?.delta?.tool_calls ?? []) {
          const index = typeof call.index === 'number' ? call.index : 0;
          const existing = calls.get(index) ?? { name: '', args: '' };
          if (typeof call.id === 'string' && call.id) existing.id = call.id;
          if (typeof call.function?.name === 'string' && call.function.name) existing.name += call.function.name;
          if (typeof call.function?.arguments === 'string') existing.args += call.function.arguments;
          calls.set(index, existing);
        }
      }
    } finally {
      linked.clear();
    }
    const toolCalls: ToolCall[] = [];
    for (const [index, call] of calls.entries()) {
      if (!call.name) continue;
      if (!call.args.trim()) {
        toolCalls.push({ id: call.id || `${this.name}-${index}-${call.name}`, name: call.name, arguments: {} });
        continue;
      }
      let args: unknown;
      try {
        args = JSON.parse(call.args);
      } catch {
        throw new Error(`AI provider ${this.name} returned invalid tool arguments`);
      }
      if (!args || typeof args !== 'object' || Array.isArray(args)) {
        throw new Error(`AI provider ${this.name} returned invalid tool arguments`);
      }
      toolCalls.push({
        id: call.id || `${this.name}-${index}-${call.name}`,
        name: call.name,
        arguments: args as Record<string, unknown>,
      });
    }
    if (!full && toolCalls.length === 0) throw new Error(`AI provider ${this.name} returned empty response`);
    return { text: full, model, toolCalls };
  }
}
