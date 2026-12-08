/**
 * Unit tests for resume generator service
 */

import * as fs from 'fs-extra';
import * as path from 'path';
import {
  type GeneratorOptions,
  generateResumeFromFile,
  generateResumeFromObject,
  generateResumeHtml,
} from '@services/resumeGenerator';
import type { Resume } from '@resume-types/resume.types';
import { createPageCounter } from '@utils/pdfGenerator';


// Mock dependencies
jest.mock('@utils/logger', () => ({
  logger: {
    info: jest.fn(),
    debug: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
  },
}));

// Mock PDF generator to return a file path and create the file
jest.mock('@utils/pdfGenerator', () => ({
  generatePdfFromHtml: jest.fn().mockImplementation(async (_html: string, options: { outputPath: string }) => {
    const fs = require('fs-extra');
    await fs.ensureDir(require('path').dirname(options.outputPath));
    await fs.writeFile(options.outputPath, Buffer.from('mock pdf content'));
    return options.outputPath;
  }),
  createPageCounter: jest.fn().mockResolvedValue({
    count: jest.fn().mockResolvedValue(1),
    close: jest.fn(),
  }),
}));

describe('ResumeGenerator', () => {
  const testResume: Resume = {
    personalInfo: {
      name: 'John Doe',
      email: 'john@example.com',
      phone: '+1 123-456-7890',
      location: 'San Francisco, CA',
    },
    summary: 'Software engineer with 5 years of experience',
    experience: [
      {
        company: 'Tech Corp',
        role: 'Senior Engineer',
        startDate: '2020-01',
        endDate: 'Present',
        location: 'Remote',
        bulletPoints: ['Built scalable APIs', 'Led team of 5'],
      },
    ],
  };

  const testResumePath = path.join(__dirname, '../fixtures/test-resume.json');
  const testOutputPath = path.join(__dirname, '../output/test-resume.pdf');

  it('does not expose template rendering options', () => {
    const options: GeneratorOptions = {
      format: 'pdf',
      // @ts-expect-error templateOptions is internal to autofit and templates
      templateOptions: { multiplier: 0.9 },
    };

    expect(options.format).toBe('pdf');
  });

  beforeEach(() => {
    jest.clearAllMocks();
    // Ensure output directory exists
    fs.ensureDirSync(path.dirname(testOutputPath));
  });

  afterEach(() => {
    // Clean up test files
    if (fs.existsSync(testOutputPath)) {
      fs.removeSync(testOutputPath);
    }
  });

  describe('generateResumeFromFile', () => {
    it('should generate PDF from resume file', async () => {
      // Create test resume file
      await fs.ensureDir(path.dirname(testResumePath));
      await fs.writeJson(testResumePath, testResume);

      const result = await generateResumeFromFile(testResumePath, testOutputPath, {
        format: 'pdf',
      });

      expect(result.format).toBe('pdf');
      expect(result.template).toBe('ats');
      expect(result.outputPath).toBeDefined();
      expect(result.fileSize).toBeGreaterThan(0);
    });

    it('should generate HTML from resume file', async () => {
      // Create test resume file
      await fs.ensureDir(path.dirname(testResumePath));
      await fs.writeJson(testResumePath, testResume);

      const htmlOutputPath = testOutputPath.replace('.pdf', '.html');
      const result = await generateResumeFromFile(testResumePath, htmlOutputPath, {
        format: 'html',
      });

      expect(result.format).toBe('html');
      expect(result.template).toBe('ats');
      expect(result.outputPath).toBe(htmlOutputPath);
      expect(fs.existsSync(htmlOutputPath)).toBe(true);

      // Clean up
      if (fs.existsSync(htmlOutputPath)) {
        fs.removeSync(htmlOutputPath);
      }
    });

    it('should run ATS validation when requested', async () => {
      await fs.ensureDir(path.dirname(testResumePath));
      await fs.writeJson(testResumePath, testResume);

      const result = await generateResumeFromFile(testResumePath, testOutputPath, {
        validate: true,
      });

      expect(result.atsValidation).toBeDefined();
      expect(result.atsValidation?.score).toBeGreaterThanOrEqual(0);
      expect(result.atsValidation?.score).toBeLessThanOrEqual(100);
    });

    it('should include warnings in result', async () => {
      await fs.ensureDir(path.dirname(testResumePath));
      await fs.writeJson(testResumePath, testResume);

      const result = await generateResumeFromFile(testResumePath, testOutputPath, {
        validate: true,
      });

      expect(Array.isArray(result.warnings)).toBe(true);
    });
  });

  describe('generateResumeFromObject', () => {
    it('should generate PDF from Resume object', async () => {
      const result = await generateResumeFromObject(testResume, testOutputPath, {
        format: 'pdf',
      });

      expect(result.format).toBe('pdf');
      expect(result.template).toBe('ats');
      expect(result.outputPath).toBeDefined();
      expect(result.fileSize).toBeGreaterThan(0);
    });

    it('should generate HTML from Resume object', async () => {
      const htmlOutputPath = testOutputPath.replace('.pdf', '.html');
      const result = await generateResumeFromObject(testResume, htmlOutputPath, {
        format: 'html',
      });

      expect(result.format).toBe('html');
      expect(result.template).toBe('ats');
      expect(result.outputPath).toBe(htmlOutputPath);
      expect(fs.existsSync(htmlOutputPath)).toBe(true);

      // Clean up
      if (fs.existsSync(htmlOutputPath)) {
        fs.removeSync(htmlOutputPath);
      }
    });

    it('should run ATS validation when requested', async () => {
      const result = await generateResumeFromObject(testResume, testOutputPath, {
        validate: true,
      });

      expect(result.atsValidation).toBeDefined();
      expect(result.atsValidation?.score).toBeGreaterThanOrEqual(0);
      expect(result.atsValidation?.score).toBeLessThanOrEqual(100);
    });

    it('should use the ATS template', async () => {
      const result = await generateResumeFromObject(testResume, testOutputPath, {
        format: 'pdf',
      });

      expect(result.template).toBe('ats');
    });
  });

  describe('autofit', () => {
    const mockCounter = (count: (html: string) => number | Promise<number>) => {
      const close = jest.fn();
      (createPageCounter as jest.Mock).mockResolvedValueOnce({
        count: jest.fn().mockImplementation(async (html: string) => count(html)),
        close,
      });
      return close;
    };
    // The template writes the body font size into the CSS, e.g. "font-size: 10.3pt"
    const fontPt = (html: string): number => Number(/body \{[^}]*?font-size: ([\d.]+)pt/s.exec(html)?.[1] ?? NaN);

    it('keeps 11pt when the resume already fits', async () => {
      const close = mockCounter(() => 1);
      const result = await generateResumeFromObject(testResume, testOutputPath, { format: 'pdf' });

      expect(result.fontSizePt).toBe(11);
      expect(result.pageCount).toBe(1);
      expect(result.warnings).toEqual([]);
      expect(close).toHaveBeenCalled();
    });

    it('picks the largest size that fits', async () => {
      // Fits only at 10pt or smaller
      mockCounter(html => (fontPt(html) <= 10.05 ? 1 : 2));
      const result = await generateResumeFromObject(testResume, testOutputPath, { format: 'pdf' });

      expect(result.fontSizePt).toBe(10);
      expect(result.pageCount).toBe(1);
    });

    it('uses 9pt and warns when nothing fits', async () => {
      mockCounter(() => 2);
      const result = await generateResumeFromObject(testResume, testOutputPath, { format: 'pdf' });

      expect(result.fontSizePt).toBe(9);
      expect(result.pageCount).toBe(2);
      expect(result.warnings.join(' ')).toMatch(/2 pages even at 9pt/);
    });

    it('falls back to the default size when measuring fails', async () => {
      const close = mockCounter(() => {
        throw new Error('browser crashed');
      });
      const result = await generateResumeFromObject(testResume, testOutputPath, { format: 'pdf' });

      expect(result.fontSizePt).toBe(11);
      expect(result.pageCount).toBeUndefined();
      expect(close).toHaveBeenCalled();
    });

    it('does not measure or report layout for HTML output', async () => {
      const before = (createPageCounter as jest.Mock).mock.calls.length;
      const result = await generateResumeFromObject(testResume, testOutputPath.replace('.pdf', '.html'), { format: 'html' });

      expect((createPageCounter as jest.Mock).mock.calls.length).toBe(before);
      expect(result.pageCount).toBeUndefined();
      fs.removeSync(result.outputPath);
    });
  });

  describe('generateResumeHtml', () => {
    it('should generate HTML string from Resume object', async () => {
      const html = await generateResumeHtml(testResume);

      expect(typeof html).toBe('string');
      expect(html).toContain('<!DOCTYPE html>');
      expect(html).toContain('John Doe');
      expect(html).toContain('john@example.com');
    });

    it('should render the ATS template', async () => {
      const html = await generateResumeHtml(testResume);

      expect(html).toContain('<!DOCTYPE html>');
      expect(html).toContain('Times New Roman');
    });
  });

  describe('error handling', () => {
    it('should handle missing resume file gracefully', async () => {
      const nonExistentPath = path.join(__dirname, '../fixtures/non-existent.json');

      await expect(
        generateResumeFromFile(nonExistentPath, testOutputPath)
      ).rejects.toThrow();
    });

    it('should handle invalid JSON gracefully', async () => {
      const invalidJsonPath = path.join(__dirname, '../fixtures/invalid-resume.json');
      await fs.ensureDir(path.dirname(invalidJsonPath));
      await fs.writeFile(invalidJsonPath, '{ invalid json }');

      await expect(
        generateResumeFromFile(invalidJsonPath, testOutputPath)
      ).rejects.toThrow();
    });
  });
});
