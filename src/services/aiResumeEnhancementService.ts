/**
 * AI Resume Enhancement Service
 * 
 * Main service that uses real AI models to enhance resumes using extracted job information.
 * Implements sequential two-step process: Review → Modify.
 */

import type { EnhancementResult } from '@resume-types/enhancement.types';
import type { Resume } from '@resume-types/resume.types';
import type { ParsedJobDescription } from '@resume-types/job.types';
import type { ReviewResult, ResumeAIClient } from '@services/ai/types';
import { buildEnhancementResult } from '@services/ai/enhancementResultBuilder';
import { logger } from '@utils/logger';

export interface EnhanceResumeInput {
  resume: Resume;
  jobDescription: string;
  aiClient: ResumeAIClient;
}

export interface ReviewResumeInput {
  resume: Resume;
  parsedJob: ParsedJobDescription;
  aiClient: ResumeAIClient;
}

export interface ModifyResumeInput extends ReviewResumeInput {
  reviewResult: ReviewResult;
}

/**
 * Enhance resume based on job description.
 */
export async function enhanceResume(input: EnhanceResumeInput): Promise<EnhancementResult> {
  const { resume, jobDescription, aiClient } = input;

  logger.debug('Starting AI resume enhancement...');

  const parsedJob = await aiClient.parseJobDescription(jobDescription);
  logger.debug(`Parsed job description: ${parsedJob.keywords.length} keywords found`);

  const reviewResult = await reviewResume({ resume, parsedJob, aiClient });
  logger.debug(`Review complete. Found ${reviewResult.prioritizedActions.length} prioritized actions`);

  const enhancementResult = await modifyResume({ resume, reviewResult, parsedJob, aiClient });
  logger.debug(`Modification complete. Made ${enhancementResult.improvements.length} improvements`);

  return enhancementResult;
}

/**
 * Review resume against job requirements.
 */
export async function reviewResume(input: ReviewResumeInput): Promise<ReviewResult> {
  const { resume, parsedJob, aiClient } = input;

  logger.debug('Starting review phase...');

  try {
    const response = await aiClient.reviewResume({ resume, jobInfo: parsedJob });
    if (!response?.reviewResult) {
      throw new Error('Invalid review response structure');
    }

    logger.debug('Review phase complete');
    return response.reviewResult;
  } catch (error) {
    logger.error(`Review phase failed: ${error instanceof Error ? error.message : String(error)}`);
    throw error;
  }
}

/**
 * Modify resume based on review findings.
 */
export async function modifyResume(input: ModifyResumeInput): Promise<EnhancementResult> {
  const { resume, reviewResult, parsedJob, aiClient } = input;

  logger.debug('Starting modification phase...');

  let aiResponse;
  try {
    aiResponse = await aiClient.modifyResume({ resume, jobInfo: parsedJob, reviewResult });
  } catch (error) {
    logger.error(`Modification phase failed: ${error instanceof Error ? error.message : String(error)}`);
    throw error;
  }

  if (!aiResponse || !Array.isArray(aiResponse.improvements)) {
    throw new Error('Invalid modification response structure');
  }
  if (!aiResponse.enhancedResume?.personalInfo || !aiResponse.enhancedResume.experience) {
    throw new Error('Invalid enhanced resume structure');
  }

  logger.debug('Modification phase complete. Enhanced resume generated');
  return buildEnhancementResult(resume, aiResponse, parsedJob);
}
