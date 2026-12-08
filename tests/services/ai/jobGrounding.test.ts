import { groundParsedJob, appearsInText } from '../../../src/services/ai/jobGrounding';
import type { ParsedJobDescription } from '../../../src/types/job.types';

const base = (over: Partial<ParsedJobDescription>): ParsedJobDescription => ({
  keywords: [],
  requiredSkills: [],
  preferredSkills: [],
  requirements: [],
  ...over,
});

describe('groundParsedJob', () => {
  const posting = 'We need Node.js and C++ experience. Nice to have: Snowflake, dbt. HIPAA knowledge required.';

  it('drops terms that are not in the posting', () => {
    const result = groundParsedJob(
      base({ requiredSkills: ['Node.js', 'Kubernetes'], keywords: ['HIPAA', 'GraphQL'] }),
      posting
    );
    expect(result.requiredSkills).toEqual(['Node.js']);
    expect(result.keywords).toEqual(['HIPAA', 'Node.js']);
  });

  it('matches symbol-heavy terms and is case-insensitive', () => {
    expect(appearsInText('C++', 'we use c++ daily')).toBe(true);
    expect(appearsInText('.NET', 'experience with .net core')).toBe(true);
  });

  it('does not match inside a longer word', () => {
    expect(appearsInText('Java', 'We use JavaScript')).toBe(false);
    expect(appearsInText('Go', 'ago, going, and cargo')).toBe(false);
  });

  it('merges skills into keywords, dedupes, and keeps required over preferred', () => {
    const result = groundParsedJob(
      base({ requiredSkills: ['Node.js'], preferredSkills: ['node.js', 'Snowflake', 'dbt'], keywords: ['Snowflake'] }),
      posting
    );
    expect(result.preferredSkills).toEqual(['Snowflake', 'dbt']);
    expect(result.keywords).toEqual(['Node.js', 'Snowflake', 'dbt']);
  });

  it('attaches the raw posting text', () => {
    expect(groundParsedJob(base({}), posting).rawText).toBe(posting);
  });
});
