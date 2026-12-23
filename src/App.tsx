import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  FilePlus2,
  FileUp,
  LogOut,
  RotateCcw,
  UserCheck,
} from 'lucide-react';
import { CareerGraphView } from './components/CareerGraphView';
import { CareerIngestModal } from './components/CareerIngestModal';
import { OverallStoryCard } from './components/OverallStoryCard';
import { QuickWinPanel } from './components/QuickWinPanel';
import { ResumeStudioPanel } from './components/ResumeStudioPanel';
import { StartScratchModal } from './components/StartScratchModal';
import { TargetJobPanel } from './components/TargetJobPanel';
import {
  ensureUserProfileDoc,
  loadUserWorkspace,
  persistAccomplishmentCreate,
  persistAccomplishmentUpdate,
  persistAddedWin,
  persistFullCareerGraph,
  persistJobGraph,
  persistRole,
  persistTailoredResume,
  removeAccomplishment,
} from './lib/careerStore';
import { auth, signInWithGoogle, signOutUser } from './lib/firebase';
import { matchJobToCareerGraph } from './shared/graphEngine';
import { SAMPLE_CAREER_GRAPH, SAMPLE_JOB_GRAPH } from './shared/sampleData';
import type {
  Accomplishment,
  CareerGraph,
  CareerRole,
  JobGraph,
  JobRequirement,
  TailoredResume,
} from './shared/types';

