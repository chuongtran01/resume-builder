/**
 * Unit tests for the starter resume
 */

import { createStarterResume } from '@utils/starterResume';
import { validateResume } from '@utils/resumeParser';
import { generateResumeHtml } from '@services/resumeGenerator';

describe('createStarterResume', () => {
  it('passes resume validation', () => {
    expect(validateResume(createStarterResume())).toEqual([]);
  });

  it('includes every optional section', () => {
    const resume = createStarterResume();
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
    const resume = createStarterResume();
    expect(resume.certifications?.every((c) => c.disabled)).toBe(true);
    expect(resume.languages?.every((l) => l.disabled)).toBe(true);
    expect(resume.awards?.every((a) => a.disabled)).toBe(true);
    expect(resume.courses?.every((c) => c.disabled)).toBe(true);
  });

  it('renders to HTML without the disabled sections', async () => {
    const html = await generateResumeHtml(createStarterResume());
    expect(html).toContain('Your Name');
    expect(html).toContain('Experience');
    expect(html).not.toContain('Certification Name');
    expect(html).not.toContain('Award Name');
  });
});
