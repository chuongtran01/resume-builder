/**
 * Prompt Template Types
 * 
 * Defines types for structured prompt templates used in AI resume enhancement.
 */

import type { Resume } from '@resume-types/resume.types';
import type { ParsedJobDescription } from '@resume-types/job.types';
import type { ReviewResult } from '@services/ai/ai.types';

/**
 * Prompt context data
 */
export interface PromptContext {
  /** Resume data */
  resume: Resume;
  /** Job information */
  jobInfo: ParsedJobDescription;
  /** Review findings (for modify prompts) */
  reviewResult?: ReviewResult;
  /** Truthfulness violations from a previous attempt (modify retry) */
  validationFeedback?: string[];
  /** Additional options */
  options?: Record<string, unknown>;
}

/**
 * Prompt builder options
 */
export interface PromptBuilderOptions {}