type ActiveTab = 'graph' | 'win' | 'job' | 'resume';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [workspaceLoading, setWorkspaceLoading] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);

  const [career, setCareer] = useState<CareerGraph>(SAMPLE_CAREER_GRAPH);
  const [jobs, setJobs] = useState<JobGraph[]>([SAMPLE_JOB_GRAPH]);
  const [activeJobId, setActiveJobId] = useState<string>(SAMPLE_JOB_GRAPH.id);
  const [resumes, setResumes] = useState<TailoredResume[]>([]);

  const [tab, setTab] = useState<ActiveTab>('graph');
  const [ingestOpen, setIngestOpen] = useState(false);
  const [scratchOpen, setScratchOpen] = useState(false);
  const [gapContext, setGapContext] = useState<JobRequirement | null>(null);
  const [highlightedAccId, setHighlightedAccId] = useState<string | null>(null);
  const [editingProfile, setEditingProfile] = useState(false);
  const [editingStory, setEditingStory] = useState(false);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      setSyncError(null);
      if (!nextUser) {
        return;
      }

      setWorkspaceLoading(true);
      try {
        const loaded = await loadUserWorkspace(
          nextUser.uid,
          nextUser.email ?? '',
          nextUser.displayName ?? 'Career Builder User'
        );
        if (loaded) {
          setCareer(loaded.career);
          setJobs(loaded.jobs);
          setActiveJobId(loaded.jobs[0]?.id ?? '');
          setResumes(loaded.resumes);
        } else {
          // Initialize empty personal career graph on first sign-in or let user keep/seed
          const starterCareer: CareerGraph = {
            ...SAMPLE_CAREER_GRAPH,
            profile: {
              ...SAMPLE_CAREER_GRAPH.profile,
              uid: nextUser.uid,
              displayName: nextUser.displayName || SAMPLE_CAREER_GRAPH.profile.displayName,
              email: nextUser.email || SAMPLE_CAREER_GRAPH.profile.email,
            },
            roles: SAMPLE_CAREER_GRAPH.roles.map((r) => ({ ...r, userId: nextUser.uid })),
            accomplishments: SAMPLE_CAREER_GRAPH.accomplishments.map((a) => ({
              ...a,
              userId: nextUser.uid,
            })),
            education: SAMPLE_CAREER_GRAPH.education.map((e) => ({
              ...e,
              userId: nextUser.uid,
            })),
          };
          const starterJob: JobGraph = {
            ...SAMPLE_JOB_GRAPH,
            userId: nextUser.uid,
          };
          await persistFullCareerGraph(nextUser.uid, starterCareer, [], [], []);
          await persistJobGraph(nextUser.uid, starterCareer.profile, starterJob);
          setCareer(starterCareer);
          setJobs([starterJob]);
          setActiveJobId(starterJob.id);
          setResumes([]);
        }
      } catch (err) {
        setSyncError(err instanceof Error ? err.message : 'Could not load cloud workspace.');
      } finally {
        setWorkspaceLoading(false);
      }
    });
    return unsub;
  }, []);

  const activeUid = user?.uid ?? 'demo';

  const activeJob = useMemo(
    () => jobs.find((j) => j.id === activeJobId) ?? jobs[0] ?? null,
    [jobs, activeJobId]
  );

  const matchResult = useMemo(() => {
    if (!activeJob) return null;
    return matchJobToCareerGraph(career, activeJob);
  }, [career, activeJob]);

  async function handleSignIn() {
    setSyncError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : 'Sign-in cancelled or failed.');
    }
  }

  async function handleSignOut() {
    await signOutUser();
    setCareer(SAMPLE_CAREER_GRAPH);
    setJobs([SAMPLE_JOB_GRAPH]);
    setActiveJobId(SAMPLE_JOB_GRAPH.id);
    setResumes([]);
  }

  async function handleFullRebuild(nextCareer: CareerGraph) {
    const oldRoleIds = career.roles.map((r) => r.id);
    const oldAccIds = career.accomplishments.map((a) => a.id);
    const oldEduIds = career.education.map((e) => e.id);
    setCareer(nextCareer);
    setResumes([]);
    setHighlightedAccId(null);
    if (user) {
      await persistFullCareerGraph(user.uid, nextCareer, oldRoleIds, oldAccIds, oldEduIds);
    }
    setTab('graph');
  }

  async function handleStartBlank(openStoryWriterAfter: boolean) {
    const oldRoleIds = career.roles.map((r) => r.id);
    const oldAccIds = career.accomplishments.map((a) => a.id);
    const oldEduIds = career.education.map((e) => e.id);
    const blankCareer: CareerGraph = {
      profile: {
        uid: activeUid,
        displayName: user?.displayName || 'New Profile',
        email: user?.email || '',
        headline: '',
        location: '',
        summaryBio: '',
      },
      roles: [],
      accomplishments: [],
      education: [],
    };
    setCareer(blankCareer);
    setResumes([]);
    setHighlightedAccId(null);
    setEditingStory(false);
    setTab('graph');
    if (user) {
      await persistFullCareerGraph(user.uid, blankCareer, oldRoleIds, oldAccIds, oldEduIds);
    }
    if (openStoryWriterAfter) {
      setIngestOpen(true);
    }
  }

  async function handleAddRole(role: CareerRole) {
    setCareer((prev) => ({
      ...prev,
      roles: [role, ...prev.roles],
    }));
    if (user) {
      await persistRole(user.uid, career.profile, role);
    }
  }

  async function handleAddAccomplishment(acc: Accomplishment) {
    setCareer((prev) => ({
      ...prev,
      accomplishments: [acc, ...prev.accomplishments],
    }));
    if (user) {
      await persistAccomplishmentCreate(user.uid, career.profile, acc);
    }
  }

  async function handleWinAdded(newRoles: CareerRole[], newAccs: Accomplishment[]) {
    const nextCareer: CareerGraph = {
      ...career,
      roles: [...newRoles, ...career.roles],
      accomplishments: [...newAccs, ...career.accomplishments],
    };
    setCareer(nextCareer);
    if (user) {
      await persistAddedWin(user.uid, career.profile, newRoles, newAccs);
    }
  }

  async function handleUpdateAccomplishment(updated: Accomplishment) {
    setCareer((prev) => ({
      ...prev,
      accomplishments: prev.accomplishments.map((a) => (a.id === updated.id ? updated : a)),
    }));
    if (user) {
      await persistAccomplishmentUpdate(user.uid, updated);
    }
  }

  async function handleDeleteAccomplishment(accId: string) {
    setCareer((prev) => ({
      ...prev,
      accomplishments: prev.accomplishments.filter((a) => a.id !== accId),
    }));
    if (user) {
      await removeAccomplishment(user.uid, accId);
    }
  }

  async function handleSaveNewJob(job: JobGraph) {
    setJobs((prev) => [job, ...prev]);
    setActiveJobId(job.id);
    if (user) {
      await persistJobGraph(user.uid, career.profile, job);
    }
  }

  async function handleSaveResume(resume: TailoredResume) {
    setResumes((prev) => [resume, ...prev.filter((r) => r.jobId !== resume.jobId)]);
    if (user) {
      await persistTailoredResume(user.uid, career.profile, resume);
    }
  }

  function handleLaunchGapInterview(req: JobRequirement) {
    setGapContext(req);
    setTab('win');
  }

  function handleInspectAccomplishment(accId: string) {
    setHighlightedAccId(accId);
    setTab('graph');
  }

  async function handleSaveProfileEdits(e: React.FormEvent) {
    e.preventDefault();
    setEditingProfile(false);
    if (user) {
      await ensureUserProfileDoc(user.uid, career.profile);
    }
  }

  async function handleSaveStory(nextSummaryBio: string) {
    const nextProfile = {
      ...career.profile,
      summaryBio: nextSummaryBio,
    };
    setCareer((prev) => ({
      ...prev,
      profile: nextProfile,
    }));
    if (user) {
      await ensureUserProfileDoc(user.uid, nextProfile);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Three-Zone Top Bar Contract */}
      <header className="bg-white border-b border-slate-200 no-print">
        <div className="max-w-[1280px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#graph"
            onClick={(e) => {
              e.preventDefault();
              setTab('graph');
            }}
            className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            Threadline
          </a>

          <nav className="flex items-center gap-6 overflow-x-auto" aria-label="Primary">
            {(
              [
                { id: 'graph', label: 'Career Graph' },
                { id: 'win', label: 'Quick Win' },
                { id: 'job', label: 'Target Job' },
                { id: 'resume', label: 'Resume Studio' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                onClick={() => {
                  if (item.id !== 'win') setGapContext(null);
                  setTab(item.id);
                }}
                className={`py-5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                  tab === item.id
                    ? 'border-blue-700 text-slate-900'
                    : 'border-transparent text-slate-600 hover:text-slate-900'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="shrink-0">
            {!authReady ? (
              <span className="text-xs text-slate-400">Loading…</span>
            ) : user ? (
              <button
                onClick={handleSignOut}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign out
              </button>
            ) : (
              <button
                onClick={handleSignIn}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 whitespace-nowrap shrink-0"
              >
                Sign in with Google
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-[1280px] mx-auto px-6 py-8 space-y-6">
        {/* Workspace Context Toolbar (kept below header per Top Bar Contract) */}
        <section className="bg-white border border-slate-200 rounded-xl px-6 py-4 flex flex-wrap items-center justify-between gap-4 no-print">
          <div className="space-y-0.5">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span>{user ? 'Synced to Cloud Graph' : 'Interactive Sample Mode'}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{career.roles.length} Roles</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{career.accomplishments.length} Accomplishments</span>
              {activeJob && matchResult && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-medium text-slate-700 tabular-nums">
                    {activeJob.organization} match: {matchResult.requiredCovered}/
                    {matchResult.requiredTotal} required
                  </span>
                </>
              )}
            </div>
            <div className="flex flex-wrap items-baseline gap-3">
              <h1 className="text-lg font-semibold text-slate-900">
                {career.profile.displayName}
              </h1>
              {career.profile.headline && (
                <span className="text-sm text-slate-600">{career.profile.headline}</span>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              onClick={() => setEditingProfile((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap"
            >
              <UserCheck className="w-3.5 h-3.5" />
              Edit Header
            </button>
            <button
              onClick={() => {
                setTab('graph');
                setEditingStory(true);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap"
            >
              Edit Overall Story
            </button>
            <button
              onClick={() => setIngestOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 whitespace-nowrap"
            >
              <FileUp className="w-3.5 h-3.5" />
              New Career Story
            </button>
            <button
              onClick={() => setScratchOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-800 bg-slate-100 rounded-lg hover:bg-slate-200 whitespace-nowrap"
            >
              <FilePlus2 className="w-3.5 h-3.5" />
              Start from Scratch
            </button>
            {!user && (
              <button
                onClick={() => {
                  setCareer(SAMPLE_CAREER_GRAPH);
                  setJobs([SAMPLE_JOB_GRAPH]);
                  setActiveJobId(SAMPLE_JOB_GRAPH.id);
                  setResumes([]);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-600 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset Demo
              </button>
            )}
          </div>
        </section>

        {editingProfile && (
          <form
            onSubmit={handleSaveProfileEdits}
            className="bg-white border border-slate-200 rounded-xl p-6 grid grid-cols-1 md:grid-cols-4 gap-4 no-print"
          >
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Full Name</label>
              <input
                type="text"
                value={career.profile.displayName}
                onChange={(e) =>
                  setCareer({
                    ...career,
                    profile: { ...career.profile, displayName: e.target.value },
                  })
                }
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Headline</label>
              <input
                type="text"
                value={career.profile.headline}
                onChange={(e) =>
                  setCareer({
                    ...career,
                    profile: { ...career.profile, headline: e.target.value },
                  })
                }
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Location</label>
              <input
                type="text"
                value={career.profile.location}
                onChange={(e) =>
                  setCareer({
                    ...career,
                    profile: { ...career.profile, location: e.target.value },
                  })
                }
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div className="flex items-end gap-2">
              <div className="flex-1">
                <label className="block text-xs font-medium text-slate-600 mb-1">Email</label>
                <input
                  type="email"
                  value={career.profile.email}
                  onChange={(e) =>
                    setCareer({
                      ...career,
                      profile: { ...career.profile, email: e.target.value },
                    })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </div>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 whitespace-nowrap"
              >
                Save
              </button>
            </div>
          </form>
        )}

        {syncError && (
          <div className="bg-red-50 border border-red-200 text-red-800 text-sm rounded-xl p-4 no-print">
            {syncError}
          </div>
        )}

        {workspaceLoading ? (
          <div className="bg-white border border-slate-200 rounded-xl p-12 text-center text-sm text-slate-500">
            Loading your Career Graph…
          </div>
        ) : (
          <>
            {tab === 'graph' && (
              <div className="space-y-6">
                <OverallStoryCard
                  career={career}
                  isEditing={editingStory}
                  onSetEditing={setEditingStory}
                  onSaveStory={handleSaveStory}
                />
                <CareerGraphView
                  career={career}
                  userId={activeUid}
                  activeJob={activeJob}
                  matchResult={matchResult}
                  highlightedAccId={highlightedAccId}
                  onClearHighlight={() => setHighlightedAccId(null)}
                  onAddRole={handleAddRole}
                  onAddAccomplishment={handleAddAccomplishment}
                  onUpdateAccomplishment={handleUpdateAccomplishment}
                  onDeleteAccomplishment={handleDeleteAccomplishment}
                  onLaunchGapInterview={handleLaunchGapInterview}
                  onOpenNewStory={() => setIngestOpen(true)}
                  onOpenQuickWin={() => setTab('win')}
                />
              </div>
            )}

            {tab === 'win' && (
              <QuickWinPanel
                career={career}
                userId={activeUid}
                gapContext={gapContext}
                onClearGapContext={() => setGapContext(null)}
                onWinAdded={handleWinAdded}
                onUpdateAccomplishment={handleUpdateAccomplishment}
              />
            )}

            {tab === 'job' && (
              <TargetJobPanel
                career={career}
                userId={activeUid}
                jobs={jobs}
                activeJob={activeJob}
                matchResult={matchResult}
                onSelectJob={(job) => setActiveJobId(job.id)}
                onSaveNewJob={handleSaveNewJob}
                onLaunchGapInterview={handleLaunchGapInterview}
                onProceedToResume={() => setTab('resume')}
              />
            )}

            {tab === 'resume' && (
              <ResumeStudioPanel
                career={career}
                activeJob={activeJob}
                matchResult={matchResult}
                savedResumes={resumes}
                onSaveResume={handleSaveResume}
                onInspectAccomplishment={handleInspectAccomplishment}
              />
            )}
          </>
        )}
      </main>

      <CareerIngestModal
        isOpen={ingestOpen}
        userId={activeUid}
        currentEmail={user?.email || career.profile.email}
        onClose={() => setIngestOpen(false)}
        onImportComplete={handleFullRebuild}
      />

      <StartScratchModal
        isOpen={scratchOpen}
        isSignedIn={Boolean(user)}
        hasExistingNodes={career.roles.length > 0 || career.accomplishments.length > 0}
        onClose={() => setScratchOpen(false)}
        onStartBlank={handleStartBlank}
      />
    </div>
  );
}
