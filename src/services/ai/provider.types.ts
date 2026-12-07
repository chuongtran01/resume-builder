/**
 * AI client metadata and shared error types.
 */

export type {
  AIRequest,
  AIResponse,
  EnhancementPrompt,
  PrioritizedAction,
  ReviewRequest,
  ReviewResponse,
  ReviewResult,
} from './ai.types';

/**
 * Base error class for AI client errors
 */
export class AIProviderError extends Error {
  constructor(
    message: string,
    public readonly provider: string,
    public readonly code?: string
  ) {
    super(message);
    this.name = 'AIProviderError';
    Object.setPrototypeOf(this, AIProviderError.prototype);
  }
}

/**
 * Rate limit error
 */
export class RateLimitError extends AIProviderError {
  constructor(
    message: string,
    provider: string,
    public readonly retryAfter?: number
  ) {
    super(message, provider, 'RATE_LIMIT');
    this.name = 'RateLimitError';
    Object.setPrototypeOf(this, RateLimitError.prototype);
  }
}

/**
 * Invalid response error
 */
export class InvalidResponseError extends AIProviderError {
  constructor(
    message: string,
    provider: string,
    public readonly response?: unknown
  ) {
    super(message, provider, 'INVALID_RESPONSE');
    this.name = 'InvalidResponseError';
    Object.setPrototypeOf(this, InvalidResponseError.prototype);
  }
}

/**
 * Network error
 */
export class NetworkError extends AIProviderError {
  constructor(message: string, provider: string, public readonly originalError?: Error) {
    super(message, provider, 'NETWORK_ERROR');
    this.name = 'NetworkError';
    Object.setPrototypeOf(this, NetworkError.prototype);
  }
}

/**
 * Timeout error
 */
export class TimeoutError extends AIProviderError {
  constructor(message: string, provider: string, public readonly timeout?: number) {
    super(message, provider, 'TIMEOUT');
    this.name = 'TimeoutError';
    Object.setPrototypeOf(this, TimeoutError.prototype);
  }
}
