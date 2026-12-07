/**
 * Build the AI SDK language model for a configured provider.
 *
 * The rest of the AI code only sees a `LanguageModel`, so adding a provider
 * means: install its `@ai-sdk/*` package, add it to `SUPPORTED_PROVIDERS` and
 * `DEFAULT_MODELS` in config.ts, and add a case here.
 */

import { createAnthropic } from '@ai-sdk/anthropic';
import { createGoogleGenerativeAI } from '@ai-sdk/google';
import { createOpenAI } from '@ai-sdk/openai';
import type { LanguageModel } from 'ai';
import type { AIConfig } from '@services/ai/config';

/** Friendly names that Google exposes under a different model id */
const GOOGLE_MODEL_ALIASES: Record<string, string> = {
  'gemini-3.1-pro': 'gemini-3.1-pro-preview',
};

export function createModel(config: Pick<AIConfig, 'provider' | 'apiKey' | 'model'>): LanguageModel {
  switch (config.provider) {
    case 'google': {
      const google = createGoogleGenerativeAI({ apiKey: config.apiKey });
      return google(GOOGLE_MODEL_ALIASES[config.model] ?? config.model);
    }
    case 'anthropic': {
      const anthropic = createAnthropic({ apiKey: config.apiKey });
      return anthropic(config.model);
    }
    case 'openai': {
      const openai = createOpenAI({ apiKey: config.apiKey });
      return openai(config.model);
    }
    default:
      throw new Error(`Unsupported AI provider: ${String(config.provider)}`);
  }
}
