/** Job description types */

/** Structured requirements extracted from a job posting */
export interface ParsedJobDescription {
  /** ATS-relevant terms (technologies, tools, methods, domain terms) */
  keywords: string[];
  requiredSkills: string[];
  /** Nice to have */
  preferredSkills: string[];
  /** e.g., "3-5 years", "Senior", "Entry-level" */
  experienceLevel?: string;
  jobTitle?: string;
  company?: string;
  requirements: string[];
  /** Day-to-day responsibilities */
  responsibilities?: string[];
  /** Industry or product area */
  domain?: string;
  /** Original job posting text, so the AI sees nuance the structured fields drop */
  rawText?: string;
}
