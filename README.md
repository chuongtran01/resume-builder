# Resume Builder

A CLI that generates ATS-friendly PDF or HTML resumes from a single JSON file, with optional AI tailoring to a job description (Gemini, Claude or OpenAI).

## Features

- 📄 Generate ATS-compliant resumes from structured JSON
- 🤖 **AI-Powered Resume Enhancement** - Tailor your resume to specific job descriptions
- 💻 CLI interface for command-line usage
- 🎨 ATS-safe resume template
- ✅ Built-in ATS validation and compliance checking
- 📊 Change tracking and detailed enhancement reports

## Installation

```bash
npm install
```

## Quick Start

### 1. Set up `.env` (only needed for AI enhancement)

```bash
cp .env.example .env
```

Then set your provider and key in `.env`:

```bash
AI_PROVIDER=google        # google (default), anthropic or openai
AI_API_KEY=your-api-key-here
# AI_MODEL=gemini-3.1-pro # optional; defaults: google -> gemini-3.1-pro, anthropic -> claude-sonnet-5-5, openai -> gpt-5
```

### 2. Use the Makefile

A `Makefile` wraps the common commands. Run `make help` to list them.

```bash
make init       # Create a starter resume JSON at INPUT
make resume     # Generate a PDF
make html       # Generate an HTML resume
make validate   # Generate a PDF and run ATS validation
make enhance    # Tailor the resume to a job description with AI
make test       # Run the test suite
make lint       # Run ESLint
make build      # Compile TypeScript to dist/
```

Paths are variables you can override on the command line:

| Variable | Default | Used by |
|---|---|---|
| `INPUT` | `resumes/resume.json` | `init`, `resume`, `html`, `validate`, `enhance` |
| `OUTPUT` | `resumes/output/ChuongTran_Resume` | `resume`, `html`, `validate` (extension is added) |
| `JOB` | `resumes/job-description.txt` | `enhance` |
| `OUTDIR` | `output` | `enhance` |

```bash
make init INPUT=resumes/new.json
make resume INPUT=examples/mock-resume.json OUTPUT=output/my-resume
make enhance INPUT=examples/mock-resume.json JOB=examples/mock-job-description.txt
```

Edit the defaults at the top of the `Makefile` to match your own file locations.

## CLI Reference

The Makefile runs `npm run dev -- <command> [options]`. Call that directly when you need an option the Makefile doesn't expose, or if you don't have `make`. `npm run dev` uses ts-node and handles the TypeScript path aliases. For a production build, run `npm run build`, then `npm run cli -- <command> [options]`.

### `init`

Write a starter resume JSON with every section and placeholder values.

```bash
npm run dev -- init --output resume.json
```

- `--output, -o <path>` - Path for the new file (default: `resume.json`)
- `--force` - Overwrite the file if it exists

Rarely used sections (certifications, languages, awards, courses) start with `"disabled": true`. Set `"disabled"` to `false` on an entry to show it, or `true` on any entry to hide it.

### `generate`

Generate a PDF or HTML resume from JSON.

```bash
npm run dev -- generate --input resume.json --output resume.pdf
npm run dev -- generate --input resume.json --output resume.html --format html
npm run dev -- generate --input resume.json --output resume.pdf --validate
```

- `--input, -i <path>` - Path to resume JSON file (required)
- `--output, -o <path>` - Path for output file (required)
- `--format, -f <format>` - `pdf` or `html` (default: `pdf`)
- `--validate` - Run ATS validation
- `--verbose, -v` - Enable verbose logging

### `validate`

Check a resume JSON file for ATS compliance without generating a file.

```bash
npm run dev -- validate --input resume.json
```

- `--input, -i <path>` - Path to resume JSON file (required)
- `--verbose, -v` - Enable verbose logging

### `enhanceResume`

Tailor a resume to a job description with AI. Requires `AI_API_KEY` in `.env`.

```bash
npm run dev -- enhanceResume --input resume.json --job job-description.txt
```

- `--input, -i <path>` - Path to resume JSON file (required)
- `--job, -j <path>` - Path to job description file (required)
- `--output, -o <path>` - Output directory (default: `./output`)
- `--format, -f <format>` - `pdf` or `html` (default: `pdf`)
- `--verbose, -v` - Enable verbose logging

The provider and model come from `AI_PROVIDER` and `AI_MODEL` in `.env`.

**Output files** (written to the output directory):
- `{name}-enhanced.json` - Enhanced resume with change tracking metadata
- `{name}-enhanced.pdf` - Enhanced resume PDF
- `{name}-enhanced.md` - Markdown report of all changes

**What it does:**
1. Loads and parses your resume
2. Initializes the AI client from your `.env` settings
3. Runs the enhancement pipeline below
4. Generates the enhanced JSON, PDF, and Markdown report
5. Shows how many of the job's required skills your resume mentions (before → after), the newly mentioned ones to double-check, and a change summary

#### Enhancement pipeline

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

## Project Structure

```
resume-builder/
├── src/
│   ├── templates/          # ATS-safe resume template
│   ├── services/          # Core business logic
│   ├── types/             # TypeScript type definitions
│   ├── utils/             # Utility functions
│   └── cli/               # CLI interface
├── examples/              # Example resume, job description, and sample output
│   └── output/            # Sample enhanced output
└── tests/                 # Test files
```

## Resume JSON Schema

See `src/types/resume.types.ts` for the full schema and `examples/mock-resume.json` for a working example.

## AI Enhancement Examples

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

## Development

```bash
make test     # Run tests
make lint     # Lint
make build    # Compile to dist/
npm run format   # Format with Prettier
```

## Troubleshooting

### AI Enhancement Issues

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

### General Issues

**Error: "Cannot find module '@utils/logger'"**
- Run the CLI through `make` or `npm run dev` (they handle TypeScript path aliases), not `ts-node` directly
- Or build first with `make build` then use `npm run cli`

**PDF generation fails**
- Ensure Puppeteer dependencies are installed: `npm install`
- Check that you have write permissions for the output directory
- Try generating HTML first to isolate PDF-specific issues

For more help, check the project issues on GitHub.

## License

MIT
