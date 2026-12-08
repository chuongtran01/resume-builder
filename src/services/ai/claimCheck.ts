/**
 * Checks the text of a single AI edit for claims the original resume does not
 * support. The model's main failure mode is copying job keywords into the
 * resume, so the core rule is novelty: a job term, a new proper-noun-looking
 * name, or a number may only appear in edited text if the original resume
 * already contains it. Years-of-experience claims can't be inflated either.
 *
 * It cannot judge wording that inflates scope without adding a new term
 * ("worked on" -> "led"); the person reviewing the report is the backstop.
 */

import type { ParsedJobDescription } from '@resume-types/job.types';
import type { Resume } from '@resume-types/resume.types';
import { appearsInText, normalize } from '@services/ai/jobGrounding';
import { resumeContentText } from '@services/ai/keywordCoverage';

export type JobTerms = Pick<ParsedJobDescription, 'keywords' | 'requiredSkills' | 'preferredSkills'>;

export interface ClaimContext {
  original: Resume;
  /** Normalized text of everything on the original resume except contact details */
  originalText: string;
  job: JobTerms;
}

export function createClaimContext(original: Resume, job: JobTerms): ClaimContext {
  return { original, originalText: resumeContentText(original), job };
}

/** Names that look like tools or products: capitalized, not at the start of a sentence. */
const NAME_PATTERN = /\b[A-Z][A-Za-z0-9]*(?:[.+#][A-Za-z0-9]*)*/g;

/** True when the original resume mentions the term (whole-term, case-insensitive). */
export function isInOriginal(term: string, ctx: ClaimContext): boolean {
  return appearsInText(term, ctx.originalText);
}

/** Reasons the new text is not supported by the original resume; empty when it is. */
export function unsupportedClaims(newText: string, ctx: ClaimContext): string[] {
  const normalized = normalize(newText);
  const problems = new Map<string, string>();

  for (const term of [...ctx.job.keywords, ...ctx.job.requiredSkills, ...ctx.job.preferredSkills]) {
    if (appearsInText(term, normalized) && !isInOriginal(term, ctx)) {
      problems.set(term.toLowerCase(), `"${term}" is not mentioned in the original resume`);
    }
  }

  for (const match of newText.matchAll(NAME_PATTERN)) {
    const before = newText.slice(0, match.index).trimEnd();
    // A capitalized first word of a sentence is just grammar
    if (before === '' || /[.!?:;]$/.test(before)) continue;
    const name = match[0].replace(/\.$/, '');
    if (name.length > 1 && !isInOriginal(name, ctx) && !problems.has(name.toLowerCase())) {
      problems.set(name.toLowerCase(), `"${name}" is not mentioned in the original resume`);
    }
  }

  for (const num of new Set(newText.match(/\d+/g) ?? [])) {
    if (!isInOriginal(num, ctx)) {
      problems.set(`#${num}`, `the number "${num}" is not in the original resume`);
    }
  }

  return [...problems.values()];
}

function yearsOfExperience(resume: Resume): number {
  let months = 0;
  for (const exp of resume.experience ?? []) {
    if (!exp.startDate || !exp.endDate) continue;
    const start = new Date(exp.startDate);
    const end = exp.endDate === 'Present' ? new Date() : new Date(exp.endDate);
    months += Math.max(0, (end.getFullYear() - start.getFullYear()) * 12 + (end.getMonth() - start.getMonth()));
  }
  return Math.floor(months / 12);
}

/** A summary may not claim more years than the original summary or the resume's dates support. */
export function inflatedYearsClaim(newSummary: string, ctx: ClaimContext): string | undefined {
  const pattern = /(\d+)\+?\s*(?:years?|yrs?)\s+(?:of\s+)?experience/i;
  const claimed = Number(pattern.exec(newSummary)?.[1] ?? 0);
  const allowed = Math.max(
    Number(pattern.exec(ctx.original.summary ?? '')?.[1] ?? 0),
    yearsOfExperience(ctx.original)
  );
  return claimed > allowed
    ? `it claims ${claimed} years of experience but the resume shows ${allowed}`
    : undefined;
}
