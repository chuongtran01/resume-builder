/**
 * Truthfulness validator.
 *
 * Checks an enhanced resume against the original for content the model should
 * not have added: unrelated skills or technologies, fabricated metrics,
 * inflated experience claims, and changed identity fields. Generic terms that
 * restate existing work (e.g. React -> "frontend development") are allowed.
 */

import type { Resume } from '@resume-types/resume.types';
import { flattenSkills } from '@services/ai/enhancementResultBuilder';

export interface TruthfulnessResult {
  isTruthful: boolean;
  /** One human-readable line per violation; also fed back to the model on retry */
  errors: string[];
}

/**
 * Technology inference patterns: maps a technology to generic terms that merely
 * restate work in it. Specific tools, protocols and architectures never belong here.
 */
const INFERENCE_PATTERNS: Record<string, string[]> = {
  // Backend technologies
  'java': ['backend development', 'server-side programming', 'enterprise applications'],
  'spring': ['backend development', 'enterprise applications'],
  'node.js': ['backend development', 'server-side programming', 'javascript'],
  'python': ['data science', 'automation', 'scripting', 'backend development', 'machine learning'],
  'django': ['web development', 'backend development', 'python'],
  'flask': ['web development', 'backend development', 'python'],

  // Frontend technologies
  'react': ['frontend development', 'user interface', 'client-side applications', 'component-based architecture'],
  'vue': ['frontend development', 'user interface', 'client-side applications'],
  'angular': ['frontend development', 'user interface', 'client-side applications', 'typescript'],
  'javascript': ['frontend development', 'web development', 'client-side programming'],
  'typescript': ['frontend development', 'type safety', 'javascript'],

  // Cloud & DevOps
  'aws': ['cloud infrastructure', 'cloud services', 'cloud deployment', 'devops'],
  'azure': ['cloud infrastructure', 'cloud services', 'cloud deployment', 'devops'],
  'gcp': ['cloud infrastructure', 'cloud services', 'cloud deployment', 'devops'],
  'docker': ['containerization', 'container orchestration', 'devops', 'deployment'],
  'kubernetes': ['container orchestration', 'devops', 'deployment', 'scalability'],

  // Databases
  'postgresql': ['database management', 'sql', 'relational database'],
  'mysql': ['database management', 'sql', 'relational database'],
  'mongodb': ['database management', 'nosql', 'document database'],
  'redis': ['caching', 'in-memory database', 'performance optimization'],

  // Data Science
  'pandas': ['data analysis', 'data processing', 'python'],
  'numpy': ['data analysis', 'numerical computing', 'python'],
  'tensorflow': ['machine learning', 'deep learning', 'ai'],
  'pytorch': ['machine learning', 'deep learning', 'ai'],
};

/**
 * Specific architecture/protocol terms. Never inferable: they are flagged
 * whenever they are not already present in the original resume.
 */
const SPECIFIC_TERMS = ['restful api', 'rest api', 'microservice', 'graphql', 'grpc', 'kafka', 'serverless'];

/** Check if a skill/term can be reasonably inferred from existing skills */
function canInferTerm(term: string, existingSkills: string[]): boolean {
  const termLower = term.toLowerCase();
  const existingSkillsLower = existingSkills.map(s => s.toLowerCase());

  // Check if term is already present
  if (existingSkillsLower.some(s => s.includes(termLower) || termLower.includes(s))) {
    return true;
  }

  // Check inference patterns
  for (const [tech, inferredTerms] of Object.entries(INFERENCE_PATTERNS)) {
    const techLower = tech.toLowerCase();

    // If existing skill matches a technology pattern
    if (existingSkillsLower.some(s => {
      const sLower = s.toLowerCase();
      return sLower === techLower || sLower.includes(techLower) || techLower.includes(sLower);
    })) {
      // Check if the term matches any inferred terms for that technology
      if (inferredTerms.some(inferred => {
        const inferredLower = inferred.toLowerCase();
        // Exact match or substring match
        return termLower === inferredLower ||
          termLower.includes(inferredLower) ||
          inferredLower.includes(termLower);
      })) {
        return true;
      }
    }

    // If term matches a technology pattern
    if (termLower === techLower || termLower.includes(techLower) || techLower.includes(termLower)) {
      // Check if any existing skill matches inferred terms for that technology
      if (existingSkillsLower.some(s => {
        const sLower = s.toLowerCase();
        return inferredTerms.some(inferred => {
          const inferredLower = inferred.toLowerCase();
          return sLower === inferredLower ||
            sLower.includes(inferredLower) ||
            inferredLower.includes(sLower);
        });
      })) {
        return true;
      }
    }
  }

  return false;
}

