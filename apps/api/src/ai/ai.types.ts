export type AiTask =
  | 'assistant_chat'
  | 'search_parse'
  | 'request_assist'
  | 'booking_assist'
  | 'provider_description'
  | 'provider_profile_tips'
  | 'provider_reply'
  | 'quote_draft'
  | 'business_insights'
  | 'translation'
  | 'support_answer';

export type AiProvider = 'groq' | 'gemini' | 'anthropic' | 'openai' | 'mock';

export interface AiMessage {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: string;
  /** Present on an assistant turn that requested tools (multi-step loop). */
  toolCalls?: ToolCall[];
  /** Present on a tool-result turn so providers can pair it with its call. */
  toolCallId?: string;
  /** Tool name, used by providers that key function results by name. */
  name?: string;
}

/** Provider-agnostic tool declaration (JSON Schema for the arguments). */
export interface ToolDefinition {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
}

/** Normalized tool call returned by any provider. Arguments are already parsed. */
export interface ToolCall {
  id: string;
  name: string;
  arguments: Record<string, unknown>;
}

export interface AiGenerateInput {
  task: AiTask;
  feature: string;
  userId?: string;
  workspaceId?: string;
  messages: AiMessage[];
  temperature?: number;
  maxTokens?: number;
  responseFormat?: 'text' | 'json';
  /** Optional tool declarations. Only the orchestrator supplies these. */
  tools?: ToolDefinition[];
  /**
   * Hard ceiling for the provider HTTP call. The gateway picks a sensible
   * default per task, but a caller may lower it (e.g. short translations).
   */
  timeoutMs?: number;
  /** Aborted when the client disconnects or the user cancels. */
  signal?: AbortSignal;
}

export interface AiGenerateTimings {
  /** Time spent resolving runtime settings (cached after the first read). */
  settingsMs: number;
  /** Time spent inside the provider HTTP call(s). */
  providerMs: number;
  /** Time to first streamed token. Undefined for non-streaming calls. */
  firstTokenMs?: number;
  totalMs: number;
}

export interface AiGenerateResult {
  text: string;
  provider: AiProvider;
  model: string;
  latencyMs: number;
  fallbackUsed: boolean;
  /** Normalized tool calls, empty when the model did not request a tool. */
  toolCalls?: ToolCall[];
  /** Diagnostics only; never rendered to the user. */
  timings?: AiGenerateTimings;
  /** Token counts returned by the provider, when available. */
  inputTokens?: number;
  outputTokens?: number;
}

export type AiStreamEvent =
  | { type: 'delta'; delta: string }
  | { type: 'done'; result: AiGenerateResult }
  | { type: 'error'; message: string };

export interface AiAdapterGenerateInput {
  model: string;
  messages: AiMessage[];
  temperature?: number;
  maxTokens?: number;
  responseFormat?: 'text' | 'json';
  tools?: ToolDefinition[];
  timeoutMs?: number;
  signal?: AbortSignal;
}

export interface AiAdapterGenerateResult {
  text: string;
  model: string;
  inputTokens?: number;
  outputTokens?: number;
  toolCalls?: ToolCall[];
}

export interface AiProviderAdapter {
  name: AiProvider;
  isConfigured(): boolean;
  generate(input: AiAdapterGenerateInput): Promise<AiAdapterGenerateResult>;
  /**
   * Optional token stream. Providers that cannot stream simply omit this and
   * the gateway falls back to a single full-text delta from `generate`.
   */
  stream?(
    input: AiAdapterGenerateInput,
  ): AsyncGenerator<
    { delta: string },
    { text: string; model: string; toolCalls?: ToolCall[]; inputTokens?: number; outputTokens?: number },
    void
  >;
}
