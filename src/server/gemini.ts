import { GoogleGenAI, Type } from '@google/genai';
import { CANONICAL_SKILLS, VALID_SKILL_IDS } from '../shared/skills.ts';
import { matchJobToCareerGraph, runAcceptanceChecks } from '../shared/graphEngine.ts';
import type {
  CareerGraph,
  ExtractedCareerPayload,
  JobGraph,
  QuickWinResult,
  TailoredResume,
} from '../shared/types.ts';

const PRIMARY_MODEL = 'gemini-4-hydrogen';
const FALLBACK_MODEL = 'gemini-3.5-flash-lite';

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is not configured. Please add your API key in Settings > Secrets.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function isTransientUnavailableError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return (
    msg.includes('503') ||
    msg.includes('UNAVAILABLE') ||
    msg.includes('high demand') ||
    msg.includes('429') ||
    msg.includes('RESOURCE_EXHAUSTED')
  );
}

async function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function generateWithRetry(
  params: Omit<Parameters<GoogleGenAI['models']['generateContent']>[0], 'model'>
) {
  const ai = getAiClient();
  const attempts: { model: string; delayMs: number }[] = [
    { model: PRIMARY_MODEL, delayMs: 700 },
    { model: PRIMARY_MODEL, delayMs: 1400 },
    { model: FALLBACK_MODEL, delayMs: 1000 },
  ];

  let lastError: unknown;
  for (let i = 0; i < attempts.length; i++) {
    const { model, delayMs } = attempts[i];
    try {
      return await ai.models.generateContent({
        ...params,
        model,
      });
    } catch (err) {
      lastError = err;
      if (!isTransientUnavailableError(err) || i === attempts.length - 1) {
        throw err;
      }
      await sleep(delayMs);
    }
  }
  throw lastError;
}

function parseJsonSafe<T>(rawText: string | undefined, fallback: string): T {
  let cleaned = (rawText ?? fallback).trim();
  if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
  }
  return JSON.parse(cleaned) as T;
}

function skillsReferencePrompt(): string {
  return CANONICAL_SKILLS.map(
    (s) => `- ${s.id}: ${s.name} (${s.category}) — ${s.description}`
  ).join('\n');
}

function filterValidSkills<T extends { skillId: string }>(items: T[]): T[] {
  return items.filter((item) => VALID_SKILL_IDS.has(item.skillId));
}

export async function extractCareerFromText(rawText: string): Promise<ExtractedCareerPayload> {
  const systemInstruction = `You are a precision career-graph extraction engine.
Your job is to read a person's plain-language career story or pasted resume and extract it into structured Roles, XYZ Accomplishments, and Education.

CANONICAL SKILL TAXONOMY (you MUST ONLY use skillId values from this exact list):
${skillsReferencePrompt()}

HONESTY & XYZ RULES:
1. Never invent numbers, metrics, percentages, team sizes, or outcomes that the user did not state.
2. Keep ownership honest from the person's own verbs: use "led", "owned", "contributed", or "supported".
3. Break each accomplishment into XYZ form:
   - what: the task, initiative, or responsibility
   - how: the method, tools, architecture, or collaborators involved
   - outcome: the measurable or concrete result (leave empty string "" if none was stated!)
4. If an accomplishment has no stated outcome or metric, record a short prompt in missingMetrics (e.g. "Missing measurable result or latency/time saved"). Do NOT guess a number.
5. Flag any timeline gaps or contradictions honestly in notes.
6. Each skill link has weight 2 (direct, primary proof) or 1 (supporting context) and a short 1-sentence reason explaining the evidence.
7. Map roleTempId on every accomplishment to the tempId of its parent role.`;

  const response = await generateWithRetry({
    contents: `Extract the complete career graph from this text:\n\n${rawText}`,
    config: {
      systemInstruction,
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          profile: {
            type: Type.OBJECT,
            properties: {
              displayName: { type: Type.STRING },
              headline: { type: Type.STRING },
              location: { type: Type.STRING },
              summaryBio: { type: Type.STRING },
            },
            required: ['displayName', 'headline', 'location', 'summaryBio'],
          },
          roles: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                tempId: { type: Type.STRING },
                title: { type: Type.STRING },
                organization: { type: Type.STRING },
                clientOrganization: { type: Type.STRING },
                domain: { type: Type.STRING },
                start: { type: Type.STRING },
                end: { type: Type.STRING },
                summary: { type: Type.STRING },
              },
              required: ['tempId', 'title', 'organization', 'clientOrganization', 'domain', 'start', 'end', 'summary'],
            },
          },
          accomplishments: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                roleTempId: { type: Type.STRING },
                what: { type: Type.STRING },
                how: { type: Type.STRING },
                outcome: { type: Type.STRING },
                ownershipVerb: { type: Type.STRING, enum: ['led', 'owned', 'contributed', 'supported'] },
                skills: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      skillId: { type: Type.STRING },
                      weight: { type: Type.INTEGER },
                      reason: { type: Type.STRING },
                    },
                    required: ['skillId', 'weight', 'reason'],
                  },
                },
                tools: { type: Type.ARRAY, items: { type: Type.STRING } },
                missingMetrics: { type: Type.ARRAY, items: { type: Type.STRING } },
                notes: { type: Type.ARRAY, items: { type: Type.STRING } },
                rawText: { type: Type.STRING },
              },
              required: ['roleTempId', 'what', 'how', 'outcome', 'ownershipVerb', 'skills', 'tools', 'missingMetrics', 'notes', 'rawText'],
            },
          },
          education: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                institution: { type: Type.STRING },
                degree: { type: Type.STRING },
                field: { type: Type.STRING },
                start: { type: Type.STRING },
                end: { type: Type.STRING },
              },
              required: ['institution', 'degree', 'field', 'start', 'end'],
            },
          },
        },
        required: ['profile', 'roles', 'accomplishments', 'education'],
      },
    },
  });

  const parsed = parseJsonSafe<ExtractedCareerPayload>(response.text, '{}');
  for (const acc of parsed.accomplishments ?? []) {
    acc.skills = filterValidSkills(acc.skills).map((s) => ({
      ...s,
      weight: s.weight === 2 ? 2 : 1,
    }));
  }
  return parsed;
}

