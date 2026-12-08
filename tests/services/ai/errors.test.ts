/**
 * Unit tests for AI Provider Interface Types
 */

import {
  AIProviderError,
  RateLimitError,
  InvalidResponseError,
  NetworkError,
  TimeoutError,
} from '../../../src/services/ai/errors';

describe('AI errors', () => {
  describe('Error Classes', () => {
    describe('AIProviderError', () => {
      it('should create error with provider and code', () => {
        const error = new AIProviderError('Test error', 'gemini', 'TEST_CODE');
        expect(error).toBeInstanceOf(Error);
        expect(error).toBeInstanceOf(AIProviderError);
        expect(error.message).toBe('Test error');
        expect(error.provider).toBe('gemini');
        expect(error.code).toBe('TEST_CODE');
        expect(error.name).toBe('AIProviderError');
      });

      it('should create error without code', () => {
        const error = new AIProviderError('Test error', 'gemini');
        expect(error.provider).toBe('gemini');
        expect(error.code).toBeUndefined();
      });
    });

    describe('RateLimitError', () => {
      it('should create rate limit error with retry after', () => {
        const error = new RateLimitError('Rate limited', 'gemini', 60);
        expect(error).toBeInstanceOf(AIProviderError);
        expect(error).toBeInstanceOf(RateLimitError);
        expect(error.message).toBe('Rate limited');
        expect(error.provider).toBe('gemini');
        expect(error.code).toBe('RATE_LIMIT');
        expect(error.retryAfter).toBe(60);
        expect(error.name).toBe('RateLimitError');
      });

      it('should create rate limit error without retry after', () => {
        const error = new RateLimitError('Rate limited', 'gemini');
        expect(error.retryAfter).toBeUndefined();
      });
    });

    describe('InvalidResponseError', () => {
      it('should create invalid response error with response', () => {
        const response = { invalid: 'data' };
        const error = new InvalidResponseError('Invalid response', 'gemini', response);
        expect(error).toBeInstanceOf(AIProviderError);
        expect(error).toBeInstanceOf(InvalidResponseError);
        expect(error.message).toBe('Invalid response');
        expect(error.provider).toBe('gemini');
        expect(error.code).toBe('INVALID_RESPONSE');
        expect(error.response).toBe(response);
        expect(error.name).toBe('InvalidResponseError');
      });
    });

    describe('NetworkError', () => {
      it('should create network error with original error', () => {
        const originalError = new Error('Connection failed');
        const error = new NetworkError('Network error', 'gemini', originalError);
        expect(error).toBeInstanceOf(AIProviderError);
        expect(error).toBeInstanceOf(NetworkError);
        expect(error.originalError).toBe(originalError);
        expect(error.code).toBe('NETWORK_ERROR');
        expect(error.name).toBe('NetworkError');
      });
    });

    describe('TimeoutError', () => {
      it('should create timeout error with timeout value', () => {
        const error = new TimeoutError('Request timeout', 'gemini', 30000);
        expect(error).toBeInstanceOf(AIProviderError);
        expect(error).toBeInstanceOf(TimeoutError);
        expect(error.timeout).toBe(30000);
        expect(error.code).toBe('TIMEOUT');
        expect(error.name).toBe('TimeoutError');
      });
    });
  });
});
