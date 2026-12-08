# CLI Reference

The Makefile runs `npm run dev -- <command> [options]`. Call that directly when you need an option the Makefile doesn't expose, or if you don't have `make`. `npm run dev` uses ts-node and handles the TypeScript path aliases. For a production build, run `npm run build`, then `npm run cli -- <command> [options]`.

## `init`

Write a starter resume JSON with every section and placeholder values.

```bash
npm run dev -- init --output resume.json
```

- `--output, -o <path>` - Path for the new file (default: `resume.json`)
- `--force` - Overwrite the file if it exists

Rarely used sections (certifications, languages, awards, courses) start with `"disabled": true`. Set `"disabled"` to `false` on an entry to show it, or `true` on any entry to hide it.

## `generate`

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

## `validate`

Check a resume JSON file for ATS compliance without generating a file.

```bash
npm run dev -- validate --input resume.json
```

- `--input, -i <path>` - Path to resume JSON file (required)
- `--verbose, -v` - Enable verbose logging

## `enhanceResume`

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

See [AI enhancement](ai-enhancement.md) for how the pipeline works, what the AI decides versus what the code enforces, and troubleshooting.

## Resume JSON Schema

See `src/types/resume.types.ts` for the full schema and `examples/mock-resume.json` for a working example.
