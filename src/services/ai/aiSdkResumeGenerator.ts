/**
 * AI SDK-backed resume review and modification adapter.
 */

import {
  generateText as aiGenerateText,
  Output,
  APICallError,
  NoObjectGeneratedError,
  RetryError,
} from 'ai';
import type { LanguageModel, LanguageModelUsage } from 'ai';
import { z } from 'zod';
import type {
  AIRequest,
  AIResponse,
  ResumeAIClient,
  ReviewRequest,
  ReviewResponse,
} from './ai.types';
import {
  buildReviewPromptMessages,
  buildModifyPromptMessages,
  buildParseJobPromptMessages,
} from '@services/ai/prompts';
import { groundParsedJob } from '@services/ai/jobGrounding';
import type { ParsedJobDescription } from '@resume-types/job.types';
import {
  AIProviderError,
  InvalidResponseError,
  NetworkError,
  RateLimitError,
  TimeoutError,
} from './provider.types';
import { validateResume } from '@utils/resumeParser';

const DEFAULT_PROVIDER_NAME = 'ai';

type GenerateText = typeof aiGenerateText;

export interface AISdkResumeGeneratorConfig {
  model: LanguageModel;
  /** Provider label used in error messages (e.g. 'google') */
  provider?: string;
  maxTokens?: number;
  /** Retries after the first attempt, handled by the AI SDK with backoff */
  maxRetries?: number;
  /** Per-call timeout in milliseconds; aborts the underlying request */
  timeout?: number;
  generateText?: GenerateText;
}

export type AISdkResumeClient = ResumeAIClient;

const prioritizedActionSchema = z.object({
  type: z.enum(['enhance', 'reorder', 'add', 'remove', 'rewrite']),
  section: z.string(),
  priority: z.enum(['high', 'medium', 'low']),
  reason: z.string(),
  suggestedChange: z.string().optional(),
});

const reviewResultSchema = z.object({
  strengths: z.array(z.string()).default([]),
  weaknesses: z.array(z.string()).default([]),
  opportunities: z.array(z.string()).default([]),
  prioritizedActions: z.array(prioritizedActionSchema).default([]),
  confidence: z.number().min(0).max(1).default(0.5),
  reasoning: z.string().optional(),
});

const parsedJobSchema = z.object({
  jobTitle: z.string().optional(),
  company: z.string().optional(),
  experienceLevel: z.string().optional(),
  domain: z.string().optional(),
  requiredSkills: z.array(z.string()).default([]),
  preferredSkills: z.array(z.string()).default([]),
  keywords: z.array(z.string()).default([]),
  requirements: z.array(z.string()).default([]),
  responsibilities: z.array(z.string()).default([]),
});

const reviewResponseSchema = z.object({
  reviewResult: reviewResultSchema,
});

const improvementSchema = z.object({
  type: z.enum(['bulletPoint', 'summary', 'skill', 'keyword']),
  section: z.string(),
  original: z.string(),
  suggested: z.string(),
  reason: z.string(),
  confidence: z.number().min(0).max(1),
});

const personalInfoSchema = z.object({
  name: z.string(),
  email: z.string(),
  phone: z.string(),
  location: z.string(),
}).passthrough();

const experienceSchema = z.object({
  company: z.string(),
  role: z.string(),
  startDate: z.string(),
  endDate: z.string(),
  location: z.string(),
  bulletPoints: z.array(z.string()),
}).passthrough();

const resumeSchema = z.object({
  personalInfo: personalInfoSchema,
  experience: z.array(experienceSchema).min(1),
}).passthrough();

const modifyResponseSchema = z.object({
  enhancedResume: resumeSchema,
  improvements: z.array(improvementSchema).default([]),
  reasoning: z.string().optional(),
  confidence: z.number().min(0).max(1).optional(),
});

