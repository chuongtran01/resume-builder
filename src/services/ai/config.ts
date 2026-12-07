/**
 * AI provider configuration.
 *
 * Loads provider, API key, model and request settings from .env (AI_*) and an
 * optional JSON config file. The legacy GEMINI_* variables still work when the
 * provider is Google.
 */

import * as fs from 'fs-extra';
import * as path from 'path';
import { config as loadDotenv } from 'dotenv';
import { logger } from '@utils/logger';

const envResult = loadDotenv();
const envVars = envResult.parsed || {};

/** Providers the CLI can talk to. Add one here and in `createModel`. */
export const SUPPORTED_PROVIDERS = ['google', 'anthropic'] as const;
export type AIProvider = (typeof SUPPORTED_PROVIDERS)[number];

export const DEFAULT_PROVIDER: AIProvider = 'google';

/** Model used when AI_MODEL is not set */
export const DEFAULT_MODELS: Record<AIProvider, string> = {
  google: 'gemini-3.1-pro',
  anthropic: 'claude-sonnet-5-5',
};

export interface AIConfig {
  /** Which provider to use */
  provider: AIProvider;
  /** API key for the provider */
  apiKey: string;
  /** Model id for the provider */
  model: string;
  /** Temperature (0-1) for creativity control */
  temperature?: number;
  /** Request timeout in milliseconds */
  timeout?: number;
  /** Retries after the first attempt */
  maxRetries?: number;
}

export interface ConfigValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

export interface ConfigLoadOptions {
  /** Config file path (optional - only used if loadFromFile is true, .env is preferred) */
  configPath?: string;
  /** Whether to load from .env file (default: true) */
  loadFromEnv?: boolean;
  /** Whether to load from JSON config file (default: false - use .env instead) */
  loadFromFile?: boolean;
  /** Whether to validate configuration (default: true) */
  validate?: boolean;
}

const ENV_VARS = {
  PROVIDER: 'AI_PROVIDER',
  API_KEY: 'AI_API_KEY',
  MODEL: 'AI_MODEL',
  TEMPERATURE: 'AI_TEMPERATURE',
  TIMEOUT: 'AI_TIMEOUT',
  MAX_RETRIES: 'AI_MAX_RETRIES',
} as const;

/** Pre-multi-provider names, honored only for the Google provider */
const LEGACY_ENV_VARS: Record<string, string> = {
  AI_API_KEY: 'GEMINI_API_KEY',
  AI_MODEL: 'GEMINI_MODEL',
  AI_TEMPERATURE: 'GEMINI_TEMPERATURE',
  AI_TIMEOUT: 'GEMINI_TIMEOUT',
  AI_MAX_RETRIES: 'GEMINI_MAX_RETRIES',
};

function getEnvVar(name: string): string | undefined {
  if (process.env[name] !== undefined) {
    return process.env[name];
  }
  return envVars[name];
}

function resolveEnvVar(value: string): string {
  const envMatch = value.match(/^\$\{([^}]+)\}$/);
  if (envMatch && envMatch[1]) {
    const envVar = envMatch[1];
    const envValue = getEnvVar(envVar);
    if (!envValue) {
      throw new Error(`Environment variable ${envVar} is not set in .env file`);
    }
    return envValue;
  }
  return value;
}

function parsePositiveInteger(value: string | undefined): number | undefined {
  if (!value) {
    return undefined;
  }

  const parsed = parseInt(value, 10);
  return !isNaN(parsed) && parsed > 0 ? parsed : undefined;
}

function isProvider(value: string): value is AIProvider {
  return (SUPPORTED_PROVIDERS as readonly string[]).includes(value);
}

function loadFromEnvironment(): Partial<AIConfig> | undefined {
  const providerValue = (getEnvVar(ENV_VARS.PROVIDER) || DEFAULT_PROVIDER).trim().toLowerCase();
  // An unknown provider is reported by validation; keep the raw value so it shows up there.
  const provider = providerValue as AIProvider;

  const read = (name: string): string | undefined => {
    const value = getEnvVar(name);
    if (value !== undefined) {
      return value;
    }
    const legacy = LEGACY_ENV_VARS[name];
    return provider === 'google' && legacy ? getEnvVar(legacy) : undefined;
  };

  const apiKey = read(ENV_VARS.API_KEY);
  if (!apiKey) {
    return undefined;
  }

  const config: Partial<AIConfig> = {
    provider,
    apiKey,
    model: read(ENV_VARS.MODEL) || (isProvider(provider) ? DEFAULT_MODELS[provider] : undefined),
  };

  const temperature = read(ENV_VARS.TEMPERATURE);
  if (temperature) {
    const parsed = parseFloat(temperature);
    if (!isNaN(parsed) && parsed >= 0 && parsed <= 1) {
      config.temperature = parsed;
    }
  }

  const timeout = parsePositiveInteger(read(ENV_VARS.TIMEOUT));
  if (timeout !== undefined) {
    config.timeout = timeout;
  }

  const maxRetriesEnv = read(ENV_VARS.MAX_RETRIES);
  if (maxRetriesEnv) {
    const maxRetries = parseInt(maxRetriesEnv, 10);
    if (!isNaN(maxRetries) && maxRetries >= 0) {
      config.maxRetries = maxRetries;
    }
  }

  return config;
}

