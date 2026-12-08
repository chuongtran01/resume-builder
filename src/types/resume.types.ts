/** Resume JSON schema. A section's `disabled: true` hides it from the rendered resume. */

export interface PersonalInfo {
  name: string;
  email: string;
  phone: string;
  location: string;
  linkedin?: string;
  github?: string;
  website?: string;
}

export interface Experience {
  company: string;
  role: string;
  /** Start date in YYYY-MM format */
  startDate: string;
  /** End date in YYYY-MM format or "Present" */
  endDate: string;
  location: string;
  bulletPoints: string[];
  /** Hidden from the rendered resume */
  disabled?: boolean;
}

export interface Education {
  institution: string;
  /** Degree type (e.g., "Bachelor of Science") */
  degree: string;
  field: string;
  minor?: string;
  /** Start date in YYYY or YYYY-MM format */
  startDate?: string;
  /** End date in YYYY or YYYY-MM format, or "Present" */
  endDate?: string;
  gpa?: string;
  honors?: string[];
  /** Hidden from the rendered resume */
  disabled?: boolean;
}

export interface SkillCategory {
  /** Category name (e.g., "Programming Languages") */
  name: string;
  items: string[];
  /** Hidden from the rendered resume */
  disabled?: boolean;
}

export interface Skills {
  categories: SkillCategory[];
}

export interface Certification {
  name: string;
  issuer: string;
  /** Date obtained in YYYY-MM format */
  date: string;
  /** Expiration date in YYYY-MM format */
  expirationDate?: string;
  credentialId?: string;
  /** Hidden from the rendered resume */
  disabled?: boolean;
}

export interface Project {
  name: string;
  bulletPoints: string[];
  technologies?: string[];
  url?: string;
  github?: string;
  /** Date completed in YYYY-MM format */
  date?: string;
  /** Hidden from the rendered resume */
  disabled?: boolean;
}

export interface Language {
  name: string;
  /** Proficiency level (optional, e.g., "Native", "Fluent", "Conversational") */
  proficiency?: string;
  /** Hidden from the rendered resume */
  disabled?: boolean;
}

export interface Award {
  name: string;
  issuer: string;
  /** Date received in YYYY-MM format */
  date: string;
  description?: string;
  /** Hidden from the rendered resume */
  disabled?: boolean;
}

export interface Course {
  /** e.g., "CS 101" */
  courseNumber: string;
  /** Course title (e.g., "Introduction to Computer Science") */
  title: string;
  /** Semester taken (optional, e.g., "Fall 2023", "Spring 2024") */
  semester?: string;
  /** Grade received (optional, e.g., "A", "A-", "B+") */
  grade?: string;
  /** Hidden from the rendered resume */
  disabled?: boolean;
}

/** Only personalInfo and experience are required */
export interface Resume {
  personalInfo: PersonalInfo;
  summary?: string;
  experience: Experience[];
  education?: Education[];
  skills?: Skills;
  certifications?: Certification[];
  projects?: Project[];
  languages?: Language[];
  awards?: Award[];
  courses?: Course[];
}