export function createAISdkResumeClient(config: AISdkResumeGeneratorConfig): AISdkResumeClient {
  const generateText = config.generateText || aiGenerateText;
  const providerName = config.provider ?? DEFAULT_PROVIDER_NAME;

  const abortSignal = (): AbortSignal | undefined =>
    config.timeout ? AbortSignal.timeout(config.timeout) : undefined;

  async function parseJobDescription(jobDescription: string): Promise<ParsedJobDescription> {
    if (!jobDescription.trim()) {
      throw new InvalidResponseError('Job description is empty', providerName);
    }

    const promptMessages = buildParseJobPromptMessages(jobDescription);

    const result = await generateText({
      model: config.model,
      output: Output.object({
        schema: parsedJobSchema,
        name: 'ParsedJobDescription',
        description: 'Structured requirements extracted from a job posting',
      }),
      system: promptMessages.system,
      prompt: promptMessages.prompt,
      maxOutputTokens: config.maxTokens,
      maxRetries: config.maxRetries,
      abortSignal: abortSignal(),
    }).catch((error: unknown) => {
      throw toProviderError(error, config.timeout, providerName);
    });

    return groundParsedJob(result.output, jobDescription);
  }

  async function reviewResume(request: ReviewRequest): Promise<ReviewResponse> {
    const promptMessages = buildReviewPromptMessages({
      resume: request.resume,
      jobInfo: request.jobInfo,
      options: request.options as Record<string, unknown> | undefined,
    });

    const result = await generateText({
      model: config.model,
      output: Output.object({
        schema: reviewResponseSchema,
        name: 'ResumeReviewResponse',
        description: 'Structured resume review response',
      }),
      system: promptMessages.system,
      prompt: promptMessages.prompt,
      maxOutputTokens: config.maxTokens,
      maxRetries: config.maxRetries,
      abortSignal: abortSignal(),
    }).catch((error: unknown) => {
      throw toProviderError(error, config.timeout, providerName);
    });

    return {
      reviewResult: result.output.reviewResult,
      tokensUsed: getTotalTokens(result.totalUsage),
      cost: 0,
    };
  }

  async function modifyResume(request: AIRequest): Promise<AIResponse> {
    if (!request.reviewResult) {
      throw new InvalidResponseError(
        'Review result is required for modifyResume',
        providerName
      );
    }

    const options = request.options as Record<string, unknown> | undefined;
    const promptMessages = buildModifyPromptMessages({
      resume: request.resume,
      jobInfo: request.jobInfo,
      reviewResult: request.reviewResult,
      validationFeedback: request.validationFeedback,
      options,
    });

    const result = await generateText({
      model: config.model,
      output: Output.object({
        schema: modifyResponseSchema,
        name: 'ResumeModifyResponse',
        description: 'Structured resume modification response',
      }),
      system: promptMessages.system,
      prompt: promptMessages.prompt,
      maxOutputTokens: config.maxTokens,
      maxRetries: config.maxRetries,
      abortSignal: abortSignal(),
    }).catch((error: unknown) => {
      throw toProviderError(error, config.timeout, providerName);
    });

    const object = result.output;

    const validationErrors = validateResume(object.enhancedResume);
    if (validationErrors.length > 0) {
      throw new InvalidResponseError(
        'AI SDK modify response did not include a complete enhanced resume',
        providerName,
        { errors: validationErrors, response: object }
      );
    }

    return {
      enhancedResume: object.enhancedResume as AIResponse['enhancedResume'],
      improvements: object.improvements,
      reasoning: object.reasoning,
      confidence: object.confidence,
      tokensUsed: getTotalTokens(result.totalUsage),
      cost: 0,
    };
  }

  return {
    parseJobDescription,
    reviewResume,
    modifyResume,
  };
}

function getTotalTokens(usage?: LanguageModelUsage): number | undefined {
  if (!usage) {
    return undefined;
  }

  return usage.totalTokens ?? sumTokens(usage.inputTokens, usage.outputTokens);
}

function sumTokens(input?: number, output?: number): number | undefined {
  if (input === undefined && output === undefined) {
    return undefined;
  }

  return (input || 0) + (output || 0);
}

/**
 * Map AI SDK / network errors to the provider errors the CLI knows how to explain.
 */
export function toProviderError(
  error: unknown,
  timeout?: number,
  provider: string = DEFAULT_PROVIDER_NAME
): AIProviderError {
  if (error instanceof AIProviderError) {
    return error;
  }

  // After exhausting retries the SDK wraps the last failure in a RetryError.
  if (RetryError.isInstance(error)) {
    return toProviderError(error.lastError, timeout, provider);
  }

  if (NoObjectGeneratedError.isInstance(error)) {
    return new InvalidResponseError(error.message, provider, error.text);
  }

  if (error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError')) {
    return new TimeoutError('Request timeout', provider, timeout);
  }

  if (APICallError.isInstance(error)) {
    if (error.statusCode === 429) {
      const retryAfter = Number(error.responseHeaders?.['retry-after']);
      return new RateLimitError(
        'Rate limit exceeded',
        provider,
        Number.isFinite(retryAfter) ? retryAfter : undefined
      );
    }
    if (error.statusCode === undefined) {
      return new NetworkError('Network error', provider, error);
    }
    return new AIProviderError(error.message, provider, String(error.statusCode));
  }

  if (error instanceof Error) {
    if (/ECONNREFUSED|ENOTFOUND|ECONNRESET|fetch failed/i.test(error.message)) {
      return new NetworkError('Network error', provider, error);
    }
    return new AIProviderError(error.message, provider);
  }

  return new AIProviderError('Unknown error occurred', provider);
}
