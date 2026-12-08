/**
 * Builds EnhancementResult metadata from AI review/modify responses.
 */

import type {
  EnhancementResult,
  Improvement,
  ImprovementNote,
  KeywordSuggestion,
  AtsScore,
  ChangeDetail,
} from '@resume-types/enhancement.types';
import type { Resume } from '@resume-types/resume.types';
import type { ParsedJobDescription } from '@resume-types/job.types';
import type { ModifyResponse } from './types';
import { validateAtsCompliance } from '@services/atsValidator';
import { computeKeywordCoverage, isTermCovered } from '@services/ai/keywordCoverage';
import { logger } from '@utils/logger';

export function buildEnhancementResult(
  originalResume: Resume,
  response: ModifyResponse,
  parsedJob: ParsedJobDescription
): EnhancementResult {
  const enhancedResume = filterEnhancedResumeSections(
    originalResume,
    response.enhancedResume
  );

  const changes = trackChanges(originalResume, enhancedResume);
  const improvements = generateImprovements(changes, response.improvements);
  const keywordSuggestions = generateKeywordSuggestions(parsedJob, enhancedResume);
  const keywordCoverage = computeKeywordCoverage(originalResume, enhancedResume, parsedJob);
  const missingSkills = keywordCoverage.required.missing;

  const atsScoreBefore = validateAtsCompliance(originalResume).score;
  const atsScoreAfter = validateAtsCompliance(enhancedResume).score;
  const atsScore: AtsScore = {
    before: atsScoreBefore,
    after: atsScoreAfter,
    improvement: atsScoreAfter - atsScoreBefore,
  };

  const recommendations = generateRecommendations(
    originalResume,
    enhancedResume,
    parsedJob,
    missingSkills,
    response.reasoning
  );

  return {
    originalResume,
    enhancedResume,
    improvements,
    keywordSuggestions,
    missingSkills,
    atsScore,
    keywordCoverage,
    recommendations: [
      ...recommendations,
      ...response.rejectedEdits.map(edit => `Skipped edit to ${edit.path}: ${edit.reason}`),
    ],
    rejectedEdits: response.rejectedEdits,
  };
}

export function filterEnhancedResumeSections(
  originalResume: Resume,
  enhancedResume: Resume
): Resume {
  const filtered: Resume = {
    personalInfo: enhancedResume.personalInfo,
    experience: enhancedResume.experience,
  };

  if ('summary' in originalResume && originalResume.summary !== undefined) {
    filtered.summary = enhancedResume.summary ?? originalResume.summary;
  }

  if ('education' in originalResume && originalResume.education !== undefined) {
    filtered.education = enhancedResume.education ?? originalResume.education;
  }

  if ('skills' in originalResume && originalResume.skills !== undefined) {
    filtered.skills = enhancedResume.skills ?? originalResume.skills;
  }

  if ('projects' in originalResume && originalResume.projects !== undefined) {
    filtered.projects = enhancedResume.projects ?? originalResume.projects;
  }

  if ('certifications' in originalResume && originalResume.certifications !== undefined) {
    filtered.certifications = enhancedResume.certifications ?? originalResume.certifications;
  }

  if ('languages' in originalResume && originalResume.languages !== undefined) {
    filtered.languages = enhancedResume.languages ?? originalResume.languages;
  }

  if ('awards' in originalResume && originalResume.awards !== undefined) {
    filtered.awards = enhancedResume.awards ?? originalResume.awards;
  }

  const originalSections = Object.keys(originalResume).filter(key => key !== 'personalInfo');
  const enhancedSections = Object.keys(enhancedResume).filter(key => key !== 'personalInfo');
  const filteredOut = enhancedSections.filter(section => !originalSections.includes(section));

  if (filteredOut.length > 0) {
    logger.warn(`Filtered out sections that were not in original resume: ${filteredOut.join(', ')}`);
  }

  return filtered;
}

export function trackChanges(original: Resume, enhanced: Resume): ChangeDetail[] {
  const changes: ChangeDetail[] = [];

  if (original.experience && enhanced.experience) {
    for (let i = 0; i < Math.max(original.experience.length, enhanced.experience.length); i++) {
      const origExp = original.experience[i];
      const enhExp = enhanced.experience[i];

      if (!origExp && enhExp) {
        logger.warn(`New experience added at index ${i}: ${enhExp.company}`);
        continue;
      }

      if (origExp && !enhExp) {
        logger.warn(`Experience removed at index ${i}: ${origExp.company}`);
        continue;
      }

      if (origExp && enhExp) {
        const origBullets = origExp.bulletPoints || [];
        const enhBullets = enhExp.bulletPoints || [];

        for (let j = 0; j < Math.max(origBullets.length, enhBullets.length); j++) {
          const origBullet = origBullets[j];
          const enhBullet = enhBullets[j];

          if (origBullet !== enhBullet) {
            changes.push({
              old: origBullet || '',
              new: enhBullet || '',
              section: `experience[${i}].bulletPoints[${j}]`,
              type: 'bulletPoint',
            });
          }
        }

        if (origExp.role !== enhExp.role) {
          changes.push({
            old: origExp.role,
            new: enhExp.role || '',
            section: `experience[${i}].role`,
            type: 'bulletPoint',
          });
        }
      }
    }
  }

  if (original.skills && enhanced.skills) {
    const origSkills = flattenSkills(original.skills);
    const enhSkills = flattenSkills(enhanced.skills);

    const origSkillsStr = origSkills.join(', ');
    const enhSkillsStr = enhSkills.join(', ');

    if (origSkillsStr !== enhSkillsStr) {
      changes.push({
        old: origSkillsStr,
        new: enhSkillsStr,
        section: 'skills',
        type: 'skill',
      });
    }
  }

  if (original.summary && enhanced.summary && original.summary !== enhanced.summary) {
    changes.push({
      old: original.summary,
      new: enhanced.summary,
      section: 'summary',
      type: 'summary',
    });
  }

  return changes;
}

