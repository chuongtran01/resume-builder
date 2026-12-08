/** Type definitions for the template system */

import type { Resume } from '@resume-types/resume.types';

export interface ValidationResult {
  isValid: boolean;
  errors: string[];
  warnings: string[];
}

export interface TemplateOptions {
  /** Typography multiplier for scaling (default: 1.0 = 11pt base) */
  multiplier?: number;
}

/**
 * Resume template interface
 * All templates must implement this interface
 */
export interface ResumeTemplate {
  name: string;
  description: string;
  render(resume: Resume, options?: TemplateOptions): string;
  validate(resume: Resume): ValidationResult;
}
