/**
 * Unit tests for the starter resume skeleton
 */

import { createResumeSkeleton } from '@utils/resumeTemplate';
import { validateResume } from '@utils/resumeParser';
import '@templates/index';
import { generateResumeHtml } from '@services/resumeGenerator';

describe('createResumeSkeleton', () => {
  it('passes resume validation', () => {
    expect(validateResume(createResumeSkeleton())).toEqual([]);
  });

  it('includes every optional section', () => {
    const resume = createResumeSkeleton();
    for (const key of [
      'summary',
      'education',
      'skills',
      'certifications',
      'projects',
      'languages',
      'awards',
      'courses',
    ] as const) {
      expect(resume[key]).toBeDefined();
    }
  });

  it('hides rarely-used sections by default', () => {
    const resume = createResumeSkeleton();
    expect(resume.certifications?.every((c) => c.disabled)).toBe(true);
    expect(resume.languages?.every((l) => l.disabled)).toBe(true);
    expect(resume.awards?.every((a) => a.disabled)).toBe(true);
    expect(resume.courses?.every((c) => c.disabled)).toBe(true);
  });

  it('renders to HTML without the disabled sections', async () => {
    const html = await generateResumeHtml(createResumeSkeleton());
    expect(html).toContain('Your Name');
    expect(html).toContain('Experience');
    expect(html).not.toContain('Certification Name');
    expect(html).not.toContain('Award Name');
  });
});
