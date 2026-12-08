/**
 * Unit tests for AI enhancement result building.
 */

import { buildEnhancementResult } from '../../../src/services/ai/enhancementResultBuilder';
import type { ModifyResponse } from '../../../src/services/ai/types';
import type { Resume } from '../../../src/types/resume.types';
import type { ParsedJobDescription } from '../../../src/types/job.types';

jest.mock('@services/atsValidator', () => ({
  validateAtsCompliance: jest.fn((resume: Resume) => ({
    score: JSON.stringify(resume).includes('React') ? 90 : 70,
  })),
}));

describe('enhancementResultBuilder', () => {
  const originalResume: Resume = {
    personalInfo: {
      name: 'John Doe',
      email: 'john@example.com',
      phone: '555-0100',
      location: 'Austin, TX',
    },
    summary: 'Software engineer',
    experience: [
      {
        company: 'Acme',
        role: 'Engineer',
        startDate: '2020-01',
        endDate: 'Present',
        location: 'Remote',
        bulletPoints: ['Built web applications'],
      },
    ],
    education: [
      {
        institution: 'University',
        degree: 'BS',
        field: 'Computer Science',
        startDate: '2015',
        endDate: '2019-05',
      },
    ],
    skills: {
      categories: [
        {
          name: 'Languages',
          items: ['JavaScript'],
        },
      ],
    },
    projects: [
      {
        name: 'Portfolio',
        bulletPoints: ['Built a TypeScript portfolio site'],
      },
    ],
  };

  const parsedJob: ParsedJobDescription = {
    keywords: ['React', 'TypeScript'],
    requiredSkills: ['React'],
    preferredSkills: ['TypeScript'],
    requirements: [],
  };

  it('filters sections that were not present in the original resume', () => {
    const response: ModifyResponse = {
      enhancedResume: {
        ...originalResume,
        awards: [
          {
            name: 'Generated Award',
            issuer: 'AI',
            date: '2026-01',
            description: 'This section should not be added.',
          },
        ],
      },
      rejectedEdits: [],
      improvements: [],
    };

    const result = buildEnhancementResult(originalResume, response, parsedJob);

    expect(result.enhancedResume.awards).toBeUndefined();
    expect(result.enhancedResume.summary).toBe(originalResume.summary);
  });

  it('preserves original optional sections when AI omits them', () => {
    const response: ModifyResponse = {
      enhancedResume: {
        personalInfo: originalResume.personalInfo,
        experience: originalResume.experience,
      },
      rejectedEdits: [],
      improvements: [],
    };

    const result = buildEnhancementResult(originalResume, response, parsedJob);

    expect(result.enhancedResume.summary).toBe(originalResume.summary);
    expect(result.enhancedResume.education).toBe(originalResume.education);
    expect(result.enhancedResume.skills).toBe(originalResume.skills);
    expect(result.enhancedResume.projects).toBe(originalResume.projects);
  });

  it('builds metadata from enhanced resume changes', () => {
    const response: ModifyResponse = {
      enhancedResume: {
        ...originalResume,
        experience: [
          {
            ...originalResume.experience[0]!,
            bulletPoints: ['Built React web applications'],
          },
        ],
      },
      rejectedEdits: [],
      improvements: [],
      reasoning: 'Improved keyword alignment.',
    };

    const result = buildEnhancementResult(originalResume, response, parsedJob);

    expect(result.improvements).toEqual([
      expect.objectContaining({
        type: 'bulletPoint',
        original: 'Built web applications',
        suggested: 'Built React web applications',
      }),
    ]);
    // React now appears in a bullet, so it is no longer a gap, and it is reported as newly covered
    expect(result.missingSkills).toEqual([]);
    expect(result.keywordCoverage.required.newlyCovered).toEqual(['React']);
    expect(result.atsScore).toEqual({ before: 70, after: 90, improvement: 20 });
    expect(result.recommendations).toContain('Improved keyword alignment.');
  });

  it('takes before/after text from the real diff and only the reason from the AI', () => {
    const response: ModifyResponse = {
      enhancedResume: { ...originalResume, summary: 'React-focused software engineer' },
      rejectedEdits: [],
      improvements: [
        { type: 'summary', section: 'summary', reason: 'Use the AI-provided reason' },
      ],
    };

    const result = buildEnhancementResult(originalResume, response, parsedJob);

    expect(result.improvements).toEqual([
      {
        type: 'summary',
        section: 'summary',
        original: originalResume.summary,
        suggested: 'React-focused software engineer',
        reason: 'Use the AI-provided reason',
      },
    ]);
  });

  it('drops AI improvements for changes that were not made and defaults missing reasons', () => {
    const response: ModifyResponse = {
      enhancedResume: { ...originalResume, summary: 'React-focused software engineer' },
      rejectedEdits: [],
      improvements: [
        { type: 'bulletPoint', section: 'experience[0].bulletPoints[0]', reason: 'Never actually changed' },
      ],
    };

    const result = buildEnhancementResult(originalResume, response, parsedJob);

    expect(result.improvements).toHaveLength(1);
    expect(result.improvements[0]).toMatchObject({
      section: 'summary',
      reason: 'Enhanced to better match job requirements',
    });
  });
});
