import { loadAIConfig } from '../../../src/services/ai/config';

// Prevent loadAIConfig from reading the developer's real .env file
jest.mock('dotenv', () => ({ config: jest.fn() }));

const ENV_NAMES = ['AI_PROVIDER', 'AI_API_KEY', 'AI_MODEL'];

describe('loadAIConfig', () => {
  beforeEach(() => {
    ENV_NAMES.forEach(name => delete process.env[name]);
  });

  it('returns undefined when no API key is set', () => {
    expect(loadAIConfig()).toBeUndefined();
    process.env.AI_API_KEY = '   ';
    expect(loadAIConfig()).toBeUndefined();
  });

  it('defaults to google and its default model', () => {
    process.env.AI_API_KEY = 'key';
    expect(loadAIConfig()).toEqual({ provider: 'google', apiKey: 'key', model: 'gemini-3.1-pro' });
  });

  it.each([
    ['anthropic', 'claude-sonnet-5-5'],
    ['openai', 'gpt-5'],
  ])('selects %s with its default model', (provider, model) => {
    process.env.AI_API_KEY = 'key';
    process.env.AI_PROVIDER = provider;
    expect(loadAIConfig()).toEqual({ provider, apiKey: 'key', model });
  });

  it('normalizes the provider name and honors AI_MODEL', () => {
    process.env.AI_API_KEY = 'key';
    process.env.AI_PROVIDER = ' OpenAI ';
    process.env.AI_MODEL = 'gpt-5-mini';
    expect(loadAIConfig()).toEqual({ provider: 'openai', apiKey: 'key', model: 'gpt-5-mini' });
  });

  it('rejects unsupported providers', () => {
    process.env.AI_API_KEY = 'key';
    process.env.AI_PROVIDER = 'mystery';
    expect(() => loadAIConfig()).toThrow(/Unsupported AI provider: mystery/);
  });
});
