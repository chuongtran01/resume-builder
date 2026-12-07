/**
 * Unit tests for Gemini configuration management.
 */

import * as fs from 'fs-extra';
import * as path from 'path';
import * as os from 'os';
import {
  loadAIConfig,
  validateAPIKey,
  type AIConfig,
} from '../../../src/services/ai/config';

// Prevent loadAIConfig from reading the developer's real .env file
jest.mock('dotenv', () => ({ config: jest.fn(() => ({ parsed: {} })) }));

const ENV_NAMES = [
  'AI_PROVIDER',
  'AI_API_KEY',
  'AI_MODEL',
  'AI_TEMPERATURE',
  'AI_TIMEOUT',
  'AI_MAX_RETRIES',
  'GEMINI_API_KEY',
  'GEMINI_MODEL',
  'GEMINI_TEMPERATURE',
  'GEMINI_TIMEOUT',
  'GEMINI_MAX_RETRIES',
];

describe('AI Configuration Management', () => {
  let tempDir: string;
  let configPath: string;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gemini-config-test-'));
    configPath = path.join(tempDir, 'gemini.config.json');

    for (const name of ENV_NAMES) {
      delete process.env[name];
    }
  });

  afterEach(() => {
    if (fs.existsSync(tempDir)) {
      fs.removeSync(tempDir);
    }
  });

  describe('loadAIConfig', () => {
    it('returns undefined when no configuration sources are available', async () => {
      const config = await loadAIConfig({
        loadFromEnv: false,
        loadFromFile: false,
      });

      expect(config).toBeUndefined();
    });

    it('loads configuration from environment variables', async () => {
      process.env.GEMINI_API_KEY = 'test-api-key-123';
      process.env.GEMINI_MODEL = 'gemini-3.5-flash';
      process.env.GEMINI_TEMPERATURE = '0.8';

      const config = await loadAIConfig({
        loadFromFile: false,
      });

      expect(config?.apiKey).toBe('test-api-key-123');
      expect(config?.model).toBe('gemini-3.5-flash');
      expect(config?.temperature).toBe(0.8);
    });

    it('accepts gemini-3.5-flash from environment variables', async () => {
      process.env.GEMINI_API_KEY = 'test-api-key-123';
      process.env.GEMINI_MODEL = 'gemini-3.5-flash';

      const config = await loadAIConfig({
        loadFromFile: false,
      });

      expect(config?.model).toBe('gemini-3.5-flash');
    });

    it('loads configuration from a flat JSON file', async () => {
      const configContent: AIConfig = {
        provider: 'google',
        apiKey: 'file-api-key-456',
        model: 'gemini-3.5-flash',
        temperature: 0.6,
      };

      await fs.writeJSON(configPath, configContent);

      const config = await loadAIConfig({
        configPath,
        loadFromEnv: false,
      });

      expect(config?.apiKey).toBe('file-api-key-456');
      expect(config?.model).toBe('gemini-3.5-flash');
      expect(config?.temperature).toBe(0.6);
    });

    it('loads configuration from a legacy nested JSON file', async () => {
      await fs.writeJSON(configPath, {
        gemini: {
          apiKey: 'nested-api-key',
          model: 'gemini-3.1-pro',
        },
      });

      const config = await loadAIConfig({
        configPath,
        loadFromEnv: false,
      });

      expect(config?.apiKey).toBe('nested-api-key');
      expect(config?.model).toBe('gemini-3.1-pro');
    });

    it('resolves environment variable references in config files', async () => {
      process.env.GEMINI_API_KEY = 'env-resolved-key';

      await fs.writeJSON(configPath, {
        apiKey: '${GEMINI_API_KEY}',
        model: 'gemini-3.5-flash',
      });

      const config = await loadAIConfig({
        configPath,
        loadFromEnv: false,
      });

      expect(config?.apiKey).toBe('env-resolved-key');
    });

    it('throws if an environment variable reference is not set', async () => {
      await fs.writeJSON(configPath, {
        apiKey: '${MISSING_VAR}',
        model: 'gemini-3.5-flash',
      });

      await expect(
        loadAIConfig({
          configPath,
          loadFromEnv: false,
        })
      ).rejects.toThrow(/Environment variable.*MISSING_VAR/);
    });

    it('merges environment and file config with file taking precedence', async () => {
      process.env.GEMINI_API_KEY = 'env-key';
      process.env.GEMINI_MODEL = 'gemini-3.5-flash';

      await fs.writeJSON(configPath, {
        apiKey: 'file-key',
        model: 'gemini-3.1-pro',
        temperature: 0.9,
      });

      const config = await loadAIConfig({ configPath });

      expect(config?.apiKey).toBe('file-key');
      expect(config?.model).toBe('gemini-3.1-pro');
      expect(config?.temperature).toBe(0.9);
    });

    it('rejects unsupported providers', async () => {
      process.env.AI_PROVIDER = 'mystery';
      process.env.AI_API_KEY = 'test-key';

      await expect(loadAIConfig({ loadFromFile: false })).rejects.toThrow(
        /Unsupported AI provider: mystery/
      );
    });

    it('validates the API key is required', async () => {
      await fs.writeJSON(configPath, {
        model: 'gemini-3.5-flash',
      });

      await expect(
        loadAIConfig({
          configPath,
          loadFromEnv: false,
        })
      ).rejects.toThrow(/AI API key is required/);
    });

    it('validates temperature range', async () => {
      await fs.writeJSON(configPath, {
        apiKey: 'test-key',
        model: 'gemini-3.5-flash',
        temperature: 1.5,
      });

      await expect(
        loadAIConfig({
          configPath,
          loadFromEnv: false,
        })
      ).rejects.toThrow(/temperature must be a number between 0 and 1/);
    });

    it('handles missing config files gracefully', async () => {
      const config = await loadAIConfig({
        configPath: path.join(tempDir, 'nonexistent.json'),
        loadFromEnv: false,
      });

      expect(config).toBeUndefined();
    });

    it('handles invalid JSON in config files gracefully', async () => {
      await fs.writeFile(configPath, 'invalid json content');

      const config = await loadAIConfig({
        configPath,
        loadFromEnv: false,
      });

      expect(config).toBeUndefined();
    });

    it('skips validation when validate is false', async () => {
      await fs.writeJSON(configPath, {
        model: 'invalid-model',
      });

      const config = await loadAIConfig({
        configPath,
        loadFromEnv: false,
        validate: false,
      });

      expect(config?.model).toBe('invalid-model');
    });

    it('uses the provider default model when none is set', async () => {
      process.env.GEMINI_API_KEY = 'test-key';
      process.env.GEMINI_TEMPERATURE = '0.75';
      process.env.GEMINI_TIMEOUT = '45000';
      process.env.GEMINI_MAX_RETRIES = '5';

      const config = await loadAIConfig({
        loadFromFile: false,
      });

      expect(config?.model).toBe('gemini-3.1-pro');
      expect(config?.temperature).toBe(0.75);
      expect(config?.timeout).toBe(45000);
      expect(config?.maxRetries).toBe(5);
    });

    it('ignores invalid numeric environment variables', async () => {
      process.env.GEMINI_API_KEY = 'test-key';
      process.env.GEMINI_TEMPERATURE = 'invalid';
      process.env.GEMINI_TIMEOUT = '0';

      const config = await loadAIConfig({
        loadFromFile: false,
      });

      expect(config?.temperature).toBeUndefined();
      expect(config?.timeout).toBeUndefined();
    });
  });

  describe('validateAPIKey', () => {
    it('validates API key format', () => {
      expect(validateAPIKey('valid-api-key-12345')).toBe(true);
      expect(validateAPIKey('')).toBe(false);
      expect(validateAPIKey('short')).toBe(false);
    });
  });

  describe('providers and environment variables', () => {
    it('defaults to the google provider', async () => {
      process.env.AI_API_KEY = 'key';

      const config = await loadAIConfig({ loadFromFile: false });

      expect(config?.provider).toBe('google');
      expect(config?.model).toBe('gemini-3.1-pro');
    });

    it('selects anthropic with its default model', async () => {
      process.env.AI_PROVIDER = 'anthropic';
      process.env.AI_API_KEY = 'key';

      const config = await loadAIConfig({ loadFromFile: false });

      expect(config?.provider).toBe('anthropic');
      expect(config?.model).toBe('claude-sonnet-5-5');
    });

    it('reads the generic AI_* variables', async () => {
      process.env.AI_PROVIDER = 'Anthropic';
      process.env.AI_API_KEY = 'key';
      process.env.AI_MODEL = 'claude-haiku-5-5';
      process.env.AI_TEMPERATURE = '0.2';
      process.env.AI_TIMEOUT = '60000';
      process.env.AI_MAX_RETRIES = '4';

      const config = await loadAIConfig({ loadFromFile: false });

      expect(config).toEqual({
        provider: 'anthropic',
        apiKey: 'key',
        model: 'claude-haiku-5-5',
        temperature: 0.2,
        timeout: 60000,
        maxRetries: 4,
      });
    });

    it('still honors legacy GEMINI_* variables for google', async () => {
      process.env.GEMINI_API_KEY = 'legacy-key';
      process.env.GEMINI_MODEL = 'gemini-3.5-flash';
      process.env.GEMINI_TIMEOUT = '1234';

      const config = await loadAIConfig({ loadFromFile: false });

      expect(config?.provider).toBe('google');
      expect(config?.apiKey).toBe('legacy-key');
      expect(config?.model).toBe('gemini-3.5-flash');
      expect(config?.timeout).toBe(1234);
    });

    it('prefers AI_* over legacy GEMINI_* variables', async () => {
      process.env.AI_API_KEY = 'new-key';
      process.env.GEMINI_API_KEY = 'legacy-key';

      const config = await loadAIConfig({ loadFromFile: false });

      expect(config?.apiKey).toBe('new-key');
    });

    it('ignores legacy GEMINI_* variables for other providers', async () => {
      process.env.AI_PROVIDER = 'anthropic';
      process.env.GEMINI_API_KEY = 'legacy-key';
      process.env.GEMINI_MODEL = 'gemini-3.5-flash';

      const config = await loadAIConfig({ loadFromFile: false, validate: false });

      expect(config).toBeUndefined();
    });

    it('lets the config file switch provider and drops the env model', async () => {
      process.env.AI_API_KEY = 'env-key';
      process.env.AI_MODEL = 'gemini-3.5-flash';
      await fs.writeJSON(configPath, { provider: 'anthropic' });

      const config = await loadAIConfig({ configPath });

      expect(config?.provider).toBe('anthropic');
      expect(config?.apiKey).toBe('env-key');
      expect(config?.model).toBe('claude-sonnet-5-5');
    });
  });
});
