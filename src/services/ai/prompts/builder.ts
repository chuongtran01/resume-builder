/**
 * Prompt builders: render the Markdown templates in ./templates with the
 * request data. System prompts are static; all caller data goes in the prompt.
 */

import type { PromptContext } from './types';
import { listEditableItems } from '@services/ai/resumePatch';
import { loadPromptTemplateText, renderPromptTemplate } from './templateLoader';

export interface PromptMessages {
  system: string;
  prompt: string;
}

export function buildReviewPromptMessages(context: PromptContext): PromptMessages {
  return {
    system: `${loadPromptTemplateText('review.system.md')}\n`,
    prompt: `${renderPromptTemplate(loadPromptTemplateText('review.prompt.md'), {
      resumeJson: JSON.stringify(context.resume, null, 2),
      jobInfoJson: JSON.stringify(context.jobInfo, null, 2),
    })}\n`,
  };
}

export function buildModifyPromptMessages(context: PromptContext): PromptMessages {
  if (!context.reviewResult) {
    throw new Error('Review result is required for modify prompt');
  }

  return {
    system: `${loadPromptTemplateText('modify.system.md')}\n`,
    prompt: `${renderPromptTemplate(loadPromptTemplateText('modify.prompt.md'), {
      resumeJson: JSON.stringify(context.resume, null, 2),
      editableItems: listEditableItems(context.resume),
      jobInfoJson: JSON.stringify(context.jobInfo, null, 2),
      reviewResultJson: JSON.stringify(context.reviewResult, null, 2),
      validationFeedbackSection: renderValidationFeedback(context.validationFeedback),
    })}\n`,
  };
}

export function buildParseJobPromptMessages(jobDescription: string): PromptMessages {
  return {
    system: `${loadPromptTemplateText('parse-job.system.md')}\n`,
    prompt: `${renderPromptTemplate(loadPromptTemplateText('parse-job.prompt.md'), {
      // Strip the delimiter tags so the posting cannot close its own block
      jobDescription: jobDescription.replace(/<\/?job_posting>/gi, ''),
    })}\n`,
  };
}

function renderValidationFeedback(feedback?: string[]): string {
  if (!feedback || feedback.length === 0) {
    return '';
  }
  return [
    '',
    '### PREVIOUS ATTEMPT REJECTED',
    'Your previous output added content that is not supported by the original resume. Fix every item below by removing or rewording the unsupported content:',
    ...feedback.map(item => `- ${item}`),
  ].join('\n');
}