export async function extractQuickWin(
  winText: string,
  career: CareerGraph,
  gapSkillContext?: { skillId: string; skillName: string; jobPhrase: string }
): Promise<QuickWinResult> {
  const rolesContext = career.roles
    .map((r) => `- id: "${r.id}", title: "${r.title}", org: "${r.organization}", dates: "${r.start} to ${r.end}"`)
    .join('\n');

  const gapPrompt = gapSkillContext
    ? `\nThe user is answering a Gap Interview question specifically about "${gapSkillContext.skillName}" (job wording: "${gapSkillContext.jobPhrase}", skillId: "${gapSkillContext.skillId}"). If their answer demonstrates this skill honestly, link it.`
    : '';

  const systemInstruction = `You capture any career win—big or small—described in plain language, turn it into one or more XYZ Accomplishment nodes, attach it to the best matching existing role (or propose "new" if none fits), and connect it to the canonical skill taxonomy.

EXISTING ROLES IN CAREER GRAPH:
${rolesContext || '(No roles yet — use targetRoleId: "new" and provide newRole)'}

CANONICAL SKILL TAXONOMY (use ONLY these skillIds):
${skillsReferencePrompt()}
${gapPrompt}

RULES:
1. Never invent numbers or outcomes. Leave outcome "" if none was stated.
2. Keep ownershipVerb honest ("led" | "owned" | "contributed" | "supported").
3. If a metric or concrete outcome is missing, provide ONE short, friendly followUpQuestion asking for the result or scale (otherwise null).
4. In insights, list the canonical skill names strengthened and describe how this win reinforces cross-role story threads in the user's career graph.`;

  const response = await generateWithRetry({
    contents: `Extract this win into the career graph:\n\n${winText}`,
    config: {
      systemInstruction,
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          accomplishments: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                targetRoleId: { type: Type.STRING },
                newRole: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    organization: { type: Type.STRING },
                    domain: { type: Type.STRING },
                    start: { type: Type.STRING },
                    end: { type: Type.STRING },
                  },
                },
                what: { type: Type.STRING },
                how: { type: Type.STRING },
                outcome: { type: Type.STRING },
                ownershipVerb: { type: Type.STRING, enum: ['led', 'owned', 'contributed', 'supported'] },
                skills: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      skillId: { type: Type.STRING },
                      weight: { type: Type.INTEGER },
                      reason: { type: Type.STRING },
                    },
                    required: ['skillId', 'weight', 'reason'],
                  },
                },
                tools: { type: Type.ARRAY, items: { type: Type.STRING } },
                missingMetrics: { type: Type.ARRAY, items: { type: Type.STRING } },
                notes: { type: Type.ARRAY, items: { type: Type.STRING } },
              },
              required: ['targetRoleId', 'what', 'how', 'outcome', 'ownershipVerb', 'skills', 'tools', 'missingMetrics', 'notes'],
            },
          },
          followUpQuestion: { type: Type.STRING, nullable: true },
          insights: {
            type: Type.OBJECT,
            properties: {
              strengthenedSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
              supportedThreads: { type: Type.ARRAY, items: { type: Type.STRING } },
              summary: { type: Type.STRING },
            },
            required: ['strengthenedSkills', 'supportedThreads', 'summary'],
          },
        },
        required: ['accomplishments', 'followUpQuestion', 'insights'],
      },
    },
  });

  const parsed = parseJsonSafe<QuickWinResult>(response.text, '{}');
  const validRoleIds = new Set(career.roles.map((r) => r.id));

  for (const acc of parsed.accomplishments ?? []) {
    acc.skills = filterValidSkills(acc.skills).map((s) => ({
      ...s,
      weight: s.weight === 2 ? 2 : 1,
    }));
    if (acc.targetRoleId !== 'new' && !validRoleIds.has(acc.targetRoleId)) {
      acc.targetRoleId = career.roles[0]?.id ?? 'new';
    }
  }
  return parsed;
}

