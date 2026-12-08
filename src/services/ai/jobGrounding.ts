/**
 * Guards against LLM job-description extraction inventing terms.
 *
 * Skills and keywords are later treated as facts about what the job wants, so
 * any term the posting does not literally contain is dropped.
 */

import type { ParsedJobDescription } from '@resume-types/job.types';
import { logger } from '@utils/logger';

export function normalize(text: string): string {
  return text.toLowerCase().replace(/\s+/g, ' ');
}

/** True when the term appears in the posting (case/whitespace-insensitive, on word boundaries). */
export function appearsInText(term: string, normalizedText: string): boolean {
  const needle = normalize(term).trim();
  if (!needle) return false;

  const escaped = needle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  // \b fails next to symbols such as "C++" or ".NET", so use explicit non-word lookarounds
  return new RegExp(`(?<![a-z0-9])${escaped}(?![a-z0-9])`, 'i').test(normalizedText);
}

function dedupe(items: string[]): string[] {
  const seen = new Set<string>();
  return items
    .map(item => item.trim())
    .filter(item => {
      const key = item.toLowerCase();
      if (!item || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

/**
 * Keep only skills/keywords that appear in the posting, make sure every skill
 * is also a keyword, and attach the raw text.
 */
export function groundParsedJob(
  parsed: ParsedJobDescription,
  jobDescription: string
): ParsedJobDescription {
  const text = normalize(jobDescription);
  const dropped: string[] = [];

  const keep = (terms: string[]): string[] =>
    dedupe(terms).filter(term => {
      const ok = appearsInText(term, text);
      if (!ok) dropped.push(term);
      return ok;
    });

  const requiredSkills = keep(parsed.requiredSkills);
  const requiredKeys = new Set(requiredSkills.map(s => s.toLowerCase()));
  const preferredSkills = keep(parsed.preferredSkills).filter(s => !requiredKeys.has(s.toLowerCase()));
  const keywords = dedupe([...keep(parsed.keywords), ...requiredSkills, ...preferredSkills]).sort();

  if (dropped.length > 0) {
    logger.warn(`Dropped ${dropped.length} extracted term(s) not found in the job posting: ${dropped.join(', ')}`);
  }

  return {
    ...parsed,
    keywords,
    requiredSkills,
    preferredSkills,
    rawText: jobDescription,
  };
}
