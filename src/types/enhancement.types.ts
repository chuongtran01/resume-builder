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
  suggestedPlacement: string[];
  importance: 'high' | 'medium' | 'low';
}

/** Scores are 0-100 */
export interface AtsScore {
  before: number;
  after: number;
  improvement: number;
}

export interface CoverageStat {
  total: number;
  /** Job skills found in the original resume */
  before: number;
  /** Job skills found in the enhanced resume */
  after: number;
  /** Skills that appear only in the enhanced resume (verify these are genuinely supported) */
  newlyCovered: string[];
  missing: string[];
}

export interface KeywordCoverage {
  required: CoverageStat;
  preferred: CoverageStat;
}

export interface EnhancementResult {
  originalResume: Resume;
  enhancedResume: Resume;
  improvements: Improvement[];
  keywordSuggestions: KeywordSuggestion[];
  missingSkills: string[];
  /** ATS formatting/structure score (does not measure job match) */
  atsScore: AtsScore;
  /** Job-match measure: which required/preferred skills the resume mentions */
  keywordCoverage: KeywordCoverage;
  recommendations: string[];
  /** Edits the model proposed that were dropped (unsupported claims, out of scope, invalid) */
  rejectedEdits: Array<{ path: string; reason: string }>;
}

export interface ChangeDetail {
  old: string;
  new: string;
  section?: string;
  type?: 'bulletPoint' | 'skill' | 'summary' | 'keyword';
}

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
