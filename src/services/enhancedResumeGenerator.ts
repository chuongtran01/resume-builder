/**
 * Enhanced resume JSON generator service
 * Combines enhanced resume with change tracking metadata into final JSON output
 */

import * as fs from 'fs-extra';
import * as path from 'path';
import type { EnhancementResult, EnhancedResumeOutput, ChangeDetail } from '@resume-types/enhancement.types';
import { logger } from '@utils/logger';

export class OutputDirectoryError extends Error {
  constructor(message: string, public readonly directory: string) {
    super(message);
    this.name = 'OutputDirectoryError';
  }
}

export class JsonWriteError extends Error {
  constructor(message: string, public readonly filePath: string) {
    super(message);
    this.name = 'JsonWriteError';
  }
}

export interface EnhancedResumeGeneratorOptions {
  outputDir?: string;
  /** Base name for output files (default: 'enhancedResume') */
  baseName?: string;
}

const DEFAULT_OPTIONS: Required<EnhancedResumeGeneratorOptions> = {
  outputDir: './output',
  baseName: 'enhancedResume',
};

export function generateEnhancedResumeOutput(
  result: EnhancementResult,
  options: EnhancedResumeGeneratorOptions = {}
): EnhancedResumeOutput {
  const opts = { ...DEFAULT_OPTIONS, ...options };
  
  const outputDir = path.resolve(opts.outputDir);
  
  const pdfPath = path.join(outputDir, `${opts.baseName}.pdf`);
  const mdPath = path.join(outputDir, `${opts.baseName}.md`);
  
  const changesDetail: ChangeDetail[] = result.improvements.map(improvement => ({
    old: improvement.original,
    new: improvement.suggested,
    section: improvement.section,
    type: improvement.type,
  }));

  const changesSummary = generateChangesSummary(changesDetail);

  const suggestions = result.recommendations;

  // Identify highlighted skills from keyword suggestions and resume
  const highlightedSkills = identifyHighlightedSkills(
    result.keywordSuggestions,
    result.enhancedResume
  );

  logger.debug(`Generated enhanced resume output structure with ${changesDetail.length} changes`);

  return {
    updatedResume: result.enhancedResume,
    suggestions,
    highlightedSkills,
    changesSummary,
    changesDetail,
    pdfPath,
    mdPath,
  };
}

function generateChangesSummary(changes: ChangeDetail[]): string {
  if (changes.length === 0) {
    return 'No changes were made to the resume.';
  }

  const bulletPointChanges = changes.filter(c => c.type === 'bulletPoint').length;
  const skillChanges = changes.filter(c => c.type === 'skill').length;
  const summaryChanges = changes.filter(c => c.type === 'summary').length;

  const parts: string[] = [];

  if (bulletPointChanges > 0) {
    parts.push(`${bulletPointChanges} bullet point${bulletPointChanges > 1 ? 's' : ''} ${bulletPointChanges > 1 ? 'were' : 'was'} enhanced`);
  }

  if (skillChanges > 0) {
    parts.push(`skills were reordered to prioritize job-relevant technologies`);
  }

  if (summaryChanges > 0) {
    parts.push(`summary was updated to include relevant keywords`);
  }

  return `Enhanced resume with ${changes.length} total change${changes.length > 1 ? 's' : ''}. ${parts.join(', ')}.`;
}

function identifyHighlightedSkills(
  keywordSuggestions: EnhancementResult['keywordSuggestions'],
  resume: EnhancementResult['enhancedResume']
): string[] {
  const highlighted: string[] = [];
  const resumeText = JSON.stringify(resume).toLowerCase();

  for (const suggestion of keywordSuggestions) {
    if (suggestion.importance === 'high' && resumeText.includes(suggestion.keyword.toLowerCase())) {
      highlighted.push(suggestion.keyword);
    }
  }

  // Also check for skills in the resume that match keywords
  if (resume.skills && typeof resume.skills === 'object' && resume.skills.categories) {
    for (const category of resume.skills.categories) {
      if (category.items) {
        for (const item of category.items) {
          const matchesKeyword = keywordSuggestions.some(
            ks => ks.importance === 'high' && 
            item.toLowerCase().includes(ks.keyword.toLowerCase())
          );
          if (matchesKeyword && !highlighted.includes(item)) {
            highlighted.push(item);
          }
        }
      }
    }
  }

  return highlighted.slice(0, 15); // Limit to top 15
}

export async function writeEnhancedResumeJson(
  output: EnhancedResumeOutput,
  filePath: string
): Promise<void> {
  try {
    // Resolve absolute path
    const absolutePath = path.resolve(filePath);
    const outputDir = path.dirname(absolutePath);

    logger.debug(`Ensuring output directory exists: ${outputDir}`);
    await fs.ensureDir(outputDir);

    try {
      await fs.access(outputDir, fs.constants.W_OK);
    } catch (error) {
      throw new OutputDirectoryError(
        `Cannot write to output directory: ${outputDir}`,
        outputDir
      );
    }

    // Prepare JSON data with proper formatting
    const jsonData = JSON.stringify(output, null, 2);

    logger.debug(`Writing enhanced resume JSON to: ${absolutePath}`);
    await fs.writeFile(absolutePath, jsonData, 'utf8');

  } catch (error) {
    if (error instanceof OutputDirectoryError) {
      throw error;
    }

    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    throw new JsonWriteError(
      `Failed to write enhanced resume JSON: ${errorMessage}`,
      filePath
    );
  }
}

export async function generateAndWriteEnhancedResume(
  result: EnhancementResult,
  options: EnhancedResumeGeneratorOptions = {}
): Promise<string> {
  const opts = { ...DEFAULT_OPTIONS, ...options };
  const outputDir = path.resolve(opts.outputDir);
  
  const output = generateEnhancedResumeOutput(result, options);
  
  const jsonPath = path.join(outputDir, `${opts.baseName}.json`);
  
  await writeEnhancedResumeJson(output, jsonPath);
  
  return jsonPath;
}
