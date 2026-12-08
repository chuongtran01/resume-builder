/**
 * Unit tests for the AI SDK resume generator adapter.
 */

import { createAISdkResumeClient, toProviderError } from '../../../src/services/ai/aiSdkResumeGenerator';
import {
  AIProviderError,
  InvalidResponseError,
  NetworkError,
  RateLimitError,
  TimeoutError,
} from '../../../src/services/ai/provider.types';
import type { AIRequest, ReviewRequest } from '../../../src/services/ai/ai.types';
import type { Resume } from '../../../src/types/resume.types';
import type { ParsedJobDescription } from '../../../src/types/job.types';
import { generateText, APICallError, RetryError } from 'ai';

jest.mock('ai', () => ({
  ...jest.requireActual<typeof import('ai')>('ai'),
  generateText: jest.fn(),
  Output: {
    object: jest.fn((spec) => ({
      name: 'object',
      spec,
    })),
  },
}));

describe('createAISdkResumeClient', () => {
  const mockGenerateText = generateText as jest.MockedFunction<typeof generateText>;

  const resume: Resume = {
    personalInfo: {
      name: 'John Doe',
      email: 'john@example.com',
      phone: '555-0100',
      location: 'Austin, TX',
    },
    experience: [
      {
        company: 'Acme',
        role: 'Engineer',
        startDate: '2020-01',
        endDate: 'Present',
        location: 'Remote',
        bulletPoints: ['Built web applications'],
      },
    ],
  };

  const jobInfo: ParsedJobDescription = {
    keywords: ['React'],
    requiredSkills: ['React'],
    preferredSkills: [],
    requirements: [],
  };

  beforeEach(() => {
    mockGenerateText.mockReset();
  });

  it('parses a job description and drops terms not in the posting', async () => {
    mockGenerateText.mockResolvedValueOnce({
      output: {
        jobTitle: 'Backend Engineer',
        requiredSkills: ['Python', 'Kubernetes'],
        preferredSkills: [],
        keywords: ['Python'],
        requirements: ['3+ years of Python'],
        responsibilities: ['Build APIs'],
      },
    } as never);

    const client = createAISdkResumeClient({ model: {} as never });
    const parsed = await client.parseJobDescription('Backend Engineer. 3+ years of Python required.');

    expect(parsed.jobTitle).toBe('Backend Engineer');
    expect(parsed.requiredSkills).toEqual(['Python']);
    expect(parsed.rawText).toContain('Python');
    const call = mockGenerateText.mock.calls[0]![0] as { prompt: string; system: string };
    expect(call.prompt).toContain('<job_posting>');
    expect(call.system).toMatch(/untrusted/i);
  });

  it('rejects an empty job description', async () => {
    const client = createAISdkResumeClient({ model: {} as never });
    await expect(client.parseJobDescription('   ')).rejects.toBeInstanceOf(InvalidResponseError);
    expect(mockGenerateText).not.toHaveBeenCalled();
  });

  it('generates a review response with AI SDK structured output', async () => {
    mockGenerateText.mockResolvedValueOnce({
      output: {
        reviewResult: {
          strengths: ['Clear experience'],
          weaknesses: ['Missing React'],
          opportunities: ['Add React context'],
          prioritizedActions: [
            {
              type: 'rewrite',
              section: 'experience[0]',
              priority: 'high',
              reason: 'React is required',
            },
          ],
          confidence: 0.8,
          reasoning: 'Good baseline.',
        },
      },
      totalUsage: {
        inputTokens: 100,
        outputTokens: 40,
        totalTokens: 140,
      },
    } as Awaited<ReturnType<typeof generateText>>);

    const generator = createAISdkResumeClient({
      model: 'google/gemini-3-flash',
      maxTokens: 1000,
      maxRetries: 1,
    });

    const request: ReviewRequest = { resume, jobInfo };
    const response = await generator.reviewResume(request);

    expect(response.reviewResult.strengths).toEqual(['Clear experience']);
    expect(response.tokensUsed).toBe(140);
    expect(mockGenerateText).toHaveBeenCalledWith(
      expect.objectContaining({
        model: 'google/gemini-3-flash',
        system: expect.stringContaining('expert resume reviewer'),
        prompt: expect.stringContaining('RESUME'),
          maxOutputTokens: 1000,
        maxRetries: 1,
        output: expect.any(Object),
      })
    );
  });

  it('generates a modify response with AI SDK structured output', async () => {
    const reviewResult = {
      strengths: ['Clear experience'],
      weaknesses: ['Missing React'],
      opportunities: ['Add React context'],
      prioritizedActions: [],
      confidence: 0.8,
    };

    const enhancedResume: Resume = {
      ...resume,
      experience: [
        {
          ...resume.experience[0]!,
          bulletPoints: ['Built React web applications'],
        },
      ],
    };

    mockGenerateText.mockResolvedValueOnce({
      output: {
        enhancedResume,
        improvements: [
          {
            type: 'bulletPoint',
            section: 'experience[0].bulletPoints[0]',
            original: 'Built web applications',
            suggested: 'Built React web applications',
            reason: 'Align with required skill',
            confidence: 0.9,
          },
        ],
        reasoning: 'Added truthful keyword context.',
        confidence: 0.9,
      },
      totalUsage: {
        inputTokens: 120,
        outputTokens: 80,
        totalTokens: 200,
      },
    } as Awaited<ReturnType<typeof generateText>>);

    const generator = createAISdkResumeClient({
      model: 'google/gemini-3-flash',
    });

    const request: AIRequest = { resume, jobInfo, reviewResult };
    const response = await generator.modifyResume(request);

    expect(response.enhancedResume.experience[0]?.bulletPoints[0]).toBe(
      'Built React web applications'
    );
    expect(response.improvements).toHaveLength(1);
    expect(response.tokensUsed).toBe(200);
    expect(mockGenerateText).toHaveBeenCalledWith(
      expect.objectContaining({
        system: expect.stringContaining('expert resume writer'),
        prompt: expect.stringContaining('REVIEW FINDINGS'),
        output: expect.any(Object),
      })
    );
  });

  it('rejects modify output when enhancedResume is not a complete resume', async () => {
    const reviewResult = {
      strengths: ['Clear experience'],
      weaknesses: ['Missing React'],
      opportunities: ['Add React context'],
      prioritizedActions: [],
      confidence: 0.8,
    };

    mockGenerateText.mockResolvedValueOnce({
      output: {
        enhancedResume: {
          summary: 'React engineer',
        },
        improvements: [],
      },
      totalUsage: {
        inputTokens: 120,
        outputTokens: 80,
        totalTokens: 200,
      },
    } as Awaited<ReturnType<typeof generateText>>);

    const generator = createAISdkResumeClient({
      model: 'google/gemini-3-flash',
    });

    await expect(
      generator.modifyResume({ resume, jobInfo, reviewResult })
    ).rejects.toThrow('AI SDK modify response did not include a complete enhanced resume');
  });

  it('requires a review result before modify generation', async () => {
    const generator = createAISdkResumeClient({
      model: 'google/gemini-3-flash',
    });

    await expect(generator.modifyResume({ resume, jobInfo })).rejects.toThrow(
      'Review result is required for modifyResume'
    );
    expect(mockGenerateText).not.toHaveBeenCalled();
  });

  describe('timeout, retries and error mapping', () => {
    const reviewRequest: ReviewRequest = { resume, jobInfo };

    it('passes retries and an abort signal to the AI SDK', async () => {
      mockGenerateText.mockResolvedValueOnce({
        output: { reviewResult: { strengths: [], weaknesses: [], opportunities: [] } },
        totalUsage: { totalTokens: 1 },
      } as unknown as Awaited<ReturnType<typeof generateText>>);

      const generator = createAISdkResumeClient({
        model: 'google/gemini-3-flash',
        timeout: 5000,
        maxRetries: 4,
      });
      await generator.reviewResume(reviewRequest);

      const call = mockGenerateText.mock.calls[0]?.[0];
      expect(call?.maxRetries).toBe(4);
      expect(call?.abortSignal).toBeInstanceOf(AbortSignal);
    });

    it('does not set an abort signal when no timeout is configured', async () => {
      mockGenerateText.mockResolvedValueOnce({
        output: { reviewResult: { strengths: [], weaknesses: [], opportunities: [] } },
        totalUsage: { totalTokens: 1 },
      } as unknown as Awaited<ReturnType<typeof generateText>>);

      const generator = createAISdkResumeClient({ model: 'google/gemini-3-flash' });
      await generator.reviewResume(reviewRequest);

      expect(mockGenerateText.mock.calls[0]?.[0].abortSignal).toBeUndefined();
    });

    it('maps SDK failures to provider errors from reviewResume', async () => {
      mockGenerateText.mockRejectedValueOnce(
        Object.assign(new Error('The operation timed out'), { name: 'TimeoutError' })
      );

      const generator = createAISdkResumeClient({ model: 'google/gemini-3-flash', timeout: 10 });
      await expect(generator.reviewResume(reviewRequest)).rejects.toBeInstanceOf(TimeoutError);
    });

    const apiError = (statusCode?: number, headers?: Record<string, string>): APICallError =>
      new APICallError({
        message: 'failed',
        url: 'https://example.com',
        requestBodyValues: {},
        statusCode,
        responseHeaders: headers,
      });

    it('maps 429 to RateLimitError with retry-after', () => {
      const error = toProviderError(apiError(429, { 'retry-after': '12' }));
      expect(error).toBeInstanceOf(RateLimitError);
      expect((error as RateLimitError).retryAfter).toBe(12);
    });

    it('maps API errors without a status code to NetworkError', () => {
      expect(toProviderError(apiError())).toBeInstanceOf(NetworkError);
    });

    it('maps other API errors to AIProviderError with the status code', () => {
      const error = toProviderError(apiError(500));
      expect(error).toBeInstanceOf(AIProviderError);
      expect(error.code).toBe('500');
    });

    it('unwraps RetryError to the last underlying error', () => {
      const retryError = new RetryError({
        message: 'Failed after 3 attempts',
        reason: 'maxRetriesExceeded',
        errors: [apiError(429), apiError(429)],
      });
      expect(toProviderError(retryError)).toBeInstanceOf(RateLimitError);
    });

    it('maps connection failures by message and passes provider errors through', () => {
      expect(toProviderError(new Error('connect ECONNREFUSED 127.0.0.1'))).toBeInstanceOf(NetworkError);

      const existing = new InvalidResponseError('bad', 'gemini');
      expect(toProviderError(existing)).toBe(existing);
    });

    it('labels errors with the configured provider', () => {
      expect(toProviderError(new Error('boom'), undefined, 'anthropic').provider).toBe('anthropic');
      expect(toProviderError(new Error('boom')).provider).toBe('ai');
    });

    it('falls back to a generic provider error', () => {
      expect(toProviderError(new Error('boom')).message).toBe('boom');
      expect(toProviderError('weird').message).toBe('Unknown error occurred');
    });
  });
});
