/**
 * Patch-style resume edits.
 *
 * The modify step returns a list of small edits instead of a whole resume.
 * Edits are applied to a copy of the original, and anything the model was not
 * asked to touch, or that does not address a real field, is rejected. This
 * makes unrequested changes structurally impossible.
 */

import type { ImprovementNote } from '@resume-types/enhancement.types';
import type { Resume } from '@resume-types/resume.types';
import type { PrioritizedAction } from '@services/ai/types';
import {
  createClaimContext,
  inflatedYearsClaim,
  isInOriginal,
  unsupportedClaims,
  type ClaimContext,
  type JobTerms,
} from '@services/ai/claimCheck';

export type ResumeChangeOp = 'replace' | 'add' | 'reorder';

export interface ResumeChange {
  op: ResumeChangeOp;
  /** Exact path from the editable-items listing, e.g. "experience[0].bulletPoints[1]" */
  path: string;
  /** New text for replace/add */
  value?: string;
  /** For reorder: permutation of the existing item indices */
  order?: number[];
  reason: string;
}

export interface RejectedChange {
  change: ResumeChange;
  reason: string;
}

export interface PatchResult {
  resume: Resume;
  applied: ResumeChange[];
  rejected: RejectedChange[];
  /** One note per applied change, addressed by the path the change produced */
  notes: ImprovementNote[];
}

const SUMMARY = /^summary$/;
const BULLET = /^experience\[(\d+)\]\.bulletPoints\[(\d+)\]$/;
const BULLETS = /^experience\[(\d+)\]\.bulletPoints$/;
const SKILL_ITEMS = /^skills\.categories\[(\d+)\]\.items$/;

/** Text of every item the model may edit, with the exact path to use. */
export function listEditableItems(resume: Resume): string {
  const lines: string[] = [];

  if (resume.summary) {
    lines.push(`summary: ${JSON.stringify(resume.summary)}`);
  }

  resume.experience.forEach((exp, i) => {
    lines.push(`experience[${i}] (${exp.role} at ${exp.company}):`);
    lines.push(`  list path for "add": experience[${i}].bulletPoints`);
    exp.bulletPoints.forEach((bullet, j) => {
      lines.push(`  experience[${i}].bulletPoints[${j}]: ${JSON.stringify(bullet)}`);
    });
  });

  if (resume.skills && typeof resume.skills === 'object' && Array.isArray(resume.skills.categories)) {
    resume.skills.categories.forEach((cat, k) => {
      lines.push(`skills.categories[${k}].items (${cat.name}): ${JSON.stringify(cat.items)}`);
    });
  }

  return lines.join('\n');
}

/**
 * Sections the review asked the modify step to work on ("experience",
 * "experience[0]", "experience[0].bulletPoints", "skills", "summary").
 * Returns undefined when none are recognizable, meaning no restriction.
 */
export function allowedSectionsFromReview(actions: PrioritizedAction[]): string[] | undefined {
  const sections = actions
    .map(action => action.section.trim().replace(/^\$?\.?/, ''))
    .filter(section => /^(summary|experience|skills)(\[\d+\]|\.|$)/.test(section));

  return sections.length > 0 ? sections : undefined;
}

function isAllowed(path: string, sections?: string[]): boolean {
  if (!sections) return true;
  return sections.some(section => {
    if (path === section) return true;
    // "experience" covers experience[0]...; "experience[0]" covers experience[0].bulletPoints[1]
    return path.startsWith(`${section}.`) || path.startsWith(`${section}[`);
  });
}

function cleanText(value: string | undefined): string | undefined {
  const text = value?.replace(/\s+/g, ' ').trim();
  return text ? text : undefined;
}

export interface PatchOptions {
  /** Sections the review asked the model to work on; undefined means no restriction */
  allowedSections?: string[];
  /** Job terms used to spot keywords the model copied in without support */
  job: JobTerms;
}

/**
 * Apply edits to a copy of the original. Each edit is judged on its own, so a
 * bad edit is rejected without affecting the others.
 */
