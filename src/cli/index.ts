#!/usr/bin/env node
/**
 * CLI entry point for resume builder
 */

import { Command } from 'commander';
import * as fs from 'fs-extra';
import * as path from 'path';
import { logger } from '@utils/logger';
import packageJson from '../../package.json';

const program = new Command();

/** Per-request timeout for AI calls; a review plus modify pass on a long resume can take a while */
const AI_TIMEOUT_MS = 120_000;
/** Retries after the first failed AI request (the SDK backs off between tries) */
const AI_MAX_RETRIES = 2;

program
  .name('resume-builder')
  .description('A modular, ATS-friendly resume generator')
  .version(packageJson.version || '1.0.0');

// ---------------------------------------------------------------------------
// Shared helpers
// ---------------------------------------------------------------------------

/** Exit with a message unless a required option was given. */
function requireOption(value: string | undefined, flag: string, what: string, example: string): string {
  if (value) {
    return value;
  }
  logger.error(`❌ Error: ${flag} is required`);
  logger.info(`💡 Tip: Use ${flag} <path> to specify ${what}`);
  logger.info(`   Example: ${flag} ${example}`);
  program.help();
  return process.exit(1);
}

/** Resolve a path and exit unless it is an existing file. */
async function requireFile(filePath: string, label: string): Promise<string> {
  const resolved = path.resolve(filePath);
  if (!(await fs.pathExists(resolved))) {
    logger.error(`❌ Error: ${label} not found: ${resolved}`);
    logger.info('💡 Suggestions:');
    logger.info('   - Check if the file path is correct');
    logger.info(`   - Ensure the file exists at: ${resolved}`);
    logger.info('   - Use an absolute path or a path relative to the current directory');
    process.exit(1);
  }
  if (!(await fs.stat(resolved)).isFile()) {
    logger.error(`❌ Error: ${label} is not a file: ${resolved}`);
    process.exit(1);
  }
  return resolved;
}

/** Resolve a directory and exit unless it can be written to (optionally creating it). */
async function requireWritableDir(dir: string, create: boolean): Promise<string> {
  const resolved = path.resolve(dir);
  try {
    if (create) {
      await fs.ensureDir(resolved);
    } else if (!(await fs.pathExists(resolved))) {
      logger.error(`❌ Error: Output directory does not exist: ${resolved}`);
      logger.info(`💡 Create it with: mkdir -p ${resolved}`);
      process.exit(1);
    }
    await fs.access(resolved, fs.constants.W_OK);
  } catch {
    logger.error(`❌ Error: Cannot write to output directory: ${resolved}`);
    logger.info('💡 Check directory permissions and that you have write access');
    process.exit(1);
  }
  return resolved;
}

function requireFormat(format: string): 'pdf' | 'html' {
  const lower = format.toLowerCase();
  if (lower !== 'pdf' && lower !== 'html') {
    logger.error(`❌ Error: Invalid format "${format}"`);
    logger.info('💡 Valid formats are: pdf, html');
    process.exit(1);
  }
  return lower;
}

