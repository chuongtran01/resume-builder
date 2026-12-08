import { computeKeywordCoverage, isTermCovered } from '../../../src/services/ai/keywordCoverage';
import type { Resume } from '../../../src/types/resume.types';

const resume = (bullets: string[], skills: string[] = [], summary?: string): Resume => ({
  personalInfo: { name: 'Python Smith', email: 'react@example.com', phone: '1', location: 'Austin' },
  summary,
  experience: [
    { company: 'Acme', role: 'Engineer', startDate: '2020-01', endDate: 'Present', location: 'Remote', bulletPoints: bullets },
  ],
  skills: { categories: [{ name: 'Tech', items: skills }] },
});

describe('computeKeywordCoverage', () => {
  const job = { requiredSkills: ['Java', 'React', 'SQL'], preferredSkills: ['Docker'] };

  it('counts before/after and reports newly covered and missing skills', () => {
    const original = resume(['Built services in Java'], ['SQL']);
    const enhanced = resume(['Built Java services with React UI'], ['SQL']);

    const { required, preferred } = computeKeywordCoverage(original, enhanced, job);

    expect(required).toEqual({
      total: 3,
      before: 2,
      after: 3,
      newlyCovered: ['React'],
      missing: [],
    });
    expect(preferred).toEqual({ total: 1, before: 0, after: 0, newlyCovered: [], missing: ['Docker'] });
  });

  it('does not count JavaScript as Java', () => {
    const r = resume(['Wrote JavaScript'], []);
    expect(computeKeywordCoverage(r, r, job).required.missing).toEqual(['Java', 'React', 'SQL']);
  });

  it('finds skills in bullets and summary, not only the skills section', () => {
    expect(isTermCovered('React', resume(['Built React apps']))).toBe(true);
    expect(isTermCovered('React', resume(['x'], [], 'React specialist'))).toBe(true);
  });

  it('ignores contact details', () => {
    expect(isTermCovered('Python', resume(['x']))).toBe(false);
    expect(isTermCovered('React', resume(['x']))).toBe(false);
  });

  it('handles jobs with no skills', () => {
    const r = resume(['x']);
    const { required } = computeKeywordCoverage(r, r, { requiredSkills: [], preferredSkills: [] });
    expect(required).toEqual({ total: 0, before: 0, after: 0, newlyCovered: [], missing: [] });
  });
});
