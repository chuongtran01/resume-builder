/**
 * ATS-compliant resume template
 * Single-column layout with clean, professional styling
 * Uses Times New Roman font for traditional appearance
 */

import type { ResumeTemplate, TemplateOptions } from '@resume-types/template.types';
import type { Resume } from '@resume-types/resume.types';
import { baseTemplateValidation, escapeHtml } from '../templateHelpers';
import { getCss } from './styles';
import {
  renderHeader,
  renderSummary,
  renderExperience,
  renderEducation,
  renderSkills,
  renderCertifications,
  renderProjects,
  renderLanguages,
  renderAwards,
  renderCourses,
} from './sections';

/**
 * ATS template implementation
 */
export const atsTemplate: ResumeTemplate = {
  name: 'ats',
  description: 'ATS-safe single-column template with clean styling and Times New Roman font',

  render(resume: Resume, options?: TemplateOptions): string {
    // Always start with multiplier 1.0 (11pt base)
    // Autofit will reduce if needed
    const multiplier = options?.multiplier ?? 1.0;
    const css = getCss(multiplier);
    const html = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(resume.personalInfo.name)} - Resume</title>
  <style>
    ${css}
  </style>
</head>
<body>
  <div class="resume">
    ${renderHeader(resume)}
    ${resume.summary ? renderSummary(resume.summary) : ''}
    ${renderExperience(resume.experience)}
    ${resume.skills ? renderSkills(resume.skills) : ''}
    ${resume.certifications ? renderCertifications(resume.certifications) : ''}
    ${resume.projects ? renderProjects(resume.projects) : ''}
    ${resume.languages ? renderLanguages(resume.languages) : ''}
    ${resume.awards ? renderAwards(resume.awards) : ''}
    ${resume.courses ? renderCourses(resume.courses) : ''}
    ${resume.education ? renderEducation(resume.education) : ''}
  </div>
</body>
</html>`;

    return html.trim();
  },

  validate(resume: Resume) {
    return baseTemplateValidation(resume);
  },
};
