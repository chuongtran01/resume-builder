/**
 * AI provider configuration, read from the environment (.env):
 * AI_PROVIDER, AI_API_KEY and AI_MODEL.
 */

import { config as loadDotenv } from 'dotenv';

loadDotenv();

/** Providers the CLI can talk to. Add one here and in `createModel`. */
export const SUPPORTED_PROVIDERS = ['google', 'anthropic', 'openai'] as const;
export type AIProvider = (typeof SUPPORTED_PROVIDERS)[number];

export const DEFAULT_PROVIDER: AIProvider = 'google';

/** Model used when AI_MODEL is not set */
export const DEFAULT_MODELS: Record<AIProvider, string> = {
  google: 'gemini-3.1-pro',
  anthropic: 'claude-sonnet-5-5',
  openai: 'gpt-5',
};

export interface AIConfig {
  provider: AIProvider;
  apiKey: string;
  model: string;
}

function isProvider(value: string): value is AIProvider {
  return (SUPPORTED_PROVIDERS as readonly string[]).includes(value);
}

/**
 * Returns undefined when no API key is set, and throws on an unsupported provider.
 */
export function loadAIConfig(): AIConfig | undefined {
  const apiKey = process.env.AI_API_KEY?.trim();
  if (!apiKey) {
    return undefined;
  }

  const provider = (process.env.AI_PROVIDER || DEFAULT_PROVIDER).trim().toLowerCase();
  if (!isProvider(provider)) {
    throw new Error(
      `Unsupported AI provider: ${provider}. Must be one of: ${SUPPORTED_PROVIDERS.join(', ')}`
    );
  }

  return {
    provider,
    apiKey,
    model: process.env.AI_MODEL?.trim() || DEFAULT_MODELS[provider],
  };
}
