import type { Resume } from '@resume-types/resume.types';

export interface ValidationResult {
  isValid: boolean;
  errors: string[];
  warnings: string[];
}

export interface TemplateOptions {
  /** Scales font sizes and line heights; 1.0 = 11pt body */
  multiplier?: number;
}

export interface ResumeTemplate {
  name: string;
  description: string;
  render(resume: Resume, options?: TemplateOptions): string;
  validate(resume: Resume): ValidationResult;
}