export function applyResumePatch(
  original: Resume,
  changes: ResumeChange[],
  { allowedSections, job }: PatchOptions
): PatchResult {
  const ctx: ClaimContext = createClaimContext(original, job);
  const resume = JSON.parse(JSON.stringify(original)) as Resume;
  const applied: ResumeChange[] = [];
  const rejected: RejectedChange[] = [];
  const notes: ImprovementNote[] = [];

  const reject = (change: ResumeChange, reason: string): void => {
    rejected.push({ change, reason });
  };
  const accept = (change: ResumeChange, type: ImprovementNote['type'], section: string): void => {
    applied.push(change);
    notes.push({ type, section, reason: change.reason });
  };

  /** Why the text is not supported by the original resume, or undefined if it is */
  const unsupportedReason = (text: string, isSummary = false): string | undefined => {
    const problems = unsupportedClaims(text, ctx);
    const years = isSummary ? inflatedYearsClaim(text, ctx) : undefined;
    if (years) problems.push(years);
    return problems.length > 0 ? `not supported by the original resume: ${problems.join('; ')}` : undefined;
  };

  for (const change of changes) {
    const path = change.path.trim();

    if (!isAllowed(path, allowedSections)) {
      reject(change, 'path was not part of the review actions');
      continue;
    }

    if (SUMMARY.test(path)) {
      const value = cleanText(change.value);
      if (change.op !== 'replace' || !value) {
        reject(change, 'summary only supports replace with non-empty text');
      } else if (!resume.summary) {
        reject(change, 'resume has no summary to replace');
      } else if (value === resume.summary) {
        reject(change, 'no change');
      } else if (unsupportedReason(value, true)) {
        reject(change, unsupportedReason(value, true)!);
      } else {
        resume.summary = value;
        accept(change, 'summary', 'summary');
      }
      continue;
    }

    let match = BULLET.exec(path);
    if (match) {
      const exp = resume.experience[Number(match[1])];
      const index = Number(match[2]);
      const value = cleanText(change.value);
      if (change.op !== 'replace' || !value) {
        reject(change, 'a bullet supports replace with non-empty text');
      } else if (!exp || index >= exp.bulletPoints.length) {
        reject(change, 'bullet does not exist');
      } else if (exp.bulletPoints[index] === value) {
        reject(change, 'no change');
      } else if (unsupportedReason(value)) {
        reject(change, unsupportedReason(value)!);
      } else {
        exp.bulletPoints[index] = value;
        accept(change, 'bulletPoint', path);
      }
      continue;
    }

    match = BULLETS.exec(path);
    if (match) {
      const exp = resume.experience[Number(match[1])];
      const value = cleanText(change.value);
      if (change.op !== 'add' || !value) {
        reject(change, 'a bullet list supports add with non-empty text');
      } else if (!exp) {
        reject(change, 'experience entry does not exist');
      } else if (unsupportedReason(value)) {
        reject(change, unsupportedReason(value)!);
      } else {
        exp.bulletPoints.push(value);
        accept(change, 'bulletPoint', `${path}[${exp.bulletPoints.length - 1}]`);
      }
      continue;
    }

    match = SKILL_ITEMS.exec(path);
    if (match) {
      const skills = resume.skills;
      const category = skills && typeof skills === 'object' ? skills.categories?.[Number(match[1])] : undefined;
      if (!category) {
        reject(change, 'skill category does not exist');
      } else if (change.op === 'add') {
        const value = cleanText(change.value);
        if (!value) {
          reject(change, 'add needs non-empty text');
        } else if (category.items.some(item => item.toLowerCase() === value.toLowerCase())) {
          reject(change, 'skill already listed');
        } else if (!isInOriginal(value, ctx)) {
          reject(change, `skill "${value}" is not mentioned anywhere in the original resume`);
        } else {
          category.items.push(value);
          accept(change, 'skill', 'skills');
        }
      } else if (change.op === 'reorder') {
        const order = change.order;
        const n = category.items.length;
        const valid =
          Array.isArray(order) &&
          order.length === n &&
          new Set(order).size === n &&
          order.every(i => Number.isInteger(i) && i >= 0 && i < n);
        if (!valid) {
          reject(change, `order must be a permutation of 0..${n - 1}`);
        } else if (order.every((value, position) => value === position)) {
          reject(change, 'no change');
        } else {
          category.items = order.map(i => category.items[i]!);
          accept(change, 'skill', 'skills');
        }
      } else {
        reject(change, 'skills support add or reorder');
      }
      continue;
    }

    reject(change, 'path does not address an editable field');
  }

  return { resume, applied, rejected, notes };
}
