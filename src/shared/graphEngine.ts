import { SKILL_BY_ID, VALID_SKILL_IDS } from './skills';
import type {
  AcceptanceChecks,
  AccomplishmentMatch,
  CareerGraph,
  CareerRole,
  GraphMatchResult,
  JobGraph,
  SkillCoverageItem,
  StoryThread,
  TailoredResume,
  UserProfile,
} from './types';

/**
 * Implements the Cypher path traversal in TypeScript (#10, #12):
 * MATCH (job:Job)-[:REQUIRES]->(s:Skill)<-[:DEMONSTRATES]-(acc:Accomplishment)<-[:ACHIEVED]-(r:Role)
 */
export function matchJobToCareerGraph(career: CareerGraph, job: JobGraph): GraphMatchResult {
  const roleById = new Map<string, CareerRole>(career.roles.map((r) => [r.id, r]));
  const reqBySkill = new Map(job.requirements.map((req) => [req.skillId, req]));

  const accMatchesMap = new Map<string, AccomplishmentMatch>();

  for (const acc of career.accomplishments) {
    const role = roleById.get(acc.roleId);
    if (!role) continue;

    const matchedRequirements: AccomplishmentMatch['matchedRequirements'] = [];
    let score = 0;

    for (const skillLink of acc.skills) {
      if (!VALID_SKILL_IDS.has(skillLink.skillId)) continue;
      const req = reqBySkill.get(skillLink.skillId);
      if (!req) continue;

      const priorityMultiplier = req.priority === 'required' ? 3 : 1;
      score += priorityMultiplier * skillLink.weight;
      matchedRequirements.push({
        skillId: skillLink.skillId,
        priority: req.priority,
        jobPhrase: req.jobPhrase,
        weight: skillLink.weight,
        reason: skillLink.reason,
      });
    }

    if (matchedRequirements.length > 0) {
      accMatchesMap.set(acc.id, {
        accomplishment: acc,
        role,
        score,
        matchedRequirements,
      });
    }
  }

  const rankedAccomplishments = Array.from(accMatchesMap.values()).sort(
    (a, b) => b.score - a.score
  );

  const coverageByRequirement: SkillCoverageItem[] = job.requirements.map((req) => {
    const matching = rankedAccomplishments
      .filter((m) => m.matchedRequirements.some((mr) => mr.skillId === req.skillId))
      .sort((a, b) => {
        const aW = a.matchedRequirements.find((mr) => mr.skillId === req.skillId)?.weight ?? 0;
        const bW = b.matchedRequirements.find((mr) => mr.skillId === req.skillId)?.weight ?? 0;
        if (bW !== aW) return bW - aW;
        return b.score - a.score;
      });

    const directProofCount = matching.filter(
      (m) => m.matchedRequirements.find((mr) => mr.skillId === req.skillId)?.weight === 2
    ).length;
    const supportingProofCount = matching.length - directProofCount;

    return {
      requirement: req,
      skillName: SKILL_BY_ID[req.skillId]?.name ?? req.skillId,
      covered: matching.length > 0,
      directProofCount,
      supportingProofCount,
      matchingAccomplishments: matching,
    };
  });

  const gaps = coverageByRequirement.filter((item) => !item.covered);
  const requiredItems = coverageByRequirement.filter((c) => c.requirement.priority === 'required');
  const preferredItems = coverageByRequirement.filter((c) => c.requirement.priority === 'preferred');

  const storyThreads = computeStoryThreads(career);

  return {
    jobId: job.id,
    rankedAccomplishments,
    coverageByRequirement,
    gaps,
    requiredTotal: requiredItems.length,
    requiredCovered: requiredItems.filter((c) => c.covered).length,
    preferredTotal: preferredItems.length,
    preferredCovered: preferredItems.filter((c) => c.covered).length,
    storyThreads,
  };
}

/**
 * Finds skill threads that span across 2+ roles in the career graph (#16).
 */
export function computeStoryThreads(career: CareerGraph): StoryThread[] {
  const roleById = new Map(career.roles.map((r) => [r.id, r]));
  const threadMap = new Map<
    string,
    { roleIds: Set<string>; accIds: Set<string>; totalWeight: number }
  >();

  for (const acc of career.accomplishments) {
    for (const s of acc.skills) {
      if (!VALID_SKILL_IDS.has(s.skillId)) continue;
      let entry = threadMap.get(s.skillId);
      if (!entry) {
        entry = { roleIds: new Set(), accIds: new Set(), totalWeight: 0 };
        threadMap.set(s.skillId, entry);
      }
      entry.roleIds.add(acc.roleId);
      entry.accIds.add(acc.id);
      entry.totalWeight += s.weight;
    }
  }

  const threads: StoryThread[] = [];
  for (const [skillId, entry] of threadMap.entries()) {
    if (entry.roleIds.size >= 2 || entry.accIds.size >= 2) {
      const roleIds = Array.from(entry.roleIds);
      const roleLabels = roleIds
        .map((rid) => {
          const r = roleById.get(rid);
          return r ? `${r.title} @ ${r.organization}` : rid;
        });
      threads.push({
        skillId,
        skillName: SKILL_BY_ID[skillId]?.name ?? skillId,
        roleIds,
        roleLabels,
        accomplishmentIds: Array.from(entry.accIds),
        totalWeight: entry.totalWeight,
      });
    }
  }

  return threads.sort(
    (a, b) => b.roleIds.length - a.roleIds.length || b.totalWeight - a.totalWeight
  );
}

/**
 * Extracts normalized numbers from text to verify zero hallucinated metrics (#17).
 */
function extractNumericTokens(text: string): string[] {
  const matches = text.match(/\d+(?:[.,]\d+)?%?/g) ?? [];
  return matches.map((m) => m.replace(/,/g, ''));
}

