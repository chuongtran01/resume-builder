/**
 * Types for the AI review -> modify workflow, independent of any provider SDK.
 */

import type { ImprovementNote } from '@resume-types/enhancement.types';
import type { ParsedJobDescription } from '@resume-types/job.types';
import type { Resume } from '@resume-types/resume.types';

/**
 * Findings from the review step
 */
export interface ReviewResult {
  strengths: string[];
  weaknesses: string[];
  opportunities: string[];
  /** Edits worth making, most important first. Their sections also scope what the modify step may touch. */
  prioritizedActions: PrioritizedAction[];
  reasoning?: string;
}

export interface PrioritizedAction {
  type: 'enhance' | 'reorder' | 'add' | 'remove' | 'rewrite';
  /** "summary", "experience", "experience[i]" or "skills" */
  section: string;
  priority: 'high' | 'medium' | 'low';
  reason: string;
  suggestedChange?: string;
}

export interface ReviewRequest {
  resume: Resume;
  jobInfo: ParsedJobDescription;
}

export interface ReviewResponse {
  reviewResult: ReviewResult;
}

export interface ModifyRequest {
  resume: Resume;
  jobInfo: ParsedJobDescription;
  reviewResult: ReviewResult;
}

export interface ModifyResponse {
  /** The original resume with the model's valid edits applied */
  enhancedResume: Resume;
  /** Reasons for the applied edits (before/after text comes from the diff) */
  improvements: ImprovementNote[];
  /** Edits the model proposed that were dropped, with the reason */
  rejectedEdits: RejectedEdit[];
  reasoning?: string;
}

export interface RejectedEdit {
  path: string;
  reason: string;
}

/**
 * What the enhancement service needs from an AI backend.
 */
export interface ResumeAIClient {
  parseJobDescription(jobDescription: string): Promise<ParsedJobDescription>;
  reviewResume(request: ReviewRequest): Promise<ReviewResponse>;
  modifyResume(request: ModifyRequest): Promise<ModifyResponse>;
}
