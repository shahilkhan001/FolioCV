export type TemplateId =
  | 'classic-ats'
  | 'modern-tech'
  | 'executive'
  | 'academic'
  | 'compact'
  | 'gov-psu-photo'
  | 'latex-swe'
  | 'fresher-edu'
  | 'two-column'
  | 'europass'
  | 'finance-tabular';

export type PageSize = 'a4' | 'letter';
export type DensityLevel = 'cozy' | 'balanced' | 'dense';

export type SectionKey =
  | 'summary'
  | 'skills'
  | 'experience'
  | 'projects'
  | 'education'
  | 'certificates'
  | 'achievements'
  | 'personal'
  | 'declaration'
  | 'custom';

export interface ProfileLink {
  id: string;
  label: string;
  url: string;
  type: 'linkedin' | 'github' | 'portfolio' | 'leetcode' | 'other';
}

export interface PersonalDetails {
  dateOfBirth: string;
  fatherName: string;
  nationality: string;
  languagesKnown: string;
  permanentAddress: string;
  category: string;
}

export interface ResumeBasics {
  fullName: string;
  headline: string;
  email: string;
  phone: string;
  location: string;
  links: ProfileLink[];
  photoUrl: string;
  showPhoto: boolean;
  personalDetails: PersonalDetails;
}

export interface SkillGroup {
  id: string;
  category: string;
  items: string[];
  visible: boolean;
}

export interface ExperienceItem {
  id: string;
  company: string;
  role: string;
  location: string;
  startDate: string;
  endDate: string;
  bullets: string[];
  visible: boolean;
}

export interface ProjectItem {
  id: string;
  title: string;
  techStack: string;
  dateRange: string;
  linkLabel: string;
  linkUrl: string;
  bullets: string[];
  visible: boolean;
}

export interface CertificateItem {
  id: string;
  title: string;
  issuer: string;
  date: string;
  credentialUrl: string;
  visible: boolean;
}

export interface AchievementItem {
  id: string;
  text: string;
  visible: boolean;
}

export interface EducationItem {
  id: string;
  institution: string;
  degree: string;
  location: string;
  dateRange: string;
  score: string;
  details: string;
  visible: boolean;
}

export interface CustomSectionItem {
  id: string;
  title: string;
  subtitle: string;
  date: string;
  details: string;
}

export interface CustomSection {
  id: string;
  title: string;
  items: CustomSectionItem[];
  visible: boolean;
}

export interface DeclarationBlock {
  text: string;
  place: string;
  date: string;
}

export interface ResumeContent {
  basics: ResumeBasics;
  summary: string;
  skillGroups: SkillGroup[];
  experience: ExperienceItem[];
  projects: ProjectItem[];
  education: EducationItem[];
  certificates: CertificateItem[];
  achievements: AchievementItem[];
  customSections: CustomSection[];
  declaration: DeclarationBlock;
}

export interface ResumeSettings {
  templateId: TemplateId;
  pageSize: PageSize;
  density: DensityLevel;
  accentColor: string;
  sectionOrder: SectionKey[];
  hiddenSections: SectionKey[];
}

export interface ResumeProfile {
  id: string;
  name: string;
  targetRole: string;
  isMaster: boolean;
  isImported?: boolean;
  parentId: string | null;
  updatedAt: string;
  lastJobDescription?: string;
  settings: ResumeSettings;
  content: ResumeContent;
}

export interface BulletSuggestion {
  section: 'experience' | 'projects';
  itemId: string;
  itemTitle: string;
  bulletIndex: number;
  original: string;
  suggested: string;
  reason: string;
}

export interface TailorAnalysis {
  matchScore: number;
  matchedKeywords: string[];
  missingKeywords: string[];
  recommendedHeadline: string;
  recommendedSummary: string;
  bulletSuggestions: BulletSuggestion[];
}

export interface PolishOption {
  style: string;
  text: string;
  rationale: string;
}

export interface AtsIssue {
  id: string;
  severity: 'critical' | 'warning' | 'pass';
  section: SectionKey | 'basics';
  title: string;
  detail: string;
}

export interface AtsReport {
  score: number;
  wordCount: number;
  bulletCount: number;
  quantifiedBulletCount: number;
  issues: AtsIssue[];
}

export interface TemplateMeta {
  id: TemplateId;
  name: string;
  group: 'core' | 'extended';
  audience: string;
  description: string;
  supportsPhotoDefault: boolean;
  recommendedFor: string;
  defaultAccent: string;
  defaultSectionOrder: SectionKey[];
}

export type ApplicationStatus =
  | 'saved'
  | 'applied'
  | 'interviewing'
  | 'offer'
  | 'rejected';

export interface JobApplication {
  id: string;
  company: string;
  role: string;
  location: string;
  status: ApplicationStatus;
  appliedDate: string;
  jobUrl: string;
  salary: string;
  notes: string;
  linkedResumeId: string;
  updatedAt: string;
}

export type CoverLetterTone = 'professional' | 'confident' | 'fresher';

export interface CoverLetterDraft {
  resumeId: string;
  company: string;
  role: string;
  recipient: string;
  tone: CoverLetterTone;
  jobDescription: string;
  subject: string;
  greeting: string;
  bodyParagraphs: string[];
  signOff: string;
}