export function formatResumePlainText(profile: UserProfile, resume: TailoredResume): string {
  const lines: string[] = [];
  lines.push(profile.displayName || 'Candidate');
  const contactParts = [profile.headline, profile.location, profile.email].filter(Boolean);
  if (contactParts.length > 0) {
    lines.push(contactParts.join(' | '));
  }
  lines.push('');
  lines.push('SUMMARY');
  lines.push(resume.summary);
  lines.push('');
  lines.push('EXPERIENCE');
  for (const role of resume.experience) {
    lines.push(`${role.title} — ${role.organization} (${role.timeframe})`);
    for (const bullet of role.bullets) {
      lines.push(`- ${bullet.text}`);
    }
    lines.push('');
  }
  if (resume.skillsGroups.length > 0) {
    lines.push('SKILLS');
    for (const grp of resume.skillsGroups) {
      lines.push(`${grp.label}: ${grp.items.join(', ')}`);
    }
    lines.push('');
  }
  if (resume.educationLines.length > 0) {
    lines.push('EDUCATION');
    for (const edu of resume.educationLines) {
      lines.push(edu);
    }
  }
  return lines.join('\n').trim();
}

/**
 * Runs the 5 automated Acceptance Criteria checks (#17) on any generated resume.
 */
export function runAcceptanceChecks(
  profile: UserProfile,
  resume: Omit<TailoredResume, 'acceptanceChecks'>,
  career: CareerGraph,
  match: GraphMatchResult
): AcceptanceChecks {
  const accById = new Map(career.accomplishments.map((a) => [a.id, a]));
  const roleById = new Map(career.roles.map((r) => [r.id, r]));

  // 1. Parses cleanly (single-column plain text keeps sections, roles, dates, bullets)
  const plainText = formatResumePlainText(profile, {
    ...resume,
    acceptanceChecks: {
      parsesCleanly: true,
      coversProvable: true,
      traceable: true,
      oneArc: true,
      onePage: true,
      details: {
        plainTextLineCount: 0,
        estimatedWordCount: 0,
        provableRequiredCovered: 0,
        provableRequiredTotal: 0,
        uncoveredProvableSkills: [],
        untraceableBullets: [],
        inventedNumbers: [],
      },
    },
  });
  const lines = plainText.split('\n').filter((l) => l.trim().length > 0);
  const words = plainText.split(/\s+/).filter(Boolean);
  const parsesCleanly =
    plainText.includes('SUMMARY') &&
    plainText.includes('EXPERIENCE') &&
    resume.experience.length > 0 &&
    resume.experience.every((r) => r.bullets.length > 0 && r.timeframe.trim().length > 0);

  // 2. Covers what's provable
  const provableRequired = match.coverageByRequirement.filter(
    (c) => c.requirement.priority === 'required' && c.covered
  );
  const coveredBulletSkillIds = new Set<string>();
  for (const exp of resume.experience) {
    for (const b of exp.bullets) {
      for (const sid of b.matchedSkillIds) {
        coveredBulletSkillIds.add(sid);
      }
    }
  }
  const uncoveredProvableSkills: string[] = [];
  for (const item of provableRequired) {
    const inBullets = coveredBulletSkillIds.has(item.requirement.skillId);
    const phraseLower = item.requirement.jobPhrase.toLowerCase();
    const skillLower = item.skillName.toLowerCase();
    const textLower = plainText.toLowerCase();
    const mentionedInText =
      textLower.includes(skillLower) ||
      phraseLower
        .split(/\s+/)
        .filter((w) => w.length > 4)
        .some((w) => textLower.includes(w));
    if (!inBullets && !mentionedInText) {
      uncoveredProvableSkills.push(item.skillName);
    }
  }
  const coversProvable = uncoveredProvableSkills.length === 0;

  // 3. Traceable & no invented numbers
  const untraceableBullets: string[] = [];
  const inventedNumbers: string[] = [];

  for (const exp of resume.experience) {
    const sourceRole = roleById.get(exp.roleId);
    for (const b of exp.bullets) {
      const sourceAcc = accById.get(b.sourceAccomplishmentId);
      if (!sourceAcc) {
        untraceableBullets.push(b.text);
        continue;
      }
      const allowedCorpus = [
        sourceAcc.what,
        sourceAcc.how,
        sourceAcc.outcome,
        sourceAcc.rawText,
        sourceRole?.summary ?? '',
        sourceRole?.start ?? '',
        sourceRole?.end ?? '',
      ].join(' ');
      const allowedNums = new Set(extractNumericTokens(allowedCorpus));
      const bulletNums = extractNumericTokens(b.text);
      for (const num of bulletNums) {
        if (!allowedNums.has(num)) {
          inventedNumbers.push(`${num} (in "${b.text.slice(0, 60)}...")`);
        }
      }
    }
  }
  const traceable = untraceableBullets.length === 0 && inventedNumbers.length === 0;

  // 4. One arc
  const oneArc =
    resume.narrativeArc.trim().length > 10 &&
    resume.summary.trim().length > 20 &&
    resume.experience.every((r) => r.arcContribution.trim().length > 0);

  // 5. One page (<= 560 words and <= 54 non-empty lines for clean 1-page Letter)
  const onePage = words.length <= 560 && lines.length <= 54;

  return {
    parsesCleanly,
    coversProvable,
    traceable,
    oneArc,
    onePage,
    details: {
      plainTextLineCount: lines.length,
      estimatedWordCount: words.length,
      provableRequiredCovered: provableRequired.length - uncoveredProvableSkills.length,
      provableRequiredTotal: provableRequired.length,
      uncoveredProvableSkills,
      untraceableBullets,
      inventedNumbers,
    },
  };
}
