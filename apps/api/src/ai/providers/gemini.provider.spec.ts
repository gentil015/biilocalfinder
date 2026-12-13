import { GeminiProvider } from './gemini.provider';
import { AiAdapterGenerateInput } from '../ai.types';

function input(overrides: Partial<AiAdapterGenerateInput> = {}): AiAdapterGenerateInput {
  return {
    model: 'gemini-3-flash-preview',
    messages: [{ role: 'user', content: 'hello' }],
    responseFormat: 'json',
    maxTokens: 700,
    ...overrides,
  } as AiAdapterGenerateInput;
}

function body(provider: GeminiProvider, model: string, overrides: Partial<AiAdapterGenerateInput> = {}) {
  return (provider as any).body(input(overrides), model);
}

describe('GeminiProvider request body', () => {
  const provider = new GeminiProvider('key', 'gemini-3-flash-preview');

  it('uses minimal thinking for Gemini 3 Flash to keep short answers fast', () => {
    const b = body(provider, 'gemini-3-flash-preview');
    expect(b.generationConfig.thinkingConfig).toEqual({ thinkingLevel: 'minimal' });
  });

  it('uses low thinking for Gemini 3 Pro', () => {
    const b = body(provider, 'gemini-3-pro-preview');
    expect(b.generationConfig.thinkingConfig).toEqual({ thinkingLevel: 'low' });
  });

  it('disables thinking for Gemini 2.5 Flash', () => {
    const b = body(provider, 'gemini-2.5-flash');
    expect(b.generationConfig.thinkingConfig).toEqual({ thinkingBudget: 0 });
  });

  it('lets GEMINI_THINKING_LEVEL override the Gemini 3 level', () => {
    const previous = process.env.GEMINI_THINKING_LEVEL;
    process.env.GEMINI_THINKING_LEVEL = 'Low';
    try {
      const b = body(provider, 'gemini-3-flash-preview');
      expect(b.generationConfig.thinkingConfig).toEqual({ thinkingLevel: 'low' });
    } finally {
      if (previous === undefined) delete process.env.GEMINI_THINKING_LEVEL;
      else process.env.GEMINI_THINKING_LEVEL = previous;
    }
  });

  it('keeps a safe output floor so JSON answers are not truncated', () => {
    const b = body(provider, 'gemini-3-flash-preview', { maxTokens: 200 });
    expect(b.generationConfig.maxOutputTokens).toBeGreaterThanOrEqual(2048);
  });

  it('passes the system prompt and non-system turns through unchanged', () => {
    const b = body(provider, 'gemini-3-flash-preview', {
      messages: [
        { role: 'system', content: 'system rules' },
        { role: 'user', content: 'question' },
        { role: 'assistant', content: 'answer' },
      ],
    });
    expect(b.systemInstruction).toEqual({ parts: [{ text: 'system rules' }] });
    expect(b.contents.map((c: any) => c.role)).toEqual(['user', 'model']);
  });
});
