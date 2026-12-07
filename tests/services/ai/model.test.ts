/**
 * Unit tests for the provider model factory
 */

import { createModel } from '@services/ai/model';

describe('createModel', () => {
  const modelOf = (provider: 'google' | 'anthropic' | 'openai', model: string): { modelId: string; provider: string } =>
    createModel({ provider, apiKey: 'k', model }) as { modelId: string; provider: string };

  it('maps gemini-3.1-pro to the preview model id', () => {
    expect(modelOf('google', 'gemini-3.1-pro').modelId).toBe('gemini-3.1-pro-preview');
  });

  it('passes other google model ids through', () => {
    const model = modelOf('google', 'gemini-3.5-flash');
    expect(model.modelId).toBe('gemini-3.5-flash');
    expect(model.provider).toContain('google');
  });

  it('creates anthropic models', () => {
    const model = modelOf('anthropic', 'claude-sonnet-5-5');
    expect(model.modelId).toBe('claude-sonnet-5-5');
    expect(model.provider).toContain('anthropic');
  });

  it('creates openai models', () => {
    const model = modelOf('openai', 'gpt-5');
    expect(model.modelId).toBe('gpt-5');
    expect(model.provider).toContain('openai');
  });

  it('throws for unsupported providers', () => {
    expect(() =>
      createModel({ provider: 'mystery' as never, apiKey: 'k', model: 'x' })
    ).toThrow(/Unsupported AI provider/);
  });
});
