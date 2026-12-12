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
}

export interface AiGenerateResult {
  text: string;
  provider: AiProvider;
  model: string;
  latencyMs: number;
  fallbackUsed: boolean;
}

export interface AiProviderAdapter {
  name: AiProvider;
  isConfigured(): boolean;
  generate(input: {
    model: string;
    messages: AiMessage[];
    temperature?: number;
    maxTokens?: number;
    responseFormat?: 'text' | 'json';
  }): Promise<{ text: string; model: string; inputTokens?: number; outputTokens?: number }>; }
