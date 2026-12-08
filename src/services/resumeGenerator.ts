/**
 * Resume generator service
 * Orchestrates parsing, template rendering, and PDF/HTML generation
 */

import type { Resume } from '@resume-types/resume.types';
import type { ResumeTemplate } from '@resume-types/template.types';
import { parseResume } from '@utils/resumeParser';
import { atsTemplate } from '@templates/ats';
import { generateHtmlFile, generateHtmlString } from '@utils/htmlGenerator';
import { generatePdfFromHtml, calculatePageCount, getBrowser } from '@utils/pdfGenerator';
import { validateAtsCompliance, type AtsValidationResult } from '@services/atsValidator';
import { logger } from '@utils/logger';
import * as fs from 'fs-extra';

export type OutputFormat = 'pdf' | 'html';

export interface GeneratorOptions {
  /** Default: 'pdf' */
  format?: OutputFormat;
  validate?: boolean;
}

export interface GeneratorResult {
  outputPath: string;
  format: OutputFormat;
  template: string;
  /** Bytes */
  fileSize: number;
  /** Present only when validation was requested */
  atsValidation?: AtsValidationResult;
  warnings: string[];
}

/**
 * Binary-searches a typography multiplier (font sizes and line heights, 9pt to
 * 11pt) for the largest size that fits on one page. Returns the rendered HTML.
 */
async function autofitResumeToPage(
  resume: Resume,
  template: ResumeTemplate
): Promise<string> {
  const MIN_MULTIPLIER = 0.818; // 9pt / 11pt
  const MAX_MULTIPLIER = 1.0;
  const MULTIPLIER_STEP = 0.023; // ~0.25pt
  const EPSILON = 0.001; // bound increment, prevents an infinite loop
  const MAX_ITERATIONS = 20;

  const browser = await getBrowser();
  if (!browser) {
    throw new Error('Browser instance not available');
  }
  const page = await browser.newPage();

  try {
    await page.setViewport({
      width: 816, // Letter width at 96 DPI
      height: 1056, // Letter height at 96 DPI
      deviceScaleFactor: 1,
    });

    const html = template.render(resume, { multiplier: MAX_MULTIPLIER });

    logger.debug('Checking initial page count...');
    const initialCount = await calculatePageCount(html, page);
    logger.debug(`Initial page count: ${initialCount.pageCount}`);

    if (initialCount.pageCount <= 1) {
      logger.debug('Resume already fits on one page at 11pt - skipping autofit');
      return html;
    }

    const roundToStep = (mult: number): number => {
      return Math.round(mult / MULTIPLIER_STEP) * MULTIPLIER_STEP;
    };

    let low = MIN_MULTIPLIER;
    let high = MAX_MULTIPLIER;
    let bestMultiplier = MAX_MULTIPLIER;
    let bestHtml = html;
    let iterations = 0;

    logger.debug(`Starting binary search autofit (range: ${MIN_MULTIPLIER} to ${MAX_MULTIPLIER})`);

    while (high >= low && iterations < MAX_ITERATIONS) {
      iterations++;
      const mid = roundToStep((low + high) / 2);

      if (mid < low || mid > high) {
        break;
      }

      logger.debug(`Iteration ${iterations}: Trying multiplier ${mid.toFixed(3)} (≈${(11 * mid).toFixed(1)}pt)`);

      const updatedHtml = template.render(resume, { multiplier: mid });

      const result = await calculatePageCount(updatedHtml, page);

      logger.debug(`  Page count: ${result.pageCount}`);

      if (result.pageCount <= 1) {
        bestMultiplier = mid;
        bestHtml = updatedHtml;
        low = mid + EPSILON; // look for a larger multiplier that still fits
        logger.debug(`  ✓ Fits! Trying larger multiplier...`);
      } else {
        high = Math.max(mid - EPSILON, low);
        logger.debug(`  ✗ Doesn't fit, trying smaller multiplier...`);
      }
    }

    const bestResult = await calculatePageCount(bestHtml, page);
    if (bestResult.pageCount > 1) {
      logger.debug(`Binary search result still doesn't fit (${bestResult.pageCount} pages). Trying minimum multiplier ${MIN_MULTIPLIER.toFixed(3)} (≈${(11 * MIN_MULTIPLIER).toFixed(1)}pt)...`);
      const minHtml = template.render(resume, { multiplier: MIN_MULTIPLIER });
      const minResult = await calculatePageCount(minHtml, page);
      logger.debug(`  Page count: ${minResult.pageCount}`);

      bestMultiplier = MIN_MULTIPLIER;
      bestHtml = minHtml;

      if (minResult.pageCount <= 1) {
        logger.debug(`  ✓ Fits at minimum multiplier!`);
      } else {
        logger.debug(`  ✗ Still doesn't fit at minimum multiplier`);
      }
    }

    if (iterations >= MAX_ITERATIONS) {
      logger.warn(`Binary search reached max iterations (${MAX_ITERATIONS}), using best result`);
    }

    if (bestMultiplier < MAX_MULTIPLIER) {
      logger.info(`Autofit applied: multiplier ${bestMultiplier.toFixed(3)} (≈${(11 * bestMultiplier).toFixed(1)}pt)`);
    } else if (bestMultiplier === MIN_MULTIPLIER && initialCount.pageCount > 1) {
      logger.warn(`Content still doesn't fit at minimum multiplier (${MIN_MULTIPLIER}), using minimum size`);
    }

    return bestHtml;
  } catch (error) {
    logger.error(`Autofit failed: ${error instanceof Error ? error.message : String(error)}`);
    return template.render(resume, { multiplier: MAX_MULTIPLIER });
  } finally {
    await page.close();
  }
}