/** Extract technologies mentioned in text */
function extractTechnologies(text: string): string[] {
  const technologies: string[] = [];
  const textLower = text.toLowerCase();

  // Common non-tech words to filter out
  const commonWords = new Set(['built', 'developed', 'created', 'designed', 'implemented', 'improved', 'managed', 'led', 'worked', 'used', 'utilized']);

  // Specific terms that must never appear unless the original already had them
  for (const term of SPECIFIC_TERMS) {
    if (textLower.includes(term)) {
      technologies.push(term);
    }
  }

  // Check against inference patterns (including inferred terms)
  for (const [tech, inferredTerms] of Object.entries(INFERENCE_PATTERNS)) {
    if (textLower.includes(tech.toLowerCase())) {
      technologies.push(tech);
    }
    // Also check if any inferred terms appear in the text
    for (const inferred of inferredTerms) {
      const inferredLower = inferred.toLowerCase();
      if (textLower.includes(inferredLower) && !commonWords.has(inferredLower)) {
        technologies.push(inferred);
      }
    }
  }

  // Also look for common tech terms (capitalized words that might be technologies)
  // But filter out common verbs and non-tech words
  const techPattern = /\b([A-Z][a-z]+(?:\.[a-z]+)?)\b/g;
  const matches: string[] = [];
  for (const m of text.matchAll(techPattern)) {
    // A capitalized first word of a sentence is just grammar, not a technology
    const before = text.slice(0, m.index).trimEnd();
    if (before === '' || /[.!?:;]$/.test(before)) continue;
    matches.push(m[1]!);
  }
  if (matches.length > 0) {
    for (const match of matches) {
      const matchLower = match.toLowerCase();
      // Only include if it's not a common word and looks like a technology
      if (!commonWords.has(matchLower) && match.length > 2) {
        technologies.push(match);
      }
    }
  }

  // Dedupe case-insensitively so one fabricated term yields one error
  return [...new Map(technologies.map(t => [t.toLowerCase(), t])).values()];
}


const metricPattern = (num: string): RegExp =>
  new RegExp(`(?:\\b${num}\\s?%|\\b${num} percent|by ${num}\\b|of ${num}\\b)`, 'i');

function originalTechnologies(original: Resume): Set<string> {
  const techs = new Set<string>();
  for (const exp of original.experience ?? []) {
    exp.bulletPoints?.forEach(bullet => extractTechnologies(bullet).forEach(t => techs.add(t.toLowerCase())));
  }
  flattenSkills(original.skills).forEach(skill => techs.add(skill.toLowerCase()));
  return techs;
}

function isKnownTech(tech: string, known: Set<string>): boolean {
  const lower = tech.toLowerCase();
  return [...known].some(k => k.includes(lower) || lower.includes(k)) || canInferTerm(tech, [...known]);
}

/** Roles, companies, dates and education must be exactly as in the original. */
function checkIdentity(original: Resume, enhanced: Resume, errors: string[]): void {
  const origExp = original.experience ?? [];
  const enhExp = enhanced.experience ?? [];

  if (enhExp.length > origExp.length) {
    errors.push(`Detected ${enhExp.length - origExp.length} new experience(s) that were not in the original resume`);
  }

  origExp.forEach((orig, i) => {
    const enh = enhExp[i];
    if (!enh) return;
    for (const field of ['company', 'role', 'startDate', 'endDate'] as const) {
      if (orig[field] && enh[field] && orig[field] !== enh[field]) {
        errors.push(`Experience[${i}]: ${field} changed from "${orig[field]}" to "${enh[field]}"`);
      }
    }
  });

  if (JSON.stringify(original.education ?? []) !== JSON.stringify(enhanced.education ?? [])) {
    errors.push('Education was changed');
  }
}

