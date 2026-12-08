/**
 * Resume generator service
 * Orchestrates parsing, template rendering, and PDF/HTML generation
 */

import type { Resume } from '@resume-types/resume.types';
import type { ResumeTemplate } from '@resume-types/template.types';
import { parseResume } from '@utils/resumeParser';
import { atsTemplate } from '@templates/ats';
import { generateHtmlFile, generateHtmlString } from '@utils/htmlGenerator';
import { generatePdfFromHtml, createPageCounter, type PageCounter } from '@utils/pdfGenerator';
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
  /** PDF only: pages in the output, and the body font size autofit settled on */
  pageCount?: number;
  fontSizePt?: number;
  warnings: string[];
}

const BASE_FONT_PT = 11;
const MIN_FONT_PT = 9;
const FONT_STEP_PT = 0.25;
/** Body font sizes to try, largest first (11pt down to 9pt) */
const FONT_SIZES_PT = Array.from(
  { length: Math.round((BASE_FONT_PT - MIN_FONT_PT) / FONT_STEP_PT) + 1 },
  (_, i) => BASE_FONT_PT - i * FONT_STEP_PT
);

interface Layout {
  html: string;
  fontSizePt: number;
  /** Undefined when autofit failed and the default size was used unmeasured */
  pageCount?: number;
}

/**
 * Finds the largest body font size (11pt down to 9pt) at which the resume fits on
 * one page, scaling font sizes and line heights together. A larger size never
 * fits when a smaller one doesn't, so a binary search over the sizes is enough.
 * If even 9pt doesn't fit, returns the 9pt layout and its real page count.
 */
async function autofitResumeToPage(resume: Resume, template: ResumeTemplate): Promise<Layout> {
  const render = (fontSizePt: number): string =>
    template.render(resume, { multiplier: fontSizePt / BASE_FONT_PT });

  let counter: PageCounter | undefined;
  try {
    const active = (counter = await createPageCounter());
    const pages = new Map<number, number>();
    const measure = async (index: number): Promise<number> => {
      const count = await active.count(render(FONT_SIZES_PT[index]!));
      pages.set(index, count);
      logger.debug(`Autofit: ${FONT_SIZES_PT[index]}pt -> ${count} page(s)`);
      return count;
    };

    let low = 0;
    let high = FONT_SIZES_PT.length - 1;
    let fitting = -1;
    while (low <= high) {
      const mid = (low + high) >> 1;
      if ((await measure(mid)) <= 1) {
        fitting = mid;
        high = mid - 1;
      } else {
        low = mid + 1;
      }
    }

    const index = fitting >= 0 ? fitting : FONT_SIZES_PT.length - 1;
    return {
      html: render(FONT_SIZES_PT[index]!),
      fontSizePt: FONT_SIZES_PT[index]!,
      pageCount: pages.get(index),
    };
  } catch (error) {
    logger.warn(`Autofit failed, using the default size: ${error instanceof Error ? error.message : String(error)}`);
    return { html: render(BASE_FONT_PT), fontSizePt: BASE_FONT_PT };
  } finally {
    await counter?.close();
  }
}

/** Generate a resume file from a resume JSON file */
export async function generateResumeFromFile(
  resumePath: string,
  outputPath: string,
  options: GeneratorOptions = {}
): Promise<GeneratorResult> {
  const resume = await parseResume({ resumePath, validate: true });
  return generateResumeFromObject(resume, outputPath, options);
}

/** Generate a resume file from a parsed resume */
export async function generateResumeFromObject(
  resume: Resume,
  outputPath: string,
  options: GeneratorOptions = {}
): Promise<GeneratorResult> {
  const { format = 'pdf', validate = false } = options;
  const template = atsTemplate;

  let atsValidation: AtsValidationResult | undefined;
  const warnings: string[] = [];
  if (validate) {
    atsValidation = validateAtsCompliance(resume);
    warnings.push(...atsValidation.warnings, ...atsValidation.errors);
  }

  let finalOutputPath: string;
  let layout: Layout | undefined;

  if (format === 'html') {
    finalOutputPath = await generateHtmlFile(template.render(resume), { outputPath, validate: true });
  } else {
    layout = await autofitResumeToPage(resume, template);
    finalOutputPath = await generatePdfFromHtml(layout.html, { outputPath });
    if (layout.pageCount !== undefined && layout.pageCount > 1) {
      warnings.push(
        `Resume is ${layout.pageCount} pages even at ${layout.fontSizePt}pt; shorten it to fit on one page`
      );
    }
  }

  const fileSize = (await fs.stat(finalOutputPath)).size;
  const fileSizeMB = fileSize / (1024 * 1024);
  if (format === 'pdf' && fileSizeMB > 2) {
    warnings.push(`Generated PDF is ${fileSizeMB.toFixed(2)}MB (recommended: < 2MB for ATS systems)`);
  }

  return {
    outputPath: finalOutputPath,
    format,
    template: template.name,
    fileSize,
    atsValidation,
    pageCount: layout?.pageCount,
    fontSizePt: layout?.fontSizePt,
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
