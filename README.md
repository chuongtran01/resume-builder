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

## Documentation

- [CLI reference](docs/cli-reference.md) - every command and option, plus the resume JSON schema
- [AI enhancement](docs/ai-enhancement.md) - how the pipeline works, what the AI decides versus what the code enforces, examples and troubleshooting

## Project Structure

```
resume-builder/
├── src/
│   ├── templates/          # ATS-safe resume template
│   ├── services/          # Core business logic
│   ├── types/             # TypeScript type definitions
│   ├── utils/             # Utility functions
│   └── cli/               # CLI interface
├── docs/                  # CLI reference and AI enhancement guide
├── examples/              # Example resume, job description, and sample output
│   └── output/            # Sample enhanced output
└── tests/                 # Test files
```

## Development

```bash
make test     # Run tests
make lint     # Lint
make build    # Compile to dist/
npm run format   # Format with Prettier
```

## Troubleshooting

**Error: "Cannot find module '@utils/logger'"**
- Run the CLI through `make` or `npm run dev` (they handle TypeScript path aliases), not `ts-node` directly
- Or build first with `make build` then use `npm run cli`

**PDF generation fails**
- Ensure Puppeteer dependencies are installed: `npm install`
- Check that you have write permissions for the output directory
- Try generating HTML first to isolate PDF-specific issues

AI-specific errors are covered in [AI enhancement](docs/ai-enhancement.md#troubleshooting).

For more help, check the project issues on GitHub.

## License

MIT