function checkSkills(original: Resume, enhanced: Resume, errors: string[]): void {
  const originalSkills = flattenSkills(original.skills);
  const originalLower = originalSkills.map(s => s.toLowerCase());

  for (const skill of flattenSkills(enhanced.skills)) {
    const lower = skill.toLowerCase();
    const isOriginal = originalLower.some(o => o.includes(lower) || lower.includes(o));
    if (!isOriginal && !canInferTerm(skill, originalSkills)) {
      errors.push(`Unrelated skill "${skill}" was added. This cannot be reasonably inferred from existing skills.`);
    }
  }
}

function checkBullets(original: Resume, enhanced: Resume, errors: string[]): void {
  const known = originalTechnologies(original);
  const origExp = original.experience ?? [];
  const enhExp = enhanced.experience ?? [];

  for (let i = 0; i < Math.min(origExp.length, enhExp.length); i++) {
    const origBullets = origExp[i]?.bulletPoints ?? [];
    const enhBullets = enhExp[i]?.bulletPoints ?? [];
    const origNumbers = new Set(origBullets.join(' ').match(/\d+/g) ?? []);

    enhBullets.forEach((bullet, j) => {
      if (bullet === origBullets[j]) return;
      const where = `Experience[${i}].bulletPoints[${j}]`;

      for (const tech of extractTechnologies(bullet)) {
        if (!isKnownTech(tech, known)) {
          errors.push(`${where}: Unrelated technology "${tech}" was added. This cannot be reasonably inferred.`);
        }
      }

      const isAdded = j >= origBullets.length;
      for (const num of bullet.match(/\d+/g) ?? []) {
        if (origNumbers.has(num)) continue;
        // Added bullets: any new number is suspect. Rewritten bullets: numbers used as metrics.
        if (isAdded) {
          errors.push(`${where}: Added bullet contains metric "${num}" that is not in the original`);
        } else if (metricPattern(num).test(bullet)) {
          errors.push(`${where}: Metric "${num}" appears to be fabricated (not in original)`);
        }
      }
    });
  }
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

function checkSummary(original: Resume, enhanced: Resume, errors: string[]): void {
  if (!original.summary || !enhanced.summary || original.summary === enhanced.summary) return;

  const yearsPattern = /(\d+)\+?\s*(?:years?|yrs?)\s+(?:of\s+)?experience/i;
  const claimed = Number(yearsPattern.exec(enhanced.summary)?.[1] ?? 0);
  const allowed = Math.max(Number(yearsPattern.exec(original.summary)?.[1] ?? 0), yearsOfExperience(enhanced));
  if (claimed > allowed) {
    errors.push(`Summary claims "${claimed} years of experience" but resume only shows ${allowed} years`);
  }

  // Skills, bullets and the original summary all count as evidence
  const known = originalTechnologies(original);
  extractTechnologies(original.summary).forEach(t => known.add(t.toLowerCase()));
  for (const tech of extractTechnologies(enhanced.summary)) {
    if (!isKnownTech(tech, known)) {
      errors.push(`Summary claims expertise in "${tech}" which is not in the original resume and cannot be reasonably inferred`);
    }
  }
}

export function validateTruthfulness(original: Resume, enhanced: Resume): TruthfulnessResult {
  const errors: string[] = [];

  checkIdentity(original, enhanced, errors);
  checkSkills(original, enhanced, errors);
  checkBullets(original, enhanced, errors);
  checkSummary(original, enhanced, errors);

  return { isTruthful: errors.length === 0, errors };
}
