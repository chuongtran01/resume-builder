/**
 * Starter resume used by the `init` command.
 *
 * Typed as `Resume`, so the compiler keeps it in sync with the schema.
 * Sections that most resumes don't need start with `disabled: true`;
 * flip an entry to `false` to show it.
 */

import type { Resume } from '@resume-types/resume.types';

export function createResumeSkeleton(): Resume {
  return {
    personalInfo: {
      name: 'Your Name',
      email: 'you@example.com',
      phone: '+1 555-555-5555',
      location: 'City, ST',
      linkedin: 'https://linkedin.com/in/your-handle',
      github: 'https://github.com/your-handle',
      website: 'https://example.com',
    },
    summary: 'One or two sentences about your background and what you are looking for.',
    experience: [
      {
        company: 'Company Name',
        role: 'Job Title',
        startDate: '2022-01',
        endDate: 'Present',
        location: 'City, ST',
        bulletPoints: [
          'Started, led, or improved something, with a measurable result.',
          'Another accomplishment using a strong action verb.',
        ],
        disabled: false,
      },
    ],
    education: [
      {
        institution: 'University Name',
        degree: 'Bachelor of Science',
        field: 'Computer Science',
        minor: 'Mathematics',
        startDate: '2018',
        endDate: '2022-05',
        gpa: '3.8',
        honors: ['Dean’s List'],
        disabled: false,
      },
    ],
    skills: {
      categories: [
        {
          name: 'Languages',
          items: ['TypeScript', 'Python'],
          disabled: false,
        },
        {
          name: 'Tools',
          items: ['Git', 'Docker'],
          disabled: false,
        },
      ],
    },
    projects: [
      {
        name: 'Project Name',
        bulletPoints: ['What it does and the impact it had.'],
        technologies: ['TypeScript'],
        url: 'https://example.com',
        github: 'https://github.com/your-handle/project',
        date: '2023',
        disabled: false,
      },
    ],
    certifications: [
      {
        name: 'Certification Name',
        issuer: 'Issuing Organization',
        date: '2023-06',
        expirationDate: '2026-06',
        credentialId: 'ABC-123',
        disabled: true,
      },
    ],
    languages: [
      { name: 'English', proficiency: 'Native', disabled: true },
      { name: 'Spanish', proficiency: 'Conversational', disabled: true },
    ],
    awards: [
      {
        name: 'Award Name',
        issuer: 'Issuing Organization',
        date: '2023',
        description: 'Why you received it.',
        disabled: true,
      },
    ],
    courses: [
      {
        courseNumber: 'CS 101',
        title: 'Introduction to Computer Science',
        semester: 'Fall 2023',
        grade: 'A',
        disabled: true,
      },
    ],
  };
}