/** Print a helpful message for any error a command can throw. */
async function reportError(error: unknown): Promise<void> {
  const { FileNotFoundError, InvalidJsonError, ResumeValidationError, MissingRequiredFieldError } =
    await import('@utils/resumeParser');
  const { PdfGenerationError } = await import('@utils/pdfGenerator');
  const { JsonWriteError } = await import('@services/enhancedResumeGenerator');
  const { MarkdownWriteError } = await import('@services/mdGenerator');
  const { AIProviderError, RateLimitError, NetworkError, TimeoutError } = await import('@services/ai/errors');

  if (error instanceof FileNotFoundError) {
    logger.error(`\n❌ ${error.message}`);
    logger.info('💡 Check that the file path is correct and the file exists');
  } else if (error instanceof InvalidJsonError) {
    logger.error(`\n❌ ${error.message}`);
    logger.info('💡 Validate your JSON syntax: check for missing commas, brackets or quotes');
  } else if (error instanceof ResumeValidationError) {
    logger.error(`\n❌ ${error.message}`);
    if (error.errors.length > 0) {
      logger.info('\n   Validation errors:');
      error.errors.forEach(err => logger.error(`   - ${err}`));
    }
    logger.info('\n💡 Ensure all required fields are present; see src/types/resume.types.ts for the schema');
  } else if (error instanceof MissingRequiredFieldError) {
    logger.error(`\n❌ ${error.message}`);
    logger.info('💡 Check your resume JSON and ensure all required fields are included');
  } else if (error instanceof PdfGenerationError) {
    logger.error(`\n❌ ${error.message}`);
    logger.info('💡 Ensure Puppeteer dependencies are installed, or try --format html');
    if (error.originalError) {
      logger.info(`   Original error: ${error.originalError.message}`);
    }
  } else if (error instanceof JsonWriteError || error instanceof MarkdownWriteError) {
    logger.error(`\n❌ ${error.message}`);
    logger.info('💡 Check output directory permissions and free disk space');
  } else if (error instanceof AIProviderError) {
    logger.error(`\n❌ AI Provider Error: ${error.message}`);
    if (error instanceof RateLimitError) {
      logger.info('💡 Rate limit exceeded. Please wait before retrying.');
      if (error.retryAfter) {
        logger.info(`   Retry after: ${error.retryAfter} seconds`);
      }
    } else if (error instanceof NetworkError) {
      logger.info('💡 Network error. Please check your internet connection.');
    } else if (error instanceof TimeoutError) {
      logger.info('💡 Request timeout. The model took too long to respond.');
    } else {
      logger.info('💡 Check that your API key is valid, then try again later');
    }
  } else {
    logger.error(error instanceof Error ? `\n❌ Error: ${error.message}` : '\n❌ Unknown error occurred');
    if (logger.isVerbose()) {
      logger.error(error instanceof Error ? `\nStack trace:\n${error.stack}` : String(error));
    } else {
      logger.info('💡 Tip: Use --verbose flag to see detailed error information');
    }
  }
}

/** Run a command body: honor --verbose, exit 0 on success, report errors and exit 1 on failure. */
function runCommand<T extends { verbose?: boolean }>(
  body: (options: T) => Promise<void>
): (options: T) => Promise<void> {
  return async options => {
    try {
      if (options.verbose) {
        logger.setVerbose(true);
      }
      await body(options);
      process.exit(0);
    } catch (error) {
      await reportError(error);
      process.exit(1);
    }
  };
}

// ---------------------------------------------------------------------------
// generate
// ---------------------------------------------------------------------------

interface GenerateOptions {
  input?: string;
  output?: string;
  format: string;
  validate: boolean;
  verbose: boolean;
}

program
  .command('generate')
  .description('Generate a resume from JSON input')
  .alias('gen')
  .option('-i, --input <path>', 'Path to resume.json file (required)')
  .option('-o, --output <path>', 'Path for output file (required)')
  .option('-f, --format <format>', 'Output format (pdf, html)', 'pdf')
  .option('--validate', 'Run ATS validation', false)
  .option('-v, --verbose', 'Enable verbose logging', false)
  .action(
    runCommand(async (options: GenerateOptions) => {
      // Imported here to avoid circular dependencies
      const { generateResumeFromFile } = await import('@services/resumeGenerator');

      const input = requireOption(options.input, '--input', 'the resume JSON file', 'examples/mock-resume.json');
      const output = requireOption(options.output, '--output', 'where to save the generated resume', 'resume.pdf');

      const inputPath = await requireFile(input, 'Input file');
      if (!inputPath.toLowerCase().endsWith('.json')) {
        logger.warn(`⚠️  Warning: Input file does not have .json extension: ${inputPath}`);
      }
      await requireWritableDir(path.dirname(path.resolve(output)), false);
      const format = requireFormat(options.format);

      logger.info('Starting resume generation...');
      const result = await generateResumeFromFile(input, output, { format, validate: options.validate });

      logger.success('\n✅ Resume generated successfully!');
      logger.info(`   Output: ${result.outputPath}`);
      logger.info(`   Format: ${result.format.toUpperCase()}`);
      logger.info(`   Template: ${result.template}`);
      logger.info(`   Size: ${(result.fileSize / 1024).toFixed(2)} KB`);
      if (result.pageCount !== undefined) {
        logger.info(`   Pages: ${result.pageCount} (body font ${result.fontSizePt}pt)`);
      }

      if (result.atsValidation) {
        printAtsValidation(result.atsValidation, logger.warn.bind(logger));
      }
      if (result.warnings.length > 0) {
        logger.warn('\n⚠️  Warnings:');
        result.warnings.forEach(warning => logger.warn(`   - ${warning}`));
      }
    })
  );