export async function generateResumeFromFile(
  resumePath: string,
  outputPath: string,
  options: GeneratorOptions = {}
): Promise<GeneratorResult> {
  const {
    format: outputFormat = 'pdf',
    validate: runValidation = false,
  } = options;

  logger.debug('Parsing resume...');
  const resume = await parseResume({
    resumePath,
    validate: true,
  });

  logger.debug(`Selecting template: ${atsTemplate.name}`);
  const template = atsTemplate;

  let atsValidation: AtsValidationResult | undefined;
  const warnings: string[] = [];

  if (runValidation) {
    logger.debug('Running ATS validation...');
    atsValidation = validateAtsCompliance(resume);
    warnings.push(...atsValidation.warnings);
    if (atsValidation.errors.length > 0) {
      logger.warn(`ATS validation found ${atsValidation.errors.length} errors`);
      warnings.push(...atsValidation.errors);
    }
  }

  let html: string;
  if (outputFormat === 'pdf') {
    logger.debug('Rendering template with autofit to fit on one page...');
    html = await autofitResumeToPage(resume, template);
  } else {
    logger.debug('Rendering template...');
    html = template.render(resume);
  }

  let finalOutputPath: string;
  let fileSize: number;

  if (outputFormat === 'html') {
    logger.debug('Generating HTML file...');
    finalOutputPath = await generateHtmlFile(html, {
      outputPath,
      validate: true,
    });

    const stats = await fs.stat(finalOutputPath);
    fileSize = stats.size;
  } else {
    logger.debug('Generating PDF file...');
    finalOutputPath = await generatePdfFromHtml(html, {
      outputPath,
    });

    const stats = await fs.stat(finalOutputPath);
    fileSize = stats.size;

    const fileSizeMB = fileSize / (1024 * 1024);
    if (fileSizeMB > 2) {
      warnings.push(
        `Generated PDF is ${fileSizeMB.toFixed(2)}MB (recommended: < 2MB for ATS systems)`
      );
    }
  }

  return {
    outputPath: finalOutputPath,
    format: outputFormat,
    template: atsTemplate.name,
    fileSize,
    atsValidation,
    warnings,
  };
}

export async function generateResumeFromObject(
  resume: Resume,
  outputPath: string,
  options: GeneratorOptions = {}
): Promise<GeneratorResult> {
  const {
    format: outputFormat = 'pdf',
    validate: runValidation = false,
  } = options;

  logger.debug(`Selecting template: ${atsTemplate.name}`);
  const template = atsTemplate;

  let atsValidation: AtsValidationResult | undefined;
  const warnings: string[] = [];

  if (runValidation) {
    logger.debug('Running ATS validation...');
    atsValidation = validateAtsCompliance(resume);
    warnings.push(...atsValidation.warnings);
    if (atsValidation.errors.length > 0) {
      logger.warn(`ATS validation found ${atsValidation.errors.length} errors`);
      warnings.push(...atsValidation.errors);
    }
  }

  let html: string;
  if (outputFormat === 'pdf') {
    logger.debug('Rendering template with autofit to fit on one page...');
    html = await autofitResumeToPage(resume, template);
  } else {
    logger.debug('Rendering template...');
    html = template.render(resume);
  }

  let finalOutputPath: string;
  let fileSize: number;

  if (outputFormat === 'html') {
    logger.debug('Generating HTML file...');
    finalOutputPath = await generateHtmlFile(html, {
      outputPath,
      validate: true,
    });

    const stats = await fs.stat(finalOutputPath);
    fileSize = stats.size;
  } else {
    logger.debug('Generating PDF file...');
    finalOutputPath = await generatePdfFromHtml(html, {
      outputPath,
    });

    const stats = await fs.stat(finalOutputPath);
    fileSize = stats.size;

    const fileSizeMB = fileSize / (1024 * 1024);
    if (fileSizeMB > 2) {
      warnings.push(
        `Generated PDF is ${fileSizeMB.toFixed(2)}MB (recommended: < 2MB for ATS systems)`
      );
    }
  }

  return {
    outputPath: finalOutputPath,
    format: outputFormat,
    template: atsTemplate.name,
    fileSize,
    atsValidation,
    warnings,
  };
}

// Kept async so callers get a Promise and thrown errors surface as rejections.
// eslint-disable-next-line @typescript-eslint/require-await
export async function generateResumeHtml(
  resume: Resume
): Promise<string> {
  const template = atsTemplate;

  const html = template.render(resume);

  return generateHtmlString(html, true);
}
