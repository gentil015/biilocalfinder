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
  role: 'system' | 'user' | 'assistant';
  content: string;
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
  /** Diagnostics only; never rendered to the user. */
  timings?: AiGenerateTimings;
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
  timeoutMs?: number;
  signal?: AbortSignal;
}

export interface AiProviderAdapter {
  name: AiProvider;
  isConfigured(): boolean;
  generate(
    input: AiAdapterGenerateInput,
  ): Promise<{ text: string; model: string; inputTokens?: number; outputTokens?: number }>;
  /**
   * Optional token stream. Providers that cannot stream simply omit this and
   * the gateway falls back to a single full-text delta from `generate`.
   */
  stream?(
    input: AiAdapterGenerateInput,
  ): AsyncGenerator<{ delta: string }, { text: string; model: string }, void>;
}
