/**
 * PDF generator utility
 * Converts HTML to PDF using Puppeteer
 */

import puppeteer, { type Browser, type Page } from 'puppeteer';
import * as fs from 'fs-extra';
import * as path from 'path';
import { logger } from '@utils/logger';

export interface PdfGeneratorOptions {
  outputPath: string;
  /** PDF format (default: 'Letter') */
  format?: 'Letter' | 'Legal' | 'Tabloid' | 'Ledger' | 'A0' | 'A1' | 'A2' | 'A3' | 'A4' | 'A5' | 'A6';
  /** Margins in inches */
  margins?: {
    top?: string;
    right?: string;
    bottom?: string;
    left?: string;
  };
  printBackground?: boolean;
  /** Timeout in milliseconds (default: 30000) */
  timeout?: number;
  displayHeaderFooter?: boolean;
}

export class PdfGenerationError extends Error {
  constructor(message: string, public readonly originalError?: Error) {
    super(`PDF generation failed: ${message}`);
    this.name = 'PdfGenerationError';
    this.cause = originalError;
  }
}

const DEFAULT_PDF_OPTIONS: Required<Omit<PdfGeneratorOptions, 'outputPath'>> = {
  format: 'Letter',
  margins: {
    top: '0.5in',
    right: '0.5in',
    bottom: '0.5in',
    left: '0.5in',
  },
  printBackground: true,
  timeout: 30000,
  displayHeaderFooter: false,
};

/** Cached so repeated renders (autofit) reuse one browser */
let browserInstance: Browser | null = null;

/** Get or create browser instance */
export async function getBrowser(): Promise<Browser> {
  if (!browserInstance) {
    logger.debug('Launching Puppeteer browser...');
    browserInstance = await puppeteer.launch({
      headless: true,
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-accelerated-2d-canvas',
        '--disable-gpu',
      ],
    });
    logger.debug('Browser launched successfully');
  }
  return browserInstance;
}

export async function closeBrowser(): Promise<void> {
  if (browserInstance) {
    await browserInstance.close();
    browserInstance = null;
    logger.debug('Puppeteer browser closed');
  }
}

/**
 * The area a page's content occupies in the PDF: Letter (8.5in x 11in) minus the
 * 0.5in margins in DEFAULT_PDF_OPTIONS, at 96 DPI. Keep in sync with those margins.
 */
const CONTENT_AREA = { width: 720, height: 960 } as const;

export interface PageCounter {
  /** How many PDF pages the HTML would take */
  count(html: string): Promise<number>;
  close(): Promise<void>;
}

/**
 * Counts pages by laying the HTML out the way the PDF will: print media at the
 * content-area width, then dividing the content height by the page height.
 */
export async function createPageCounter(): Promise<PageCounter> {
  const browser = await getBrowser();
  const page = await browser.newPage();
  await page.setViewport({ ...CONTENT_AREA, deviceScaleFactor: 1 });
  await page.emulateMediaType('print');

  return {
    async count(html: string): Promise<number> {
      await page.setContent(html, { waitUntil: 'domcontentloaded' });
      // Evaluated as a string because the project doesn't include the DOM lib
      const height = (await page.evaluate('document.documentElement.scrollHeight')) as number;
      return Math.max(1, Math.ceil(height / CONTENT_AREA.height));
    },
    close: async (): Promise<void> => {
      await page.close();
    },
  };
}

export async function generatePdfFromHtml(
  html: string,
  options: PdfGeneratorOptions
): Promise<string> {
  const {
    outputPath,
    format = DEFAULT_PDF_OPTIONS.format,
    margins = DEFAULT_PDF_OPTIONS.margins,
    printBackground = DEFAULT_PDF_OPTIONS.printBackground,
    timeout = DEFAULT_PDF_OPTIONS.timeout,
    displayHeaderFooter = DEFAULT_PDF_OPTIONS.displayHeaderFooter,
  } = options;

  logger.debug(`Generating PDF from HTML: ${outputPath}`);

  const outputDir = path.dirname(outputPath);
  await fs.ensureDir(outputDir);

  let page: Page | null = null;
  let browser: Browser | null = null;

  try {
    browser = await getBrowser();

    page = await browser.newPage();

    await Promise.race([
      page.setContent(html, { waitUntil: 'domcontentloaded' }),
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error('HTML loading timeout')), timeout)
      ),
    ]).catch((error: unknown) => {
      const cause = error instanceof Error ? error : new Error(String(error));
      throw new PdfGenerationError(`Failed to load HTML content: ${cause.message}`, cause);
    });

    const pdfBuffer = await page.pdf({
      format,
      margin: margins,
      printBackground,
      displayHeaderFooter,
      preferCSSPageSize: false,
    });

    await fs.writeFile(outputPath, pdfBuffer);

    const stats = await fs.stat(outputPath);
    const fileSizeMB = stats.size / (1024 * 1024);

    if (fileSizeMB > 2) {
      logger.warn(`Generated PDF is large: ${fileSizeMB.toFixed(2)}MB (recommended: < 2MB)`);
    }

    logger.debug(`PDF generated successfully: ${outputPath} (${fileSizeMB.toFixed(2)}MB)`);

    return outputPath;
  } catch (error) {
    if (error instanceof PdfGenerationError) {
      throw error;
    }
    throw new PdfGenerationError(
      `Unexpected error during PDF generation: ${error instanceof Error ? error.message : String(error)}`,
      error instanceof Error ? error : undefined
    );
  } finally {
    if (page) {
      await page.close().catch(() => {
        // Ignore errors when closing page
      });
    }
  }
}

export async function generatePdfFromFile(
  htmlFilePath: string,
  options: PdfGeneratorOptions
): Promise<string> {
  const exists = await fs.pathExists(htmlFilePath);
  if (!exists) {
    throw new PdfGenerationError(`HTML file not found: ${htmlFilePath}`);
  }

  const html = await fs.readFile(htmlFilePath, 'utf-8');

  return generatePdfFromHtml(html, options);
}
