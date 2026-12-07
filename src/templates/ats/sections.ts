/**
 * HTML renderers for each section of the ATS template
 */

import type { Resume } from '@resume-types/resume.types';
import { escapeHtml, formatEducationDateRange, formatDate } from '../templateHelpers';

/**
 * Render header with personal information
 */
export function renderHeader(resume: Resume): string {
  const { personalInfo } = resume;
  const contactParts: string[] = [];

  contactParts.push(escapeHtml(personalInfo.email));
  contactParts.push(escapeHtml(personalInfo.phone));
  contactParts.push(escapeHtml(personalInfo.location));

  if (personalInfo.linkedin) {
    contactParts.push(escapeHtml(personalInfo.linkedin));
  }
  if (personalInfo.github) {
    contactParts.push(escapeHtml(personalInfo.github));
  }
  if (personalInfo.website) {
    contactParts.push(escapeHtml(personalInfo.website));
  }

  return `
    <div class="header">
      <h1>${escapeHtml(personalInfo.name)}</h1>
      <div class="contact-info">
        ${contactParts.map((part) => `<span>${part}</span>`).join(' <span class="separator">|</span> ')}
      </div>
    </div>
  `;
}

/**
 * Render summary section
 */
export function renderSummary(summary: string): string {
  return `
    <div class="section">
      <div class="summary">${escapeHtml(summary)}</div>
    </div>
  `;
}

/**
 * Render experience section
 */
export function renderExperience(experience: Resume['experience']): string {
  if (!experience || experience.length === 0) {
    return '';
  }

  const items = experience
    .filter((exp) => !exp.disabled)
    .map((exp) => {
      const bulletPoints = exp.bulletPoints
        .map((bullet) => `<li>${escapeHtml(bullet)}</li>`)
        .join('');

      return `
        <div class="experience-item">
          <div class="experience-header">
            <div class="experience-company">${escapeHtml(exp.company)}</div>
            <div class="experience-dates">${formatDate(exp.startDate)} - ${formatDate(exp.endDate)}</div>
          </div>
          <div class="experience-company-location">
            <span class="experience-title">${escapeHtml(exp.role)}</span>
            <span class="experience-location">${escapeHtml(exp.location)}</span>
          </div>
          <ul class="bullet-points">
            ${bulletPoints}
          </ul>
        </div>
      `;
    })
    .join('');

  return `
    <div class="section">
      <h2 class="section-title">Experience</h2>
      ${items}
    </div>
  `;
}

/**
 * Render education section
 */
export function renderEducation(education: Resume['education']): string {
  if (!education) {
    return '';
  }

  const educationItems = education
    .filter((edu) => !edu.disabled)
    .map((edu) => renderEducationItem(edu));

  if (educationItems.length === 0) {
    return '';
  }

  return `
    <div class="section">
      <h2 class="section-title">Education</h2>
      ${educationItems.join('')}
    </div>
  `;
}

/**
 * Render a single education item
 */
function renderEducationItem(edu: {
  institution: string;
  degree: string;
  field: string;
  minor?: string;
  startDate?: string;
  endDate?: string;
  gpa?: string;
  honors?: string[];
}): string {
  const parts: string[] = [];
  parts.push(escapeHtml(edu.degree));
  if (edu.field) {
    parts.push(escapeHtml(edu.field));
  }
  let degreeLine = parts.join(' in ');
  if (edu.minor) {
    degreeLine += `${degreeLine ? ', ' : ''}Minor in ${escapeHtml(edu.minor)}`;
  }
  const dateLine = formatEducationDateRange(edu.startDate, edu.endDate);

  return `
    <div class="education-item">
      <div class="education-header">
        <div class="education-institution">${escapeHtml(edu.institution)}</div>
        <div class="education-dates">${escapeHtml(dateLine)}</div>
      </div>
      <div class="education-institution-gpa">
        <span class="education-title">${degreeLine}</span>
        ${edu.gpa ? `<span class="education-gpa">GPA: ${escapeHtml(edu.gpa)}</span>` : ''}
      </div>
      ${edu.honors && edu.honors.length > 0 ? `<div>Honors: ${edu.honors.map((h) => escapeHtml(h)).join(', ')}</div>` : ''}
    </div>
  `;
}

/**
 * Render skills section
 */
export function renderSkills(skills: Resume['skills']): string {
  if (!skills || typeof skills !== 'object' || !skills.categories) {
    return '';
  }

  const categories = skills.categories
    .filter((category) => !category.disabled)
    .map((category) => {
      const items = category.items.map((item) => escapeHtml(item)).join(', ');
      return `
        <div class="skill-category">
          <span class="skill-category-name">${escapeHtml(category.name)}: </span>
          <span class="skill-items">${items}</span>
        </div>
      `;
    })
    .join('');

  return `
    <div class="section">
      <h2 class="section-title">Skills</h2>
      <div class="skills-categories">
        ${categories}
      </div>
    </div>
  `;
}