export async function extractJobGraph(rawDescription: string): Promise<{
  title: string;
  organization: string;
  organizationMission: string;
  organizationIndustry: string;
  organizationValues: string[];
  requirements: { skillId: string; priority: 'required' | 'preferred'; jobPhrase: string }[];
}> {
  const systemInstruction = `You extract a Job Description into a structured Job Graph mapped onto a fixed 34-skill taxonomy.

CANONICAL SKILL TAXONOMY (you MUST ONLY use skillId values from this exact list):
${skillsReferencePrompt()}

EXTRACTION RULES (#13):
1. Extract Required skills -> priority: "required".
2. Extract Preferred/Bonus skills -> priority: "preferred".
3. Extract key "What you will do" responsibilities mapped to canonical skills (required unless clearly optional), preserving the job description's exact key phrase in jobPhrase (concise, <= 12 words).
4. Extract "About the company" into organizationMission, organizationIndustry, and organizationValues (for cover letters and tone).
5. IGNORE compensation, salary, and benefits completely.
6. Avoid duplicate skillIds—each canonical skill should appear at most once in requirements (pick highest priority if mentioned twice).`;

  const response = await generateWithRetry({
    contents: `Extract the Job Graph from this job description:\n\n${rawDescription}`,
    config: {
      systemInstruction,
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          organization: { type: Type.STRING },
          organizationMission: { type: Type.STRING },
          organizationIndustry: { type: Type.STRING },
          organizationValues: { type: Type.ARRAY, items: { type: Type.STRING } },
          requirements: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                skillId: { type: Type.STRING },
                priority: { type: Type.STRING, enum: ['required', 'preferred'] },
                jobPhrase: { type: Type.STRING },
              },
              required: ['skillId', 'priority', 'jobPhrase'],
            },
          },
        },
        required: [
          'title',
          'organization',
          'organizationMission',
          'organizationIndustry',
          'organizationValues',
          'requirements',
        ],
      },
    },
  });

  const parsed = parseJsonSafe<{
    title: string;
    organization: string;
    organizationMission: string;
    organizationIndustry: string;
    organizationValues: string[];
    requirements: { skillId: string; priority: 'required' | 'preferred'; jobPhrase: string }[];
  }>(response.text, '{}');

  const seen = new Set<string>();
  parsed.requirements = filterValidSkills(parsed.requirements ?? []).filter((req) => {
    if (seen.has(req.skillId)) return false;
    seen.add(req.skillId);
    return true;
  });

  return parsed;
}

