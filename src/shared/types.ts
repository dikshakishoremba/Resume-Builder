import { z } from 'zod';

export const OwnershipVerbSchema = z.enum(['led', 'owned', 'contributed', 'supported']);
export type OwnershipVerb = z.infer<typeof OwnershipVerbSchema>;

export const SkillEvidenceSchema = z.object({
  skillId: z.string().min(1).max(80),
  weight: z.union([z.literal(1), z.literal(2)]),
  reason: z.string().max(300),
});
export type SkillEvidence = z.infer<typeof SkillEvidenceSchema>;

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  headline: string;
  location: string;
  summaryBio: string;
}

export interface CareerRole {
  id: string;
  userId: string;
  title: string;
  organization: string;
  clientOrganization: string;
  domain: string;
  start: string;
  end: string;
  summary: string;
}

export interface Accomplishment {
  id: string;
  userId: string;
  roleId: string;
  what: string;
  how: string;
  outcome: string;
  ownershipVerb: OwnershipVerb;
  skills: SkillEvidence[];
  tools: string[];
  missingMetrics: string[];
  notes: string[];
  rawText: string;
}

export interface Education {
  id: string;
  userId: string;
  institution: string;
  degree: string;
  field: string;
  start: string;
  end: string;
}

export interface CareerGraph {
  profile: UserProfile;
  roles: CareerRole[];
  accomplishments: Accomplishment[];
  education: Education[];
}

export interface JobRequirement {
  skillId: string;
  priority: 'required' | 'preferred';
  jobPhrase: string;
}

export interface JobGraph {
  id: string;
  userId: string;
  title: string;
  organization: string;
  organizationMission: string;
  organizationIndustry: string;
  organizationValues: string[];
  rawDescription: string;
  requirements: JobRequirement[];
}

export interface ResumeBullet {
  text: string;
  sourceAccomplishmentId: string;
  matchedSkillIds: string[];
}

export interface ResumeRoleBlock {
  roleId: string;
  title: string;
  organization: string;
  timeframe: string;
  arcContribution: string;
  bullets: ResumeBullet[];
}

export interface ResumeSkillGroup {
  label: string;
  items: string[];
}

export interface AcceptanceChecks {
  parsesCleanly: boolean;
  coversProvable: boolean;
  traceable: boolean;
  oneArc: boolean;
  onePage: boolean;
  details: {
    plainTextLineCount: number;
    estimatedWordCount: number;
    provableRequiredCovered: number;
    provableRequiredTotal: number;
    uncoveredProvableSkills: string[];
    untraceableBullets: string[];
    inventedNumbers: string[];
  };
}

export interface TailoredResume {
  id: string;
  userId: string;
  jobId: string;
  jobTitle: string;
  organization: string;
  narrativeArc: string;
  arcRationale: string;
  summary: string;
  experience: ResumeRoleBlock[];
  skillsGroups: ResumeSkillGroup[];
  educationLines: string[];
  acceptanceChecks: AcceptanceChecks;
  coverLetter: string;
}

export interface AccomplishmentMatch {
  accomplishment: Accomplishment;
  role: CareerRole;
  score: number;
  matchedRequirements: {
    skillId: string;
    priority: 'required' | 'preferred';
    jobPhrase: string;
    weight: 1 | 2;
    reason: string;
  }[];
}

export interface SkillCoverageItem {
  requirement: JobRequirement;
  skillName: string;
  covered: boolean;
  directProofCount: number;
  supportingProofCount: number;
  matchingAccomplishments: AccomplishmentMatch[];
}

export interface StoryThread {
  skillId: string;
  skillName: string;
  roleIds: string[];
  roleLabels: string[];
  accomplishmentIds: string[];
  totalWeight: number;
}

export interface GraphMatchResult {
  jobId: string;
  rankedAccomplishments: AccomplishmentMatch[];
  coverageByRequirement: SkillCoverageItem[];
  gaps: SkillCoverageItem[];
  requiredTotal: number;
  requiredCovered: number;
  preferredTotal: number;
  preferredCovered: number;
  storyThreads: StoryThread[];
}

// Extraction Zod schemas for API validation
export const ExtractedCareerSchema = z.object({
  profile: z.object({
    displayName: z.string().optional().default(''),
    headline: z.string().optional().default(''),
    location: z.string().optional().default(''),
    summaryBio: z.string().optional().default(''),
  }),
  roles: z.array(
    z.object({
      tempId: z.string(),
      title: z.string(),
      organization: z.string(),
      clientOrganization: z.string().optional().default(''),
      domain: z.string().optional().default(''),
      start: z.string().optional().default(''),
      end: z.string().optional().default(''),
      summary: z.string().optional().default(''),
    })
  ),
  accomplishments: z.array(
    z.object({
      roleTempId: z.string(),
      what: z.string(),
      how: z.string().optional().default(''),
      outcome: z.string().optional().default(''),
      ownershipVerb: OwnershipVerbSchema,
      skills: z.array(SkillEvidenceSchema),
      tools: z.array(z.string()).optional().default([]),
      missingMetrics: z.array(z.string()).optional().default([]),
      notes: z.array(z.string()).optional().default([]),
      rawText: z.string().optional().default(''),
    })
  ),
  education: z.array(
    z.object({
      institution: z.string(),
      degree: z.string().optional().default(''),
      field: z.string().optional().default(''),
      start: z.string().optional().default(''),
      end: z.string().optional().default(''),
    })
  ).optional().default([]),
});

export type ExtractedCareerPayload = z.infer<typeof ExtractedCareerSchema>;

export interface QuickWinResult {
  accomplishments: {
    targetRoleId: string | 'new';
    newRole?: {
      title: string;
      organization: string;
      domain: string;
      start: string;
      end: string;
    };
    what: string;
    how: string;
    outcome: string;
    ownershipVerb: OwnershipVerb;
    skills: SkillEvidence[];
    tools: string[];
    missingMetrics: string[];
    notes: string[];
  }[];
  followUpQuestion: string | null;
  insights: {
    strengthenedSkills: string[];
    supportedThreads: string[];
    summary: string;
  };
}