async function loadFromFile(configPath: string): Promise<Partial<AIConfig> | undefined> {
  const fullPath = path.resolve(configPath);
  const exists = await fs.pathExists(fullPath);
  if (!exists) {
    logger.debug(`Config file not found: ${fullPath}`);
    return undefined;
  }

  try {
    const content = await fs.readFile(fullPath, 'utf-8');
    const parsed = JSON.parse(content) as Partial<AIConfig> & {
      /** Legacy nested format */
      gemini?: Partial<AIConfig>;
    };
    const config: Partial<AIConfig> | undefined = parsed.gemini
      ? { provider: 'google', ...parsed.gemini }
      : parsed;

    if (config?.apiKey) {
      config.apiKey = resolveEnvVar(config.apiKey);
    }

    return config;
  } catch (error) {
    if (error instanceof SyntaxError) {
      throw new Error(`Invalid JSON in config file ${configPath}: ${error.message}`);
    }
    throw error;
  }
}

function mergeConfigs(
  envConfig: Partial<AIConfig> | undefined,
  fileConfig: Partial<AIConfig> | undefined
): AIConfig | undefined {
  if (!envConfig && !fileConfig) {
    return undefined;
  }

  const provider = (fileConfig?.provider || envConfig?.provider || DEFAULT_PROVIDER) as AIProvider;
  // Don't carry a model from the env over to a different provider chosen in the file
  const envModel = envConfig?.provider === provider ? envConfig?.model : undefined;

  return {
    ...envConfig,
    ...fileConfig,
    provider,
    apiKey: fileConfig?.apiKey || envConfig?.apiKey || '',
    model: fileConfig?.model || envModel || (isProvider(provider) ? DEFAULT_MODELS[provider] : ''),
  };
}

function validateConfig(config: AIConfig | undefined): ConfigValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!config) {
    warnings.push('AI configuration not found. An API key (AI_API_KEY) will be required at runtime.');
    return { valid: true, errors, warnings };
  }

  if (!isProvider(config.provider)) {
    errors.push(
      `Unsupported AI provider: ${String(config.provider)}. Must be one of: ${SUPPORTED_PROVIDERS.join(', ')}`
    );
  }

  if (!config.apiKey || config.apiKey.trim() === '') {
    errors.push('AI API key is required');
  }

  // For an unsupported provider there is no default model, so that error is enough
  if (isProvider(config.provider) && (!config.model || config.model.trim() === '')) {
    errors.push('AI model is required');
  }

  if (config.temperature !== undefined) {
    if (typeof config.temperature !== 'number' || config.temperature < 0 || config.temperature > 1) {
      errors.push('AI temperature must be a number between 0 and 1');
    }
  }

  if (config.timeout !== undefined) {
    if (typeof config.timeout !== 'number' || config.timeout <= 0) {
      errors.push('AI timeout must be a positive number');
    }
  }

  if (config.maxRetries !== undefined) {
    if (typeof config.maxRetries !== 'number' || config.maxRetries < 0) {
      errors.push('AI maxRetries must be a non-negative number');
    }
  }

  return { valid: errors.length === 0, errors, warnings };
}

export async function loadAIConfig(
  options: ConfigLoadOptions = {}
): Promise<AIConfig | undefined> {
  const {
    configPath,
    loadFromEnv = true,
    loadFromFile: shouldLoadFromFile,
    validate = true,
  } = options;

  const shouldLoadFromFileAuto = shouldLoadFromFile ?? (configPath !== undefined);

  logger.debug('Loading AI configuration');

  let envConfig: Partial<AIConfig> | undefined;
  if (loadFromEnv) {
    try {
      envConfig = loadFromEnvironment();
      logger.debug('AI configuration loaded from environment variables');
    } catch (error) {
      logger.warn(`Failed to load AI configuration from environment: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  let fileConfig: Partial<AIConfig> | undefined;
  if (shouldLoadFromFileAuto) {
    if (!configPath) {
      throw new Error('configPath is required when loadFromFile is true');
    }

    try {
      fileConfig = await loadFromFile(configPath);
      logger.debug(`AI configuration loaded from file: ${configPath}`);
    } catch (error) {
      if (error instanceof Error && error.message.includes('Environment variable')) {
        throw error;
      }
      logger.warn(`Failed to load AI configuration from file: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  const mergedConfig = mergeConfigs(envConfig, fileConfig);

  if (validate) {
    const validation = validateConfig(mergedConfig);
    if (!validation.valid) {
      throw new Error(
        `Configuration validation failed:\n${validation.errors.join('\n')}`
      );
    }
    if (validation.warnings.length > 0) {
      logger.warn(`Configuration warnings:\n${validation.warnings.join('\n')}`);
    }
  }

  logger.debug('AI configuration loaded.');

  return mergedConfig;
}

export function validateAPIKey(apiKey: string): boolean {
  if (!apiKey || apiKey.trim() === '') {
    return false;
  }

  return apiKey.length > 10;
}
