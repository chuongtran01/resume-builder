# AI Enhancement

`enhanceResume` tailors a resume to a job description using an AI provider (Gemini, Claude or OpenAI). Command options are in the [CLI reference](cli-reference.md#enhanceresume); setup of `.env` is in the [README](../README.md#quick-start).

## What `enhanceResume` does

1. Loads and parses your resume
2. Initializes the AI client from your `.env` settings
3. Runs the enhancement pipeline below
4. Generates the enhanced JSON, PDF, and Markdown report
5. Shows how many of the job's required skills your resume mentions (before → after), the newly mentioned ones to double-check, and a change summary

## Enhancement pipeline

```mermaid
flowchart TD
    A[Resume JSON + job posting] --> B["1. Parse job<br/>LLM extracts required / preferred skills, keywords, requirements"]
    B --> C{"Grounding filter<br/>is each term in the posting?"}
    C -->|no| D[Drop the term]
    C -->|yes| E["2. Review<br/>LLM finds strengths, gaps and the sections worth editing"]
    D --> E
    E --> F["3. Modify<br/>LLM returns edits: replace / add / reorder"]
    F --> G{"Apply edits to a copy of the resume<br/>valid path, factual field, inside review scope?"}
    G -->|no| H[Reject the edit]
    G -->|yes| I{"4. Truthfulness check<br/>new tools, metrics or claims?"}
    H --> I
    I -->|fails, first attempt| J[Retry modify with the violations as feedback]
    J --> F
    I -->|fails again| K[Abort with the list of violations]
    I -->|passes| L["5. Report<br/>diff-based changes, keyword coverage, ATS formatting score"]
    L --> M[Enhanced JSON + PDF + Markdown report]
```

What the AI decides versus what the code enforces:

| Step | AI decides | Code enforces |
|---|---|---|
| Parse job | Which skills and requirements the posting lists | Every extracted skill must literally appear in the posting |
| Review | Which sections to improve and why | Only `summary`, `experience`, `experience[i]` and `skills` are valid targets |
| Modify | The wording of each edit | Only the summary, experience bullets and skill lists are editable; roles, companies, dates and contact details cannot change; edits outside the review's sections are dropped |
| Check | Nothing | New tools, architectures, metrics and inflated years claims are rejected, then retried once |
| Report | The reason given for each change | Before/after text comes from the real diff, never from the model |

Edit operations the model can return:

| Operation | Target | Effect |
|---|---|---|
| `replace` | `summary`, `experience[i].bulletPoints[j]` | Rewrites one existing item |
| `add` | `experience[i].bulletPoints`, `skills.categories[k].items` | Appends one item (duplicate skills are rejected) |
| `reorder` | `skills.categories[k].items` | Reorders existing skills; cannot add or remove any |

The **required skills mentioned** figure only counts whole-term matches in the resume text. It tells you what the resume says, not how strongly. Skills listed under "newly mentioned" came from the AI's rewording, so confirm you really have them.

## Examples

Example AI-enhanced resumes are available in the `examples/` directory:

- `mock-resume.json` - Original resume
- `mock-job-description.txt` - Job description used for enhancement
- `output/mock-resume-enhanced.json` - Enhanced resume with change tracking
- `output/mock-resume-enhanced.pdf` - Enhanced resume PDF
- `output/mock-resume-enhanced.md` - Detailed markdown report of all changes

These examples demonstrate:
- Natural keyword integration
- Bullet point enhancements
- Skills reordering based on job relevance
- Summary improvements
- Complete change tracking

To generate your own enhanced examples:

```bash
make enhance INPUT=examples/mock-resume.json JOB=examples/mock-job-description.txt OUTDIR=examples/output
```

## Troubleshooting

**Error: "AI API key not configured"**
- Make sure you have created a `.env` file in the project root
- Add `AI_API_KEY=your-api-key-here` to the `.env` file, and set `AI_PROVIDER` if you aren't using Google

**Error: "Unsupported AI provider"**
- `AI_PROVIDER` must be `google`, `anthropic` or `openai`

**Error: "Rate limit exceeded"**
- The provider's API has rate limits. Wait a few minutes and try again
- Consider setting `AI_MODEL` in `.env` to a model with higher rate limits
- Check your API quota with your provider

**Error: "Request timeout"**
- Requests time out after 120 seconds (`AI_TIMEOUT_MS` in `src/cli/index.ts`)
- Try setting `AI_MODEL` in `.env` to a faster model
- Check your network connection

**Error: "Invalid response"**
- This usually indicates the AI response didn't match the expected format
- Try running with `--verbose` flag to see detailed error messages
- Failed requests are retried automatically (twice)

**Error: "AI enhancement added content not supported by the original resume"**
- The model kept adding tools, metrics or claims that your resume doesn't state, even after one retry, so nothing was written
- The listed violations show what it tried to add. Re-run, or set `AI_MODEL` in `.env` to a stronger model
- If the job asks for skills your resume lacks, they will appear under missing skills rather than being added

**AI enhancement produces unexpected results**
- Set `AI_MODEL` in `.env` to the model you want to use
- Review the enhanced resume and markdown report to see all changes