export async function proposeNarrativeArcs(
  career: CareerGraph,
  job: JobGraph
): Promise<{
  arcs: {
    id: string;
    title: string;
    arcStatement: string;
    rationale: string;
    threadSkills: string[];
  }[];
}> {
  const match = matchJobToCareerGraph(career, job);

  const threadsText = match.storyThreads
    .map((t) => `- ${t.skillName} (across roles: ${t.roleLabels.join(' -> ')})`)
    .join('\n');

  const rankedText = match.rankedAccomplishments
    .slice(0, 10)
    .map(
      (m) =>
        `[Score ${m.score}] Role: ${m.role.title} @ ${m.role.organization} (${m.role.start}–${m.role.end}) | What: ${m.accomplishment.what} | Outcome: ${m.accomplishment.outcome}`
    )
    .join('\n');

  const systemInstruction = `You propose 3 distinct, compelling Narrative Arcs for a tailored resume.
A narrative arc is a 1-sentence career progression thread that connects the candidate's past roles to this specific target role (e.g., "Backend engineer who mastered reliability, scaled into cross-team alignment, and now delivers multi-quarter platform programs").

Use ONLY facts and roles present in the candidate's Career Graph.`;

  const response = await generateWithRetry({
    contents: `CANDIDATE OVERALL STORY: ${career.profile.summaryBio || '(Not specified)'}

TARGET JOB: ${job.title} at ${job.organization}
MISSION: ${job.organizationMission}
REQUIREMENTS: ${job.requirements.map((r) => `${r.priority}: ${r.jobPhrase}`).join('; ')}

CROSS-ROLE STORY THREADS:
${threadsText || '(Single role / early career threads)'}

TOP RANKED EVIDENCE FROM GRAPH:
${rankedText}`,
    config: {
      systemInstruction,
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          arcs: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING },
                title: { type: Type.STRING },
                arcStatement: { type: Type.STRING },
                rationale: { type: Type.STRING },
                threadSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
              },
              required: ['id', 'title', 'arcStatement', 'rationale', 'threadSkills'],
            },
          },
        },
        required: ['arcs'],
      },
    },
  });

  return parseJsonSafe(response.text, '{"arcs":[]}');
}

export async function generateTailoredResume(
  career: CareerGraph,
  job: JobGraph,
  narrativeArc: string,
  arcRationale: string,
  includeCoverLetter: boolean
): Promise<Omit<TailoredResume, 'id' | 'userId' | 'createdAt' | 'updatedAt'>> {
  const match = matchJobToCareerGraph(career, job);

  const evidencePayload = match.rankedAccomplishments.map((m) => ({
    accomplishmentId: m.accomplishment.id,
    roleId: m.role.id,
    roleTitle: m.role.title,
    organization: m.role.organization,
    clientOrganization: m.role.clientOrganization,
    timeframe: `${m.role.start} – ${m.role.end}`,
    score: m.score,
    ownershipVerb: m.accomplishment.ownershipVerb,
    what: m.accomplishment.what,
    how: m.accomplishment.how,
    outcome: m.accomplishment.outcome,
    tools: m.accomplishment.tools,
    matchedJobPhrases: m.matchedRequirements.map((mr) => ({
      skillId: mr.skillId,
      priority: mr.priority,
      jobPhrase: mr.jobPhrase,
    })),
  }));

  const provableRequired = match.coverageByRequirement
    .filter((c) => c.requirement.priority === 'required' && c.covered)
    .map((c) => `${c.skillName} (JD phrase: "${c.requirement.jobPhrase}")`);

  const unprovableGaps = match.gaps.map(
    (g) => `${g.skillName} (${g.requirement.priority}: "${g.requirement.jobPhrase}")`
  );

  const systemInstruction = `You are a precision ATS Resume & Narrative Arc Writer.
You ONLY write from the graph-selected evidence provided. You NEVER invent accomplishments, employers, dates, or numbers.

STRICT ACCEPTANCE CRITERIA (#17):
1. ONE PAGE BUDGET: Keep total resume concise (300–480 words total across summary, experience bullets, skills, and education) so it prints cleanly onto ONE single-column Letter page.
2. ONE NARRATIVE ARC:
   - The summary MUST clearly state the chosen Narrative Arc ("${narrativeArc}") without fluff.
   - Each included role's arcContribution explains in 1 short phrase how that role advances the arc, and its bullets are ordered to serve the arc.
   - Drop low-value bullets that do not serve the arc or job requirements.
3. COVER EVERY PROVABLE REQUIRED SKILL:
   - Every provable required skill listed below MUST appear naturally in the resume bullets or skills section using the job description's own terminology:
     ${provableRequired.join(', ') || 'None'}
   - NEVER claim or fabricate any skill in the Gaps list: ${unprovableGaps.join(', ') || 'None'}.
4. 100% TRACEABLE & ZERO INVENTED NUMBERS:
   - Every bullet MUST include sourceAccomplishmentId matching an exact accomplishmentId from the evidence list, and matchedSkillIds listing the canonical skillIds it proves.
   - Every numeric figure (%, counts, durations, team sizes) in a bullet MUST exist verbatim in the source accomplishment or role. If no number exists in the source accomplishment, write a strong qualitative XYZ bullet with zero invented numbers.
5. COVER LETTER (only if requested):
   - Write a crisp 3-paragraph cover letter linking the Narrative Arc, verified accomplishments, and ${job.organization}'s mission (${job.organizationMission}) and values (${job.organizationValues.join(', ')}). If not requested, return "".`;

  const response = await generateWithRetry({
    contents: `CANDIDATE: ${career.profile.displayName} (${career.profile.headline})
CANDIDATE OVERALL STORY: ${career.profile.summaryBio || '(Not specified)'}
EDUCATION: ${career.education.map((e) => `${e.degree} ${e.field}, ${e.institution} (${e.start}–${e.end})`).join('; ')}

CHOSEN NARRATIVE ARC: ${narrativeArc}
ARC RATIONALE: ${arcRationale}

TARGET JOB: ${job.title} at ${job.organization}
INDUSTRY: ${job.organizationIndustry}
MISSION: ${job.organizationMission}
VALUES: ${job.organizationValues.join(', ')}

GRAPH-RANKED EVIDENCE (use these accomplishmentIds and roleIds verbatim):
${JSON.stringify(evidencePayload, null, 2)}

GENERATE COVER LETTER: ${includeCoverLetter ? 'YES' : 'NO'}`,
    config: {
      systemInstruction,
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          summary: { type: Type.STRING },
          experience: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                roleId: { type: Type.STRING },
                title: { type: Type.STRING },
                organization: { type: Type.STRING },
                timeframe: { type: Type.STRING },
                arcContribution: { type: Type.STRING },
                bullets: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      text: { type: Type.STRING },
                      sourceAccomplishmentId: { type: Type.STRING },
                      matchedSkillIds: { type: Type.ARRAY, items: { type: Type.STRING } },
                    },
                    required: ['text', 'sourceAccomplishmentId', 'matchedSkillIds'],
                  },
                },
              },
              required: ['roleId', 'title', 'organization', 'timeframe', 'arcContribution', 'bullets'],
            },
          },
          skillsGroups: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                label: { type: Type.STRING },
                items: { type: Type.ARRAY, items: { type: Type.STRING } },
              },
              required: ['label', 'items'],
            },
          },
          educationLines: { type: Type.ARRAY, items: { type: Type.STRING } },
          coverLetter: { type: Type.STRING },
        },
        required: ['summary', 'experience', 'skillsGroups', 'educationLines', 'coverLetter'],
      },
    },
  });

  const draft = parseJsonSafe<{
    summary: string;
    experience: TailoredResume['experience'];
    skillsGroups: TailoredResume['skillsGroups'];
    educationLines: string[];
    coverLetter: string;
  }>(response.text, '{}');

  const baseResume: Omit<TailoredResume, 'acceptanceChecks'> = {
    id: `res_${Date.now()}`,
    userId: career.profile.uid,
    jobId: job.id,
    jobTitle: job.title,
    organization: job.organization,
    narrativeArc,
    arcRationale,
    summary: draft.summary ?? '',
    experience: draft.experience ?? [],
    skillsGroups: draft.skillsGroups ?? [],
    educationLines: draft.educationLines ?? [],
    coverLetter: includeCoverLetter ? (draft.coverLetter ?? '') : '',
  };

  const acceptanceChecks = runAcceptanceChecks(career.profile, baseResume, career, match);

  return {
    ...baseResume,
    acceptanceChecks,
  };
}