function printAtsValidation(
  validation: { score: number; isCompliant: boolean; errors: string[]; warnings: string[] },
  logError: (message: string) => void
): void {
  logger.info('\n📊 ATS Validation Results:');
  logger.info(`   Score: ${validation.score}/100`);
  logger.info(`   Status: ${validation.isCompliant ? '✅ Compliant' : '⚠️  Needs Improvement'}`);

  if (validation.errors.length > 0) {
    logError(`\n   Errors (${validation.errors.length}):`);
    validation.errors.forEach(error => logError(`   - ${error}`));
  }
  if (validation.warnings.length > 0) {
    logger.warn(`\n   Warnings (${validation.warnings.length}):`);
    validation.warnings.forEach(warning => logger.warn(`   - ${warning}`));
  }
}

// ---------------------------------------------------------------------------
// validate
// ---------------------------------------------------------------------------

interface ValidateOptions {
  input?: string;
  verbose: boolean;
}

program
  .command('validate')
  .description('Validate a resume JSON file for ATS compliance')
  .option('-i, --input <path>', 'Path to resume.json file (required)')
  .option('-v, --verbose', 'Enable verbose logging', false)
  .action(async (options: ValidateOptions) => {
    // Exit code reflects compliance, so this command manages its own exit
    try {
      if (options.verbose) {
        logger.setVerbose(true);
      }

      const input = requireOption(options.input, '--input', 'the resume JSON file', 'examples/mock-resume.json');
      await requireFile(input, 'Input file');

      const { parseResume } = await import('@utils/resumeParser');
      const { validateAtsCompliance } = await import('@services/atsValidator');

      logger.info('Validating resume...');
      const resume = await parseResume({ resumePath: input, validate: true });
      const validation = validateAtsCompliance(resume);

      printAtsValidation(validation, logger.error.bind(logger));
      if (validation.errors.length === 0 && validation.warnings.length === 0) {
        logger.success('\n✅ No issues found!');
      }

      process.exit(validation.isCompliant ? 0 : 1);
    } catch (error) {
      await reportError(error);
      process.exit(1);
    }
  });

// ---------------------------------------------------------------------------
// enhanceResume
// ---------------------------------------------------------------------------

interface EnhanceOptions {
  input?: string;
  job?: string;
  output: string;
  format: string;
  verbose: boolean;
}

