import {
  applyResumePatch,
  allowedSectionsFromReview,
  listEditableItems,
  type ResumeChange,
} from '../../../src/services/ai/resumePatch';
import type { Resume } from '../../../src/types/resume.types';

const resume: Resume = {
  personalInfo: { name: 'Jane', email: 'j@example.com', phone: '1', location: 'Austin' },
  summary: 'Software engineer',
  experience: [
    {
      company: 'Acme',
      role: 'Engineer',
      startDate: '2020-01',
      endDate: 'Present',
      location: 'Remote',
      bulletPoints: ['Built apps with TypeScript', 'Fixed bugs'],
    },
  ],
  skills: { categories: [{ name: 'Languages', items: ['Python', 'Java', 'SQL'] }] },
};

const job = { keywords: ['Kafka', 'Postgres'], requiredSkills: ['Kafka'], preferredSkills: [] };

const patch = (changes: ResumeChange[], allowedSections?: string[]) =>
  applyResumePatch(resume, changes, { allowedSections, job });

const change = (over: Partial<ResumeChange>): ResumeChange => ({
  op: 'replace',
  path: 'experience[0].bulletPoints[0]',
  value: 'Built web apps',
  reason: 'clearer',
  ...over,
});

const add = (value: string) => change({ op: 'add', path: 'skills.categories[0].items', value });

const rejectedReasons = (changes: ResumeChange[], sections?: string[]) =>
  patch(changes, sections).rejected.map(r => r.reason);

describe('applyResumePatch', () => {
  describe('unsupported claims', () => {
    it('drops an edit that adds a job term the resume never mentions, keeping the others', () => {
      const result = patch([
        change({ value: 'Built event pipelines with Kafka' }),
        change({ path: 'experience[0].bulletPoints[1]', value: 'Resolved production bugs' }),
      ]);
      expect(result.rejected).toHaveLength(1);
      expect(result.rejected[0]!.reason).toMatch(/"Kafka" is not mentioned/);
      expect(result.resume.experience[0]!.bulletPoints).toEqual(['Built apps with TypeScript', 'Resolved production bugs']);
    });

    it('drops an edit with a new number or a new capitalized name', () => {
      expect(rejectedReasons([change({ value: 'Built apps used by 500 teams' })])[0]).toMatch(/number "500"/);
      expect(rejectedReasons([change({ value: 'Built apps on Terraform' })])[0]).toMatch(/"Terraform"/);
    });

    it('drops an inflated years claim in the summary', () => {
      const reasons = rejectedReasons([change({ path: 'summary', value: 'Engineer with 12 years of experience' })]);
      expect(reasons[0]).toMatch(/claims 12 years/);
    });

    it('drops an added skill the resume never mentions, but keeps one it does', () => {
      expect(rejectedReasons([add('Kafka')])[0]).toMatch(/not mentioned anywhere/);
      expect(patch([add('TypeScript')]).applied).toHaveLength(1);
    });
  });

  it('replaces a bullet without mutating the original', () => {
    const result = patch([change({})]);
    expect(result.resume.experience[0]!.bulletPoints).toEqual(['Built web apps', 'Fixed bugs']);
    expect(resume.experience[0]!.bulletPoints[0]).toBe('Built apps with TypeScript');
    expect(result.notes).toEqual([{ type: 'bulletPoint', section: 'experience[0].bulletPoints[0]', reason: 'clearer' }]);
  });

  it('replaces the summary', () => {
    const result = patch([change({ path: 'summary', value: 'Backend engineer' })]);
    expect(result.resume.summary).toBe('Backend engineer');
    expect(result.notes[0]).toMatchObject({ type: 'summary', section: 'summary' });
  });

  it('appends a bullet and addresses the note by its new index', () => {
    const result = patch([change({ op: 'add', path: 'experience[0].bulletPoints', value: 'Reviewed code' })]);
    expect(result.resume.experience[0]!.bulletPoints).toHaveLength(3);
    expect(result.notes[0]!.section).toBe('experience[0].bulletPoints[2]');
  });

  it('adds a skill and rejects duplicates case-insensitively', () => {
    expect(patch([add('TypeScript')]).resume.skills!.categories[0]!.items).toContain('TypeScript');
    expect(rejectedReasons([add('python')])).toEqual(['skill already listed']);
  });

  it('reorders skills with a valid permutation only', () => {
    const reorder = (order: number[]) => change({ op: 'reorder', path: 'skills.categories[0].items', order, value: undefined });
    expect(patch([reorder([2, 0, 1])]).resume.skills!.categories[0]!.items).toEqual(['SQL', 'Python', 'Java']);
    expect(rejectedReasons([reorder([0, 0, 1])])[0]).toMatch(/permutation/);
    expect(rejectedReasons([reorder([0, 1])])[0]).toMatch(/permutation/);
    expect(rejectedReasons([reorder([0, 1, 5])])[0]).toMatch(/permutation/);
    expect(rejectedReasons([reorder([0, 1, 2])])).toEqual(['no change']);
  });

  it('rejects factual fields, bad indices, empty values and wrong ops', () => {
    expect(rejectedReasons([change({ path: 'experience[0].role', value: 'CTO' })])).toEqual(['path does not address an editable field']);
    expect(rejectedReasons([change({ path: 'personalInfo.name', value: 'X' })])).toEqual(['path does not address an editable field']);
    expect(rejectedReasons([change({ path: 'experience[0].bulletPoints[9]' })])).toEqual(['bullet does not exist']);
    expect(rejectedReasons([change({ value: '   ' })])).toHaveLength(1);
    expect(rejectedReasons([change({ op: 'add' })])).toHaveLength(1);
    expect(rejectedReasons([change({ value: 'Built apps with TypeScript' })])).toEqual(['no change']);
  });

  it('rejects paths the review did not ask to touch', () => {
    const sections = ['experience[0].bulletPoints'];
    expect(rejectedReasons([change({ path: 'summary', value: 'x' })], sections)).toEqual(['path was not part of the review actions']);
    expect(patch([change({})], sections).applied).toHaveLength(1);
  });

  it('keeps applying valid edits when others are rejected', () => {
    const result = patch([change({ path: 'nope' }), change({})]);
    expect(result.applied).toHaveLength(1);
    expect(result.rejected).toHaveLength(1);
  });
});

describe('allowedSectionsFromReview', () => {
  const action = (section: string) => ({ type: 'enhance' as const, section, priority: 'high' as const, reason: 'r' });

  it('keeps recognizable sections', () => {
    expect(allowedSectionsFromReview([action('experience[0]'), action('skills')])).toEqual(['experience[0]', 'skills']);
  });

  it('returns undefined (no restriction) when nothing is recognizable', () => {
    expect(allowedSectionsFromReview([action('work history')])).toBeUndefined();
    expect(allowedSectionsFromReview([])).toBeUndefined();
  });

  it('section "experience" allows any experience path', () => {
    const sections = allowedSectionsFromReview([action('experience')]);
    expect(patch([change({})], sections).applied).toHaveLength(1);
  });
});

describe('listEditableItems', () => {
  it('lists every editable path with its current text', () => {
    const text = listEditableItems(resume);
    expect(text).toContain('summary: "Software engineer"');
    expect(text).toContain('experience[0].bulletPoints[1]: "Fixed bugs"');
    expect(text).toContain('experience[0].bulletPoints');
    expect(text).toContain('skills.categories[0].items (Languages): ["Python","Java","SQL"]');
  });
});
