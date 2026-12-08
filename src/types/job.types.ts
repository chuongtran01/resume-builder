/**
 * Job description types
 */

/**
 * Structured requirements extracted from a job posting
 */
export interface ParsedJobDescription {
  /** ATS-relevant terms (technologies, tools, methods, domain terms) */
  keywords: string[];
  /** Required skills and qualifications */
  requiredSkills: string[];
  /** Preferred skills (nice to have) */
  preferredSkills: string[];
  /** Experience level (e.g., "3-5 years", "Senior", "Entry-level") */
  experienceLevel?: string;
  /** Job title if found */
  jobTitle?: string;
  /** Company name if found */
  company?: string;
  /** List of requirement strings */
  requirements: string[];
  /** Day-to-day responsibilities */
  responsibilities?: string[];
  /** Industry or product area */
  domain?: string;
  /** Original job posting text, so the AI sees nuance the structured fields drop */
  rawText?: string;
}
