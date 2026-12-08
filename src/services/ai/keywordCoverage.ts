/**
 * Job-match measure: how many of the job's required/preferred skills the
 * resume actually mentions, before and after enhancement.
 *
 * Matching is whole-term (so "Java" does not match "JavaScript") and runs over
 * the resume's content text, not just the skills section.
 */

import type { KeywordCoverage, CoverageStat } from '@resume-types/enhancement.types';
import type { ParsedJobDescription } from '@resume-types/job.types';
import type { Resume } from '@resume-types/resume.types';
import { appearsInText, normalize } from '@services/ai/jobGrounding';

function collectStrings(value: unknown, out: string[]): void {
  if (typeof value === 'string') {
    out.push(value);
  } else if (Array.isArray(value)) {
    value.forEach(item => collectStrings(item, out));
  } else if (value && typeof value === 'object') {
    Object.values(value).forEach(item => collectStrings(item, out));
  }
}

/** Normalized text of everything on the resume except contact details. */
export function resumeContentText(resume: Resume): string {
  const { personalInfo: _personalInfo, ...content } = resume;
  const strings: string[] = [];
  collectStrings(content, strings);
  return normalize(strings.join('\n'));
}

export function isTermCovered(term: string, resume: Resume): boolean {
  return appearsInText(term, resumeContentText(resume));
}

function stat(terms: string[], originalText: string, enhancedText: string): CoverageStat {
  const before = terms.filter(t => appearsInText(t, originalText));
  const after = terms.filter(t => appearsInText(t, enhancedText));
  const beforeSet = new Set(before);

  return {
    total: terms.length,
    before: before.length,
    after: after.length,
    newlyCovered: after.filter(t => !beforeSet.has(t)),
    missing: terms.filter(t => !appearsInText(t, enhancedText)),
  };
}

export function computeKeywordCoverage(
  original: Resume,
  enhanced: Resume,
  job: Pick<ParsedJobDescription, 'requiredSkills' | 'preferredSkills'>
): KeywordCoverage {
  const originalText = resumeContentText(original);
  const enhancedText = resumeContentText(enhanced);

  return {
    required: stat(job.requiredSkills, originalText, enhancedText),
    preferred: stat(job.preferredSkills, originalText, enhancedText),
  };
}