export async function draftCareerStory(career: CareerGraph): Promise<{
  summaryBio: string;
}> {
  const rolesText = career.roles
    .map(
      (r) =>
        `- ${r.title} @ ${r.organization} (${r.start}–${r.end}): ${r.summary || 'No role summary'}`
    )
    .join('\n');

  const winsText = career.accomplishments
    .slice(0, 12)
    .map(
      (a) =>
        `- [${a.ownershipVerb}] ${a.what}${a.outcome ? ` -> ${a.outcome}` : ''}`
    )
    .join('\n');

  const systemInstruction = `You synthesize a candidate's Career Graph into a crisp, honest 2–3 sentence overall career story (max 600 characters).
Show the progression across their roles and recurring themes, using ONLY facts, roles, and outcomes present in their Career Graph. Never invent numbers or titles.`;

  const response = await generateWithRetry({
    contents: `NAME: ${career.profile.displayName}
HEADLINE: ${career.profile.headline}
CURRENT STORY: ${career.profile.summaryBio || '(None yet)'}

ROLES:
${rolesText || '(None)'}

KEY ACCOMPLISHMENTS:
${winsText || '(None)'}`,
    config: {
      systemInstruction,
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          summaryBio: { type: Type.STRING },
        },
        required: ['summaryBio'],
      },
    },
  });

  const parsed = parseJsonSafe<{ summaryBio?: string }>(response.text, '{}');
  return {
    summaryBio: (parsed.summaryBio ?? '').trim().slice(0, 1450),
  };
}
