import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import type {
  Accomplishment,
  CareerGraph,
  CareerRole,
  Education,
  JobGraph,
  TailoredResume,
  UserProfile,
} from '../shared/types';
import { OperationType, db, handleFirestoreError } from './firebase';

export function makeSafeId(prefix: string): string {
  const cleanPrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 20) || 'id';
  const rand = Math.random().toString(36).slice(2, 8);
  return `${cleanPrefix}_${Date.now()}_${rand}`;
}

function clamp(val: string | undefined | null, maxLen: number): string {
  return (val ?? '').trim().slice(0, maxLen);
}

function clampList(arr: string[] | undefined | null, maxItems: number, maxLen: number): string[] {
  return (arr ?? []).slice(0, maxItems).map((s) => clamp(s, maxLen));
}

export async function ensureUserProfileDoc(uid: string, profile: UserProfile): Promise<void> {
  const userRef = doc(db, 'users', uid);
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(userRef);
    const payload = {
      uid,
      displayName: clamp(profile.displayName || 'Career Builder User', 120) || 'Career Builder User',
      email: clamp(profile.email, 200),
      headline: clamp(profile.headline, 200),
      location: clamp(profile.location, 120),
      summaryBio: clamp(profile.summaryBio, 1500),
    };
    if (!snap.exists()) {
      await setDoc(userRef, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(userRef, {
        displayName: payload.displayName,
        email: payload.email,
        headline: payload.headline,
        location: payload.location,
        summaryBio: payload.summaryBio,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export interface LoadedWorkspace {
  career: CareerGraph;
  jobs: JobGraph[];
  resumes: TailoredResume[];
}

export async function loadUserWorkspace(
  uid: string,
  fallbackEmail: string,
  fallbackName: string
): Promise<LoadedWorkspace | null> {
  const userRef = doc(db, 'users', uid);
  let userSnap;
  try {
    userSnap = await getDoc(userRef);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `users/${uid}`);
  }

  if (!userSnap.exists()) {
    return null;
  }

  const userData = userSnap.data() as Partial<UserProfile>;
  const profile: UserProfile = {
    uid,
    displayName: userData.displayName || fallbackName || 'Career Builder User',
    email: userData.email || fallbackEmail || '',
    headline: userData.headline || '',
    location: userData.location || '',
    summaryBio: userData.summaryBio || '',
  };

  async function loadSubcollection<T>(sub: string): Promise<T[]> {
    const path = `users/${uid}/${sub}`;
    try {
      const q = query(collection(db, path), where('userId', '==', uid), limit(100));
      const snap = await getDocs(q);
      return snap.docs.map((d) => d.data() as T);
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, path);
    }
  }

  const [roles, accomplishments, education, jobs, resumes] = await Promise.all([
    loadSubcollection<CareerRole>('roles'),
    loadSubcollection<Accomplishment>('accomplishments'),
    loadSubcollection<Education>('education'),
    loadSubcollection<JobGraph>('jobs'),
    loadSubcollection<TailoredResume>('resumes'),
  ]);

  return {
    career: {
      profile,
      roles,
      accomplishments,
      education,
    },
    jobs,
    resumes,
  };
}

export async function persistFullCareerGraph(
  uid: string,
  career: CareerGraph,
  existingRoleIds: string[],
  existingAccIds: string[],
  existingEduIds: string[]
): Promise<void> {
  const path = `users/${uid}`;
  try {
    const batch = writeBatch(db);
    const userRef = doc(db, 'users', uid);
    const existingUser = await getDoc(userRef);

    const profilePayload = {
      uid,
      displayName: clamp(career.profile.displayName || 'Career Builder User', 120) || 'Career Builder User',
      email: clamp(career.profile.email, 200),
      headline: clamp(career.profile.headline, 200),
      location: clamp(career.profile.location, 120),
      summaryBio: clamp(career.profile.summaryBio, 1500),
    };

    if (!existingUser.exists()) {
      batch.set(userRef, {
        ...profilePayload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.update(userRef, {
        ...profilePayload,
        updatedAt: serverTimestamp(),
      });
    }

    for (const oldAccId of existingAccIds) {
      batch.delete(doc(db, `users/${uid}/accomplishments`, oldAccId));
    }
    for (const oldRoleId of existingRoleIds) {
      batch.delete(doc(db, `users/${uid}/roles`, oldRoleId));
    }
    for (const oldEduId of existingEduIds) {
      batch.delete(doc(db, `users/${uid}/education`, oldEduId));
    }

    for (const role of career.roles) {
      batch.set(doc(db, `users/${uid}/roles`, role.id), {
        id: role.id,
        userId: uid,
        title: clamp(role.title, 160) || 'Role',
        organization: clamp(role.organization, 160) || 'Organization',
        clientOrganization: clamp(role.clientOrganization, 160),
        domain: clamp(role.domain, 120),
        start: clamp(role.start, 40),
        end: clamp(role.end, 40),
        summary: clamp(role.summary, 800),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    for (const acc of career.accomplishments) {
      batch.set(doc(db, `users/${uid}/accomplishments`, acc.id), {
        id: acc.id,
        userId: uid,
        roleId: acc.roleId,
        what: clamp(acc.what, 600) || 'Accomplishment',
        how: clamp(acc.how, 600),
        outcome: clamp(acc.outcome, 600),
        ownershipVerb: acc.ownershipVerb,
        skills: acc.skills.slice(0, 12).map((s) => ({
          skillId: clamp(s.skillId, 80),
          weight: s.weight === 2 ? 2 : 1,
          reason: clamp(s.reason, 300),
        })),
        tools: clampList(acc.tools, 15, 80),
        missingMetrics: clampList(acc.missingMetrics, 10, 240),
        notes: clampList(acc.notes, 10, 300),
        rawText: clamp(acc.rawText, 3000),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    for (const edu of career.education) {
      batch.set(doc(db, `users/${uid}/education`, edu.id), {
        id: edu.id,
        userId: uid,
        institution: clamp(edu.institution, 160) || 'Institution',
        degree: clamp(edu.degree, 160),
        field: clamp(edu.field, 160),
        start: clamp(edu.start, 40),
        end: clamp(edu.end, 40),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function persistAddedWin(
  uid: string,
  profile: UserProfile,
  newRoles: CareerRole[],
  newAccs: Accomplishment[]
): Promise<void> {
  const path = `users/${uid}/accomplishments`;
  try {
    await ensureUserProfileDoc(uid, profile);
    const batch = writeBatch(db);
    for (const role of newRoles) {
      batch.set(doc(db, `users/${uid}/roles`, role.id), {
        id: role.id,
        userId: uid,
        title: clamp(role.title, 160) || 'Role',
        organization: clamp(role.organization, 160) || 'Organization',
        clientOrganization: clamp(role.clientOrganization, 160),
        domain: clamp(role.domain, 120),
        start: clamp(role.start, 40),
        end: clamp(role.end, 40),
        summary: clamp(role.summary, 800),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    for (const acc of newAccs) {
      batch.set(doc(db, `users/${uid}/accomplishments`, acc.id), {
        id: acc.id,
        userId: uid,
        roleId: acc.roleId,
        what: clamp(acc.what, 600) || 'Accomplishment',
        how: clamp(acc.how, 600),
        outcome: clamp(acc.outcome, 600),
        ownershipVerb: acc.ownershipVerb,
        skills: acc.skills.slice(0, 12).map((s) => ({
          skillId: clamp(s.skillId, 80),
          weight: s.weight === 2 ? 2 : 1,
          reason: clamp(s.reason, 300),
        })),
        tools: clampList(acc.tools, 15, 80),
        missingMetrics: clampList(acc.missingMetrics, 10, 240),
        notes: clampList(acc.notes, 10, 300),
        rawText: clamp(acc.rawText, 3000),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function persistRole(
  uid: string,
  profile: UserProfile,
  role: CareerRole
): Promise<void> {
  const path = `users/${uid}/roles/${role.id}`;
  try {
    await ensureUserProfileDoc(uid, profile);
    const ref = doc(db, path);
    const snap = await getDoc(ref);
    const payload = {
      id: role.id,
      userId: uid,
      title: clamp(role.title, 160) || 'Role',
      organization: clamp(role.organization, 160) || 'Organization',
      clientOrganization: clamp(role.clientOrganization, 160),
      domain: clamp(role.domain, 120),
      start: clamp(role.start, 40),
      end: clamp(role.end, 40),
      summary: clamp(role.summary, 800),
    };
    if (!snap.exists()) {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        title: payload.title,
        organization: payload.organization,
        clientOrganization: payload.clientOrganization,
        domain: payload.domain,
        start: payload.start,
        end: payload.end,
        summary: payload.summary,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function persistAccomplishmentCreate(
  uid: string,
  profile: UserProfile,
  acc: Accomplishment
): Promise<void> {
  const path = `users/${uid}/accomplishments/${acc.id}`;
  try {
    await ensureUserProfileDoc(uid, profile);
    await setDoc(doc(db, path), {
      id: acc.id,
      userId: uid,
      roleId: acc.roleId,
      what: clamp(acc.what, 600) || 'Accomplishment',
      how: clamp(acc.how, 600),
      outcome: clamp(acc.outcome, 600),
      ownershipVerb: acc.ownershipVerb,
      skills: acc.skills.slice(0, 12).map((s) => ({
        skillId: clamp(s.skillId, 80),
        weight: s.weight === 2 ? 2 : 1,
        reason: clamp(s.reason, 300),
      })),
      tools: clampList(acc.tools, 15, 80),
      missingMetrics: clampList(acc.missingMetrics, 10, 240),
      notes: clampList(acc.notes, 10, 300),
      rawText: clamp(acc.rawText, 3000),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function persistAccomplishmentUpdate(
  uid: string,
  acc: Accomplishment
): Promise<void> {
  const path = `users/${uid}/accomplishments/${acc.id}`;
  try {
    await updateDoc(doc(db, path), {
      roleId: acc.roleId,
      what: clamp(acc.what, 600) || 'Accomplishment',
      how: clamp(acc.how, 600),
      outcome: clamp(acc.outcome, 600),
      ownershipVerb: acc.ownershipVerb,
      skills: acc.skills.slice(0, 12).map((s) => ({
        skillId: clamp(s.skillId, 80),
        weight: s.weight === 2 ? 2 : 1,
        reason: clamp(s.reason, 300),
      })),
      tools: clampList(acc.tools, 15, 80),
      missingMetrics: clampList(acc.missingMetrics, 10, 240),
      notes: clampList(acc.notes, 10, 300),
      rawText: clamp(acc.rawText, 3000),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function removeAccomplishment(uid: string, accId: string): Promise<void> {
  const path = `users/${uid}/accomplishments/${accId}`;
  try {
    await deleteDoc(doc(db, path));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function persistJobGraph(
  uid: string,
  profile: UserProfile,
  job: JobGraph
): Promise<void> {
  const path = `users/${uid}/jobs/${job.id}`;
  try {
    await ensureUserProfileDoc(uid, profile);
    const ref = doc(db, path);
    const snap = await getDoc(ref);
    const payload = {
      id: job.id,
      userId: uid,
      title: clamp(job.title, 180) || 'Target Role',
      organization: clamp(job.organization, 160) || 'Target Company',
      organizationMission: clamp(job.organizationMission, 600),
      organizationIndustry: clamp(job.organizationIndustry, 160),
      organizationValues: clampList(job.organizationValues, 10, 120),
      rawDescription: clamp(job.rawDescription, 15000) || 'Job description',
      requirements: job.requirements.slice(0, 25).map((r) => ({
        skillId: clamp(r.skillId, 80),
        priority: r.priority,
        jobPhrase: clamp(r.jobPhrase, 300),
      })),
    };
    if (!snap.exists()) {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        title: payload.title,
        organization: payload.organization,
        organizationMission: payload.organizationMission,
        organizationIndustry: payload.organizationIndustry,
        organizationValues: payload.organizationValues,
        rawDescription: payload.rawDescription,
        requirements: payload.requirements,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function persistTailoredResume(
  uid: string,
  profile: UserProfile,
  resume: TailoredResume
): Promise<void> {
  const path = `users/${uid}/resumes/${resume.id}`;
  try {
    await ensureUserProfileDoc(uid, profile);
    const ref = doc(db, path);
    const snap = await getDoc(ref);
    const payload = {
      id: resume.id,
      userId: uid,
      jobId: resume.jobId,
      jobTitle: clamp(resume.jobTitle, 180) || 'Target Role',
      organization: clamp(resume.organization, 160) || 'Target Company',
      narrativeArc: clamp(resume.narrativeArc, 400) || 'Narrative arc',
      arcRationale: clamp(resume.arcRationale, 1000),
      summary: clamp(resume.summary, 1200) || 'Summary',
      experience: resume.experience.slice(0, 12),
      skillsGroups: resume.skillsGroups.slice(0, 10),
      educationLines: clampList(resume.educationLines, 6, 240),
      acceptanceChecks: resume.acceptanceChecks,
      coverLetter: clamp(resume.coverLetter, 6000),
    };
    if (!snap.exists()) {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        jobTitle: payload.jobTitle,
        organization: payload.organization,
        narrativeArc: payload.narrativeArc,
        arcRationale: payload.arcRationale,
        summary: payload.summary,
        experience: payload.experience,
        skillsGroups: payload.skillsGroups,
        educationLines: payload.educationLines,
        acceptanceChecks: payload.acceptanceChecks,
        coverLetter: payload.coverLetter,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}
