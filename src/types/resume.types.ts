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
  /** YYYY-MM */
  startDate: string;
  /** YYYY-MM or "Present" */
  endDate: string;
  location: string;
  bulletPoints: string[];
  disabled?: boolean;
}

export interface Education {
  institution: string;
  /** e.g., "Bachelor of Science" */
  degree: string;
  field: string;
  minor?: string;
  /** YYYY or YYYY-MM */
  startDate?: string;
  /** YYYY or YYYY-MM, or "Present" */
  endDate?: string;
  gpa?: string;
  honors?: string[];
  disabled?: boolean;
}

export interface SkillCategory {
  /** e.g., "Programming Languages" */
  name: string;
  items: string[];
  disabled?: boolean;
}

export interface Skills {
  categories: SkillCategory[];
}

export interface Certification {
  name: string;
  issuer: string;
  /** YYYY-MM */
  date: string;
  /** YYYY-MM */
  expirationDate?: string;
  credentialId?: string;
  disabled?: boolean;
}

export interface Project {
  name: string;
  bulletPoints: string[];
  technologies?: string[];
  url?: string;
  github?: string;
  /** YYYY-MM */
  date?: string;
  disabled?: boolean;
}

export interface Language {
  name: string;
  /** e.g., "Native", "Fluent", "Conversational" */
  proficiency?: string;
  disabled?: boolean;
}

export interface Award {
  name: string;
  issuer: string;
  /** YYYY-MM */
  date: string;
  description?: string;
  disabled?: boolean;
}

export interface Course {
  /** e.g., "CS 101" */
  courseNumber: string;
  /** e.g., "Introduction to Computer Science" */
  title: string;
  /** e.g., "Fall 2023" */
  semester?: string;
  /** e.g., "A-", "B+" */
  grade?: string;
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