/**
 * Render certifications section
 */
export function renderCertifications(certifications: Resume['certifications']): string {
  if (!certifications || !Array.isArray(certifications)) {
    return '';
  }

  const items = certifications
    .filter((cert) => !cert.disabled)
    .map((cert) => {
      const dateInfo = cert.expirationDate
        ? `${formatDate(cert.date)} - ${formatDate(cert.expirationDate)}`
        : formatDate(cert.date);

      return `
        <div class="certification-item">
          <div class="certification-name">${escapeHtml(cert.name)}</div>
          <div class="certification-issuer">
            ${escapeHtml(cert.issuer)} | ${dateInfo}
            ${cert.credentialId ? ` | Credential ID: ${escapeHtml(cert.credentialId)}` : ''}
          </div>
        </div>
      `;
    })
    .join('');

  return `
    <div class="section">
      <h2 class="section-title">Certifications</h2>
      ${items}
    </div>
  `;
}

/**
 * Render projects section
 */
export function renderProjects(projects: Resume['projects']): string {
  if (!projects || !Array.isArray(projects)) {
    return '';
  }

  const items = projects
    .filter((project) => !project.disabled)
    .map((project) => {
      const links: string[] = [];
      if (project.url) {
        links.push(`<a href="${escapeHtml(project.url)}">Website</a>`);
      }
      if (project.github) {
        links.push(`<a href="${escapeHtml(project.github)}">GitHub</a>`);
      }
      const linksHtml = links.length > 0 ? ` | ${links.join(' | ')}` : '';

      const bulletPointsHtml = project.bulletPoints
        .map((bullet) => `<li>${escapeHtml(bullet)}</li>`)
        .join('');

      const technologiesBullet =
        project.technologies && project.technologies.length > 0
          ? `<li>Technologies: ${project.technologies.map((t) => escapeHtml(t)).join(', ')}</li>`
          : '';

      return `
        <div class="project-item">
          <div class="project-name">${escapeHtml(project.name)}${linksHtml}</div>
          <ul class="bullet-points">
            ${bulletPointsHtml}
            ${technologiesBullet}
          </ul>
        </div>
      `;
    })
    .join('');

  return `
    <div class="section">
      <h2 class="section-title">Projects</h2>
      ${items}
    </div>
  `;
}

/**
 * Render languages section
 */
export function renderLanguages(languages: Resume['languages']): string {
  if (!languages || !Array.isArray(languages)) {
    return '';
  }

  const enabledLanguages = languages.filter((lang) => !lang.disabled);
  
  if (enabledLanguages.length === 0) {
    return '';
  }

  const languagesText = enabledLanguages
    .map((lang) => {
      if (lang.proficiency) {
        return `${escapeHtml(lang.name)} (${escapeHtml(lang.proficiency)})`;
      }
      return escapeHtml(lang.name);
    })
    .join(', ');

  return `
    <div class="section">
      <h2 class="section-title">Languages</h2>
      <div class="language-item">${languagesText}</div>
    </div>
  `;
}

/**
 * Render awards section
 */
export function renderAwards(awards: Resume['awards']): string {
  if (!awards || !Array.isArray(awards)) {
    return '';
  }

  const items = awards
    .filter((award) => !award.disabled)
    .map((award) => {
      return `
        <div class="award-item">
          <div class="award-name">${escapeHtml(award.name)}</div>
          <div class="award-issuer">
            ${escapeHtml(award.issuer)} | ${formatDate(award.date)}
            ${award.description ? ` | ${escapeHtml(award.description)}` : ''}
          </div>
        </div>
      `;
    })
    .join('');

  return `
    <div class="section">
      <h2 class="section-title">Awards</h2>
      ${items}
    </div>
  `;
}

/**
 * Render courses section
 */
export function renderCourses(courses: Resume['courses']): string {
  if (!courses || !Array.isArray(courses)) {
    return '';
  }

  const items = courses
    .filter((course) => !course.disabled)
    .map((course) => {
      const courseName = `${escapeHtml(course.courseNumber)} - ${escapeHtml(course.title)}`;
      const parts: string[] = [];
      
      if (course.semester) {
        parts.push(`Semester: ${escapeHtml(course.semester)}`);
      }
      
      if (course.grade) {
        parts.push(`Grade Achieved: ${escapeHtml(course.grade)}`);
      }
      
      const fullLine = parts.length > 0
        ? `${courseName} | ${parts.join(' | ')}`
        : courseName;

      return `<li>${fullLine}</li>`;
    })
    .join('');

  return `
    <div class="section">
      <h2 class="section-title">Relevant Coursework</h2>
      <ul class="bullet-points">
        ${items}
      </ul>
    </div>
  `;
}
