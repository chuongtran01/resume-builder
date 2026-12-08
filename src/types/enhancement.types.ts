import type { Resume } from '@resume-types/resume.types';

export interface Improvement {
  type: 'bulletPoint' | 'summary' | 'skill' | 'keyword';
  section: string;
  original: string;
  suggested: string;
  reason: string;
}

/**
 * The AI's explanation for one change. Before/after text is taken from the
 * actual resume diff, never from the model.
 */
export interface ImprovementNote {
  type: Improvement['type'];
  /** Resume path of the change, e.g. "experience[0].bulletPoints[1]", "summary", "skills" */
  section: string;
  reason: string;
}

export interface KeywordSuggestion {
  keyword: string;
  category: string;
  /** Resume sections where the keyword could go */
  suggestedPlacement: string[];
  importance: 'high' | 'medium' | 'low';
}

/** Scores are 0-100 */
export interface AtsScore {
  before: number;
  after: number;
  improvement: number;
}

/** Coverage of one group of job skills by the resume */
export interface CoverageStat {
  /** Number of skills the job lists in this group */
  total: number;
  /** Skills found in the original resume */
  before: number;
  /** Skills found in the enhanced resume */
  after: number;
  /** Skills that appear only in the enhanced resume (verify these are genuinely supported) */
  newlyCovered: string[];
  /** Skills the enhanced resume still does not mention (real gaps) */
  missing: string[];
}

/** How well the resume covers the job's stated skills */
export interface KeywordCoverage {
  required: CoverageStat;
  preferred: CoverageStat;
}

export interface EnhancementResult {
  originalResume: Resume;
  enhancedResume: Resume;
  improvements: Improvement[];
  keywordSuggestions: KeywordSuggestion[];
  /** Required skills the enhanced resume still does not mention */
  missingSkills: string[];
  /** ATS formatting/structure score (does not measure job match) */
  atsScore: AtsScore;
  /** Job-match measure: which required/preferred skills the resume mentions */
  keywordCoverage: KeywordCoverage;
  recommendations: string[];
  /** Edits the model proposed that were dropped (unsupported claims, out of scope, invalid) */
  rejectedEdits: Array<{ path: string; reason: string }>;
}

/** One before/after change shown in the report */
export interface ChangeDetail {
  old: string;
  new: string;
  section?: string;
  type?: 'bulletPoint' | 'skill' | 'summary' | 'keyword';
}

/** The enhanced resume plus what the Markdown report needs */
export interface EnhancedResumeOutput {
  updatedResume: Resume;
  suggestions: string[];
  /** High-importance job keywords that the enhanced resume contains */
  highlightedSkills: string[];
  changesSummary: string;
  changesDetail: ChangeDetail[];
  pdfPath: string;
  mdPath: string;
}
