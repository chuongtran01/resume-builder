# AI Enhancement

`enhanceResume` tailors a resume to a job description using an AI provider (Gemini, Claude or OpenAI). Command options are in the [CLI reference](cli-reference.md#enhanceresume); setup of `.env` is in the [README](../README.md#quick-start).

## What `enhanceResume` does

It runs the pipeline below, then writes the enhanced JSON, PDF and Markdown report. The console summary shows how many of the job's required skills your resume mentions (before → after), the newly mentioned ones to double-check, and a change count.

## Enhancement pipeline

```mermaid
flowchart TD
    A[Resume JSON + job posting] --> B["1. Parse job<br/>LLM extracts required / preferred skills, keywords, requirements"]
    B --> C{"Grounding filter<br/>is each term in the posting?"}
    C -->|no| D[Drop the term]
    C -->|yes| E["2. Review<br/>LLM finds strengths, gaps and the sections worth editing"]
    D --> E
    E --> F["3. Modify<br/>LLM returns edits: replace / add / reorder"]
    F --> G{"4. Check each edit against a copy of the resume<br/>valid path, inside review scope,<br/>no new tools, keywords, numbers or years?"}
    G -->|no| H[Drop that edit and list it in the report]
    G -->|yes| I[Apply the edit]
    H --> J
    I --> J["5. Report<br/>diff-based changes, keyword coverage, ATS formatting score"]
    J --> K[Enhanced JSON + PDF + Markdown report]
```

What the code guarantees, regardless of what the model returns:

- Roles, companies, dates and contact details cannot change. Only the summary, experience bullets and skill lists are editable, and only in sections the review asked for.
- Every skill extracted from the posting must literally appear in it.
- Edited text may not contain a job keyword, tool name or number that the original resume doesn't already contain, and years-of-experience claims can't be inflated. Each edit is judged on its own: an unsupported one is dropped and listed in the report, and the rest still apply.
- Before/after text in the report comes from the real diff, never from the model. The model supplies only the reason for each change.

The **required skills mentioned** figure only counts whole-term matches in the resume text. It tells you what the resume says, not how strongly. Skills listed under "newly mentioned" came from the AI's rewording, so confirm you really have them.

## Examples

`examples/` has a sample resume (`mock-resume.json`), a job description (`mock-job-description.txt`) and the enhanced output (`output/`: JSON, PDF and a Markdown report of every change). To regenerate it:

```bash
make enhance INPUT=examples/mock-resume.json JOB=examples/mock-job-description.txt OUTDIR=examples/output
```

## Troubleshooting

Provider errors (missing API key, unsupported provider, rate limit, timeout) are explained by the CLI itself. Set `AI_PROVIDER`, `AI_API_KEY` and optionally `AI_MODEL` in `.env`; run with `--verbose` for details.

**"Skipped N AI edit(s)"**
- The model proposed edits that mention a keyword, tool, number or years claim your resume doesn't contain, so they were dropped. The report lists each with the reason.
- If the skill is real, add it to your resume and re-run. Skills the job asks for that your resume lacks are reported as missing, never added.

**Results look off**
- Check the Markdown report to see every change, and confirm the model with `AI_MODEL`.
