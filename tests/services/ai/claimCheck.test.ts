import {
  createClaimContext,
  inflatedYearsClaim,
  unsupportedClaims,
} from '../../../src/services/ai/claimCheck';
import type { Resume } from '../../../src/types/resume.types';

const resume: Resume = {
  personalInfo: { name: 'John Doe', email: 'john@example.com', phone: '123', location: 'SF' },
  summary: 'Software engineer with 3 years of experience.',
  experience: [
    {
      company: 'Tech Corp',
      role: 'Software Engineer',
      startDate: '2020-01',
      endDate: '2022-12',
      location: 'SF',
      bulletPoints: [
        'Developed web applications using React and TypeScript',
        'Improved performance by 30%',
        'Collaborated with team of 5 developers',
      ],
    },
  ],
  skills: { categories: [{ name: 'Languages', items: ['JavaScript', 'TypeScript'] }] },
};

const job = {
  keywords: ['React', 'Kubernetes', 'Snowflake', 'microservices'],
  requiredSkills: ['React', 'Kubernetes'],
  preferredSkills: ['Snowflake'],
};
const ctx = createClaimContext(resume, job);

describe('unsupportedClaims', () => {
  it('accepts rewording that adds nothing new', () => {
    expect(unsupportedClaims('Built web applications with React and TypeScript, improving performance by 30%', ctx)).toEqual([]);
  });

  it('flags a job term the resume never mentions, whatever the tool is', () => {
    expect(unsupportedClaims('Built data pipelines on Snowflake', ctx)).toEqual(['"Snowflake" is not mentioned in the original resume']);
  });

  it('matches lowercase job terms and reports each term once', () => {
    expect(unsupportedClaims('Built microservices, then more microservices', ctx)).toHaveLength(1);
  });

  it('flags a new capitalized name even if the job does not list it', () => {
    expect(unsupportedClaims('Deployed services with Terraform', ctx)[0]).toMatch(/"Terraform"/);
  });

  it('does not flag a sentence-initial word', () => {
    expect(unsupportedClaims('Delivered web applications. Reduced load times with React', ctx)).toEqual([]);
  });

  it('flags numbers the original does not contain, and allows ones it does', () => {
    expect(unsupportedClaims('Cut latency by 45%', ctx)[0]).toMatch(/number "45"/);
    expect(unsupportedClaims('Led a team of 5 developers', ctx)).toEqual([]);
  });
});

describe('inflatedYearsClaim', () => {
  it('flags more years than the original summary or the dates support', () => {
    expect(inflatedYearsClaim('Engineer with 10 years of experience', ctx)).toMatch(/claims 10 years/);
  });

  it('allows the original claim, or no claim', () => {
    expect(inflatedYearsClaim('Engineer with 3 years of experience', ctx)).toBeUndefined();
    expect(inflatedYearsClaim('Engineer who builds web applications', ctx)).toBeUndefined();
  });
});
