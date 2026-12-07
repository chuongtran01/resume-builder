/**
 * Type definitions for the Resume JSON schema
 */

/**
 * Personal information section
 */
export interface PersonalInfo {
  /** Full name */
  name: string;
  /** Email address */
  email: string;
  /** Phone number */
  phone: string;
  /** Location (city, state, country) */
  location: string;
  /** LinkedIn profile URL (optional) */
  linkedin?: string;
  /** GitHub profile URL (optional) */
  github?: string;
  /** Personal website URL (optional) */
  website?: string;
}

/**
 * Work experience entry
 */
export interface Experience {
  /** Company name */
  company: string;
  /** Job title/role */
  role: string;
  /** Start date in YYYY-MM format */
  startDate: string;
  /** End date in YYYY-MM format or "Present" */
  endDate: string;
  /** Job location */
  location: string;
  /** List of achievement/description bullet points */
  bulletPoints: string[];
  /** Whether this experience entry is disabled (optional) */
  disabled?: boolean;
}

/**
 * Education entry
 */
export interface Education {
  /** Institution name */
  institution: string;
  /** Degree type (e.g., "Bachelor of Science") */
  degree: string;
  /** Field of study */
  field: string;
  /** Minor field of study (optional) */
  minor?: string;
  /** Start date in YYYY or YYYY-MM format (optional) */
  startDate?: string;
  /** End date in YYYY or YYYY-MM format, or "Present" (optional) */
  endDate?: string;
  /** GPA (optional) */
  gpa?: string;
  /** Honors or distinctions (optional) */
  honors?: string[];
  /** Whether this education entry is disabled (optional) */
  disabled?: boolean;
}

/**
 * Skill category with items
 */
export interface SkillCategory {
  /** Category name (e.g., "Programming Languages") */
  name: string;
  /** List of skills in this category */
  items: string[];
  /** Whether this skill category is disabled (optional) */
  disabled?: boolean;
}

/**
 * Skills section with categorized skills
 */
export interface Skills {
  /** Array of skill categories */
  categories: SkillCategory[];
}

/**
 * Certification entry
 */
export interface Certification {
  /** Certification name */
  name: string;
  /** Issuing organization */
  issuer: string;
  /** Date obtained in YYYY-MM format */
  date: string;
  /** Expiration date in YYYY-MM format (optional) */
  expirationDate?: string;
  /** Credential ID or certificate number (optional) */
  credentialId?: string;
  /** Whether this certification is disabled (optional) */
  disabled?: boolean;
}

/**
 * Project entry
 */
export interface Project {
  /** Project name */
  name: string;
  /** Bullet points describing the project (like experience) */
  bulletPoints: string[];
  /** Technologies used */
  technologies?: string[];
  /** Project URL (optional) */
  url?: string;
  /** GitHub repository URL (optional) */
  github?: string;
  /** Date completed in YYYY-MM format (optional) */
  date?: string;
  /** Whether this project is disabled (optional) */
  disabled?: boolean;
}

/**
 * Language proficiency entry
 */
export interface Language {
  /** Language name */
  name: string;
  /** Proficiency level (optional, e.g., "Native", "Fluent", "Conversational") */
  proficiency?: string;
  /** Whether this language entry is disabled (optional) */
  disabled?: boolean;
}

/**
 * Award or recognition entry
 */
export interface Award {
  /** Award name */
  name: string;
  /** Issuing organization */
  issuer: string;
  /** Date received in YYYY-MM format */
  date: string;
  /** Description (optional) */
  description?: string;
  /** Whether this award is disabled (optional) */
  disabled?: boolean;
}

/**
 * Course entry
 */
export interface Course {
  /** Course number (e.g., "CS 101") */
  courseNumber: string;
  /** Course title (e.g., "Introduction to Computer Science") */
  title: string;
  /** Semester taken (optional, e.g., "Fall 2023", "Spring 2024") */
  semester?: string;
  /** Grade received (optional, e.g., "A", "A-", "B+") */
  grade?: string;
  /** Whether this course is disabled (optional) */
  disabled?: boolean;
}

/**
 * Main Resume interface
 * All sections except personalInfo and experience are optional
 */
export interface Resume {
  /** Personal information (required) */
  personalInfo: PersonalInfo;
  /** Professional summary (optional) */
  summary?: string;
  /** Work experience (required) */
  experience: Experience[];
  /** Education (optional) */
  education?: Education[];
  /** Skills (optional) */
  skills?: Skills;
  /** Certifications (optional) */
  certifications?: Certification[];
  /** Projects (optional) */
  projects?: Project[];
  /** Languages (optional) */
  languages?: Language[];
  /** Awards (optional) */
  awards?: Award[];
  /** Courses (optional) */
  courses?: Course[];
}
