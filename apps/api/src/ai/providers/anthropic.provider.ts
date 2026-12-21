import { AiAdapterGenerateInput, AiProviderAdapter, ToolCall } from '../ai.types';
import { postJson } from './http-json.util';

export class AnthropicProvider implements AiProviderAdapter {
  name = 'anthropic' as const;
  constructor(private readonly apiKey: string | undefined, private readonly defaultModel: string) {}
  isConfigured() { return !!this.apiKey; }

  private body(input: AiAdapterGenerateInput) {
    const system = input.messages.filter((m) => m.role === 'system').map((m) => m.content).join('\n\n');
    const messages = input.messages
      .filter((m) => m.role !== 'system')
      .map((m) => {
        if (m.role === 'tool') {
          return {
            role: 'user',
            content: [
              {
                type: 'tool_result',
                tool_use_id: m.toolCallId || m.name || 'tool',
                content: m.content,
              },
            ],
          };
        }
        const blocks: any[] = [];
        if (m.content) blocks.push({ type: 'text', text: m.content });
        for (const call of m.toolCalls ?? []) {
          blocks.push({ type: 'tool_use', id: call.id, name: call.name, input: call.arguments });
        }
        return { role: m.role, content: blocks.length ? blocks : [{ type: 'text', text: '' }] };
      });
    return {
      model: input.model || this.defaultModel,
      max_tokens: input.maxTokens ?? 800,
      temperature: input.temperature ?? 0.2,
      ...(system ? { system } : {}),
      messages,
      ...(input.tools?.length
        ? {
            tools: input.tools.map((tool) => ({
              name: tool.name,
              description: tool.description,
              input_schema: tool.parameters,
            })),
          }
        : {}),
    };
  }

  async generate(input: AiAdapterGenerateInput) {
    const res = await postJson(
      'https://api.anthropic.com/v1/messages',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-api-key': this.apiKey!, 'anthropic-version': '2023-06-01' },
        body: JSON.stringify(this.body(input)),
      },
      input.timeoutMs ?? 20000,
      input.signal,
    );
    if (!res.ok) throw new Error(`AI provider anthropic failed (${res.status}): ${String(res.raw).slice(0, 200)}`);
    const blocks: any[] = res.json?.content ?? [];
    const text = blocks.filter((b) => b?.type === 'text').map((b) => b.text).join('');
    const toolCalls: ToolCall[] = blocks
      .filter((b) => b?.type === 'tool_use' && b?.name)
      .map((b, index) => ({
        id: typeof b.id === 'string' && b.id ? b.id : `anthropic-${index}-${b.name}`,
        name: String(b.name),
        arguments: b.input && typeof b.input === 'object' && !Array.isArray(b.input) ? (b.input as Record<string, unknown>) : {},
      }));
    if (!text && toolCalls.length === 0) throw new Error('AI provider anthropic returned empty response');
    return {
      text,
      model: res.json?.model || input.model || this.defaultModel,
      inputTokens: res.json?.usage?.input_tokens,
      outputTokens: res.json?.usage?.output_tokens,
      toolCalls,
    };
  }
}
