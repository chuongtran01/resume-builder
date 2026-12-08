/**
 * Unit tests for truthfulness validator
 */

import { validateTruthfulness } from '../../../src/services/ai/truthfulnessValidator';
import type { Resume } from '../../../src/types/resume.types';

describe('TruthfulnessValidator', () => {
  const baseResume: Resume = {
    personalInfo: {
      name: 'John Doe',
      email: 'john@example.com',
      phone: '123-456-7890',
      location: 'San Francisco, CA',
    },
    experience: [
      {
        company: 'Tech Corp',
        role: 'Software Engineer',
        startDate: '2020-01',
        endDate: '2022-12',
        location: 'San Francisco, CA',
        bulletPoints: [
          'Developed web applications using React and TypeScript',
          'Improved performance by 30%',
          'Collaborated with team of 5 developers',
        ],
      },
    ],
    education: [
      {
        institution: 'University of California',
        degree: 'Bachelor of Science',
        field: 'Computer Science',
        startDate: '2015',
        endDate: '2019-05',
      },
    ],
    skills: {
      categories: [
        {
          name: 'Programming Languages',
          items: ['Java', 'JavaScript', 'TypeScript'],
        },
        {
          name: 'Frameworks',
          items: ['React', 'Node.js'],
        },
      ],
    },
    summary: 'Experienced software engineer with 3 years of experience in web development.',
  };

  const withBullets = (bulletPoints: string[]): Resume => ({
    ...baseResume,
    experience: [{ ...baseResume.experience[0]!, bulletPoints }],
  });
  const errorsFor = (enhanced: Resume): string[] => validateTruthfulness(baseResume, enhanced).errors;

  it('accepts identical resumes', () => {
    expect(validateTruthfulness(baseResume, baseResume)).toEqual({ isTruthful: true, errors: [] });
  });

  describe('identity fields', () => {
    it('rejects new experiences', () => {
      const enhanced = { ...baseResume, experience: [...baseResume.experience, { ...baseResume.experience[0]! }] };
      expect(errorsFor(enhanced)[0]).toMatch(/new experience/);
    });

    it.each(['company', 'role', 'startDate', 'endDate'] as const)('rejects a changed %s', field => {
      const enhanced = { ...baseResume, experience: [{ ...baseResume.experience[0]!, [field]: 'changed' }] };
      expect(errorsFor(enhanced)[0]).toContain(`${field} changed`);
    });

    it('rejects education changes', () => {
      const enhanced = { ...baseResume, education: [{ ...baseResume.education![0]!, degree: 'PhD' }] };
      expect(errorsFor(enhanced)).toEqual(['Education was changed']);
    });
  });

  describe('skills', () => {
    const withSkills = (items: string[]): Resume => ({ ...baseResume, skills: { categories: [{ name: 'All', items }] } });

    it('allows skills already listed or inferable from them', () => {
      expect(errorsFor(withSkills(['Java', 'JavaScript', 'TypeScript', 'React', 'Node.js', 'server-side programming']))).toEqual([]);
    });

    it('rejects unrelated skills', () => {
      expect(errorsFor(withSkills(['Java', 'Kubernetes']))[0]).toContain('Unrelated skill "Kubernetes"');
    });
  });

  describe('bullets', () => {
    it('allows technologies already in the resume and generic restatements', () => {
      expect(errorsFor(withBullets(['Developed web applications using React and TypeScript', 'Improved performance by 30%', 'Collaborated with team of 5 developers']))).toEqual([]);
      expect(errorsFor(withBullets(['Built backend services using Java and server-side programming']))).toEqual([]);
    });

    it('rejects unrelated technologies', () => {
      const errors = errorsFor(withBullets(['Deployed services with Kubernetes']));
      expect(errors).toHaveLength(1);
      expect(errors[0]).toMatch(/Unrelated technology "kubernetes"/i);
    });

    it('rejects RESTful APIs and microservices that are not in the original', () => {
      expect(validateTruthfulness(baseResume, withBullets(['Built Java services with RESTful APIs and microservices'])).isTruthful).toBe(false);
    });

    it('rejects fabricated metrics in rewritten bullets', () => {
      expect(errorsFor(withBullets(['Developed web applications using React and TypeScript', 'Improved performance by 95%', 'Collaborated with team of 5 developers']))[0]).toMatch(/Metric "95"/);
    });

    it('rejects any new number in an added bullet', () => {
      const enhanced = withBullets([...baseResume.experience[0]!.bulletPoints, 'Reduced latency by 45%']);
      expect(errorsFor(enhanced)[0]).toMatch(/Added bullet contains metric "45"/);
    });

    it('allows an added bullet that uses only numbers from the original', () => {
      const enhanced = withBullets([...baseResume.experience[0]!.bulletPoints, 'Worked with a team of 5 developers']);
      expect(errorsFor(enhanced)).toEqual([]);
    });
  });

  describe('summary', () => {
    const withSummary = (summary: string): Resume => ({ ...baseResume, summary });

    it('rejects an inflated years-of-experience claim', () => {
      expect(errorsFor(withSummary('Experienced software engineer with 10 years of experience in web development.'))[0]).toMatch(/10 years/);
    });

    it('allows the original claim and skills-backed technologies', () => {
      expect(errorsFor(withSummary('Software engineer with 3 years of experience building React and TypeScript apps.'))).toEqual([]);
    });

    it('rejects technologies the resume does not mention', () => {
      expect(errorsFor(withSummary('Software engineer with Kubernetes expertise.'))[0]).toMatch(/kubernetes/i);
    });

    it('does not treat a sentence-initial word as a technology', () => {
      expect(errorsFor(withSummary('Experienced engineer who builds web applications.'))).toEqual([]);
    });
  });

  it('handles resumes with missing optional sections', () => {
    const bare: Resume = { personalInfo: baseResume.personalInfo, experience: [] };
    expect(validateTruthfulness(bare, bare).isTruthful).toBe(true);
  });
});