export function flattenSkills(skills: Resume['skills']): string[] {
  if (!skills) return [];

  if (typeof skills === 'object' && skills !== null && 'categories' in skills) {
    const skillsObj = skills as { categories?: Array<{ items?: string[] }> };
    if (Array.isArray(skillsObj.categories)) {
      const allSkills: string[] = [];
      for (const category of skillsObj.categories) {
        if (category.items && Array.isArray(category.items)) {
          allSkills.push(...category.items);
        }
      }
      return allSkills;
    }
  }

  return [];
}

/**
 * Build the improvement list from the real diff. The AI contributes only the
 * reason for each change; its claimed before/after text is ignored, and
 * improvements it lists for changes that were not actually made are dropped.
 */
export function generateImprovements(
  changes: ChangeDetail[],
  aiNotes: ImprovementNote[] = []
): Improvement[] {
  const used = new Set<ImprovementNote>();

  const improvements = changes.map(change => {
    const section = change.section || 'unknown';
    const note = aiNotes.find(
      n => n.section === section || (section === 'skills' && n.type === 'skill')
    );
    if (note) used.add(note);

    return {
      type: change.type || 'bulletPoint',
      section,
      original: change.old,
      suggested: change.new,
      reason: note?.reason || 'Enhanced to better match job requirements',
    };
  });

  const unbacked = aiNotes.filter(n => !used.has(n) && !(n.type === 'skill' && changes.some(c => c.section === 'skills')));
  if (unbacked.length > 0) {
    logger.warn(
      `Ignored ${unbacked.length} AI-reported improvement(s) with no matching change: ${unbacked.map(n => n.section).join(', ')}`
    );
  }

  return improvements;
}

export function generateKeywordSuggestions(
  parsedJob: ParsedJobDescription,
  enhancedResume: Resume
): KeywordSuggestion[] {
  const suggestions: KeywordSuggestion[] = [];

  for (const keyword of parsedJob.keywords) {
    if (!isTermCovered(keyword, enhancedResume)) {
      suggestions.push({
        keyword,
        category: 'technical',
        suggestedPlacement: ['bulletPoints', 'summary'],
        importance: parsedJob.requiredSkills.some(r => r.toLowerCase() === keyword.toLowerCase()) ? 'high' : 'medium',
      });
    }
  }

  return suggestions;
}

export function identifyMissingSkills(requiredSkills: string[], resume: Resume): string[] {
  return (requiredSkills ?? []).filter(skill => !isTermCovered(skill, resume));
}

export function generateRecommendations(
  original: Resume,
  enhanced: Resume,
  parsedJob: ParsedJobDescription,
  missingSkills: string[],
  aiReasoning?: string
): string[] {
  const recommendations: string[] = [];

  if (aiReasoning) {
    recommendations.push(aiReasoning);
  }

  if (missingSkills.length > 0) {
    recommendations.push(
      `Consider adding these skills to your resume: ${missingSkills.join(', ')}`
    );
  }

  const keywordSuggestions = generateKeywordSuggestions(parsedJob, enhanced);
  if (keywordSuggestions.length > 0) {
    const highPriorityKeywords = keywordSuggestions
      .filter(ks => ks.importance === 'high')
      .map(ks => ks.keyword);

    if (highPriorityKeywords.length > 0) {
      recommendations.push(
        `Incorporate these high-priority keywords: ${highPriorityKeywords.join(', ')}`
      );
    }
  }

  const coverage = computeKeywordCoverage(original, enhanced, parsedJob);
  if (coverage.required.total > 0) {
    recommendations.push(
      `Required skills mentioned: ${coverage.required.before}/${coverage.required.total} → ${coverage.required.after}/${coverage.required.total}`
    );
  }
  if (coverage.required.newlyCovered.length > 0) {
    recommendations.push(
      `Newly mentioned required skills (confirm you have them): ${coverage.required.newlyCovered.join(', ')}`
    );
  }

  const atsScoreBefore = validateAtsCompliance(original).score;
  const atsScoreAfter = validateAtsCompliance(enhanced).score;
  if (atsScoreAfter < atsScoreBefore) {
    recommendations.push(
      `Warning: ATS formatting score decreased from ${atsScoreBefore} to ${atsScoreAfter}. Review changes carefully.`
    );
  }

  return recommendations;
}