program
  .command('enhanceResume')
  .description('Enhance a resume based on a job description using AI')
  .alias('enhance')
  .option('-i, --input <path>', 'Path to resume.json file (required)')
  .option('-j, --job <path>', 'Path to job description file (required)')
  .option('-o, --output <path>', 'Output directory for enhanced files', './output')
  .option('-f, --format <format>', 'Output format (pdf, html)', 'pdf')
  .option('-v, --verbose', 'Enable verbose logging', false)
  .action(
    runCommand(async (options: EnhanceOptions) => {
      const input = requireOption(options.input, '--input', 'the resume JSON file', 'examples/mock-resume.json');
      const job = requireOption(options.job, '--job', 'the job description file', 'examples/mock-job-description.txt');

      const inputPath = await requireFile(input, 'Input file');
      const jobPath = await requireFile(job, 'Job description file');
      const outputDir = await requireWritableDir(options.output, true);
      const format = requireFormat(options.format);

      const { parseResume } = await import('@utils/resumeParser');
      const resume = await parseResume({ resumePath: input, validate: true });
      const jobDescription = await fs.readFile(jobPath, 'utf8');
      if (!jobDescription.trim()) {
        logger.error('❌ Error: Job description file is empty');
        process.exit(1);
      }

      const { loadAIConfig } = await import('@services/ai/config');
      const aiConfig = loadAIConfig();
      if (!aiConfig) {
        logger.error('❌ Error: AI API key not configured');
        logger.info('💡 Set AI_API_KEY (and optionally AI_PROVIDER, AI_MODEL) in your .env file');
        process.exit(1);
      }

      const { createModel } = await import('@services/ai/model');
      const { createAIClient } = await import('@services/ai/client');
      const aiClient = createAIClient({
        model: createModel(aiConfig),
        provider: aiConfig.provider,
        timeout: AI_TIMEOUT_MS,
        maxRetries: AI_MAX_RETRIES,
      });

      logger.info(`🤖 Enhancing resume with ${aiConfig.provider} (${aiConfig.model})...`);
      const { enhanceResume } = await import('@services/aiResumeEnhancementService');
      const result = await enhanceResume({ resume, jobDescription, aiClient });

      const baseName = `${path.basename(inputPath, path.extname(inputPath))}-enhanced`;
      const writeOptions = { outputDir: options.output, baseName };

      logger.info('📦 Writing output files...');
      const { generateAndWriteEnhancedResume, generateEnhancedResumeOutput } = await import('@services/enhancedResumeGenerator');
      const jsonPath = await generateAndWriteEnhancedResume(result, writeOptions);

      const { generateResumeFromObject } = await import('@services/resumeGenerator');
      const rendered = await generateResumeFromObject(
        result.enhancedResume,
        path.join(outputDir, `${baseName}.${format}`),
        { format, validate: false }
      );

      const { generateAndWriteMarkdownReport } = await import('@services/mdGenerator');
      const mdPath = path.join(outputDir, `${baseName}.md`);
      await generateAndWriteMarkdownReport(generateEnhancedResumeOutput(result, writeOptions), mdPath);

      const { required } = result.keywordCoverage;
      logger.success('\n✅ Resume enhanced');
      logger.info(`   ${format.toUpperCase()}:    ${rendered.outputPath}`);
      logger.info(`   JSON:   ${jsonPath}`);
      logger.info(`   Report: ${mdPath}`);
      if (rendered.pageCount !== undefined) {
        logger.info(`   Layout: ${rendered.pageCount} page(s), body font ${rendered.fontSizePt}pt`);
      }
      rendered.warnings.forEach(warning => logger.warn(`   ⚠️  ${warning}`));

      logger.info('\n📊 Summary');
      if (required.total > 0) {
        logger.info(`   Required skills mentioned: ${required.before}/${required.total} → ${required.after}/${required.total}`);
      }
      logger.info(`   ATS formatting score: ${result.atsScore.before} → ${result.atsScore.after}`);
      logger.info(`   Changes: ${result.improvements.length}`);
      if (required.newlyCovered.length > 0) {
        logger.warn(`   Newly mentioned (confirm you have these): ${required.newlyCovered.join(', ')}`);
      }
      if (result.rejectedEdits.length > 0) {
        logger.warn(`   Skipped ${result.rejectedEdits.length} edit(s) the resume doesn't support (see the report)`);
      }
      if (result.missingSkills.length > 0) {
        const shown = result.missingSkills.slice(0, 5).join(', ');
        logger.warn(`   Missing skills: ${shown}${result.missingSkills.length > 5 ? '...' : ''}`);
      }
    })
  );

// ---------------------------------------------------------------------------
// init
// ---------------------------------------------------------------------------

interface InitOptions {
  output: string;
  force: boolean;
}

program
  .command('init')
  .description('Create a starter resume JSON file with every section')
  .option('-o, --output <path>', 'Path for the new resume JSON file', 'resume.json')
  .option('--force', 'Overwrite the file if it already exists', false)
  .action(async (options: InitOptions) => {
    try {
      const outputPath = path.resolve(options.output);

      if (!options.force && (await fs.pathExists(outputPath))) {
        logger.error(`❌ Error: File already exists: ${outputPath}`);
        logger.info('💡 Use --force to overwrite it, or choose another path with --output');
        process.exit(1);
      }

      const { createStarterResume } = await import('@utils/starterResume');
      await fs.ensureDir(path.dirname(outputPath));
      await fs.writeJson(outputPath, createStarterResume(), { spaces: 2 });

      logger.success(`✅ Created ${outputPath}`);
      logger.info('💡 Edit the placeholders, then run: generate --input <path> --output <file>.pdf');
      logger.info('   Set "disabled": true on any entry to hide it from the resume');
      process.exit(0);
    } catch (error) {
      logger.error(`\n❌ Error: ${error instanceof Error ? error.message : String(error)}`);
      process.exit(1);
    }
  });

if (require.main === module) {
  program.parse();
}

export default program;
