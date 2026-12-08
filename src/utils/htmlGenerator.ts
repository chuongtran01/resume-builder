/**
 * HTML generator utility
 * Generates standalone HTML files from template output
 */

import * as fs from 'fs-extra';
import * as path from 'path';
import { logger } from '@utils/logger';

export interface HtmlGeneratorOptions {
  outputPath: string;
  validate?: boolean;
  format?: boolean;
}

export class HtmlValidationError extends Error {
  constructor(message: string) {
    super(`HTML validation failed: ${message}`);
    this.name = 'HtmlValidationError';
  }
}

export function validateHtml(html: string): { isValid: boolean; errors: string[] } {
  const errors: string[] = [];

  if (!html.includes('<!DOCTYPE')) {
    errors.push('Missing DOCTYPE declaration');
  }

  if (!html.includes('<html')) {
    errors.push('Missing <html> tag');
  }

  if (!html.includes('<head')) {
    errors.push('Missing <head> tag');
  }

  if (!html.includes('<body')) {
    errors.push('Missing <body> tag');
  }

  if ((html.match(/<html/g) || []).length !== (html.match(/<\/html>/g) || []).length) {
    errors.push('Mismatched <html> tags');
  }

  if ((html.match(/<head/g) || []).length !== (html.match(/<\/head>/g) || []).length) {
    errors.push('Mismatched <head> tags');
  }

  if ((html.match(/<body/g) || []).length !== (html.match(/<\/body>/g) || []).length) {
    errors.push('Mismatched <body> tags');
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
}

export function formatHtml(html: string): string {
  // Basic HTML formatting - add newlines after major tags
  let formatted = html
    .replace(/(<html[^>]*>)/gi, '$1\n')
    .replace(/(<\/html>)/gi, '\n$1')
    .replace(/(<head[^>]*>)/gi, '$1\n')
    .replace(/(<\/head>)/gi, '\n$1')
    .replace(/(<body[^>]*>)/gi, '$1\n')
    .replace(/(<\/body>)/gi, '\n$1')
    .replace(/(<style[^>]*>)/gi, '$1\n')
    .replace(/(<\/style>)/gi, '\n$1');

  // Clean up excessive newlines
  formatted = formatted.replace(/\n{3,}/g, '\n\n');

  return formatted.trim();
}

export async function generateHtmlFile(
  html: string,
  options: HtmlGeneratorOptions
): Promise<string> {
  const { outputPath, validate = true, format = false } = options;

  logger.debug(`Generating HTML file: ${outputPath}`);

  if (validate) {
    const validation = validateHtml(html);
    if (!validation.isValid) {
      throw new HtmlValidationError(validation.errors.join(', '));
    }
  }

  // Format HTML if requested
  const finalHtml = format ? formatHtml(html) : html;

  const outputDir = path.dirname(outputPath);
  await fs.ensureDir(outputDir);

  await fs.writeFile(outputPath, finalHtml, 'utf-8');

  logger.debug(`HTML file generated successfully: ${outputPath}`);

  return outputPath;
}

/**
 * Generates HTML string (doesn't write to file)
 * Useful for API responses
 */
export function generateHtmlString(html: string, validate = true): string {
  if (validate) {
    const validation = validateHtml(html);
    if (!validation.isValid) {
      throw new HtmlValidationError(validation.errors.join(', '));
    }
  }

  return html;
}
