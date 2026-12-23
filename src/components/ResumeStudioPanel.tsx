import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Download,
  FileText,
  Loader2,
  Printer,
  XCircle,
} from 'lucide-react';
import { formatResumePlainText } from '../shared/graphEngine';
import type {
  CareerGraph,
  GraphMatchResult,
  JobGraph,
  TailoredResume,
} from '../shared/types';

interface NarrativeArcOption {
  id: string;
  title: string;
  arcStatement: string;
  rationale: string;
  threadSkills: string[];
}

interface ResumeStudioPanelProps {
  career: CareerGraph;
  activeJob: JobGraph | null;
  matchResult: GraphMatchResult | null;
  savedResumes: TailoredResume[];
  onSaveResume: (resume: TailoredResume) => Promise<void>;
  onInspectAccomplishment: (accId: string) => void;
}

export function ResumeStudioPanel({
  career,
  activeJob,
  matchResult,
  savedResumes,
  onSaveResume,
  onInspectAccomplishment,
}: ResumeStudioPanelProps) {
  const [arcs, setArcs] = useState<NarrativeArcOption[]>([]);
  const [selectedArc, setSelectedArc] = useState<NarrativeArcOption | null>(null);
  const [customArc, setCustomArc] = useState('');
  const [includeCoverLetter, setIncludeCoverLetter] = useState(true);
  const [loadingArcs, setLoadingArcs] = useState(false);
  const [loadingResume, setLoadingResume] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'formatted' | 'ats' | 'cover'>('formatted');
  const [copied, setCopied] = useState(false);

  const currentResume =
    savedResumes.find((r) => r.jobId === activeJob?.id) ?? null;

  useEffect(() => {
    setArcs([]);
    setSelectedArc(null);
    setCustomArc('');
    setError(null);
  }, [activeJob?.id]);

  if (!activeJob || !matchResult) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-12 text-center space-y-2">
        <h3 className="text-lg font-semibold text-slate-900">No Target Job Selected</h3>
        <p className="text-sm text-slate-600 max-w-md mx-auto">
          Select or paste a job description in Target Job first so the graph can select evidence and propose narrative arcs.
        </p>
      </div>
    );
  }

  async function handleProposeArcs() {
    if (!activeJob) return;
    setError(null);
    setLoadingArcs(true);
    try {
      const res = await fetch('/api/resume/arcs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ career, job: activeJob }),
      });
      const data = (await res.json()) as { arcs?: NarrativeArcOption[]; error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'Could not propose narrative arcs.');
      }
      const list = data.arcs ?? [];
      setArcs(list);
      if (list[0]) {
        setSelectedArc(list[0]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to analyze narrative arcs.');
    } finally {
      setLoadingArcs(false);
    }
  }

  async function handleGenerateResume() {
    if (!activeJob) return;
    const arcText = customArc.trim() || selectedArc?.arcStatement;
    if (!arcText) {
      setError('Select or write a narrative arc first.');
      return;
    }

    setError(null);
    setLoadingResume(true);
    try {
      const res = await fetch('/api/resume/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          career,
          job: activeJob,
          narrativeArc: arcText,
          arcRationale: selectedArc?.rationale ?? 'Custom candidate narrative arc',
          includeCoverLetter,
        }),
      });
      const data = (await res.json()) as TailoredResume & { error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'Could not generate resume.');
      }
      await onSaveResume(data);
      setViewMode('formatted');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Resume generation failed.');
    } finally {
      setLoadingResume(false);
    }
  }

  const plainText = currentResume
    ? formatResumePlainText(career.profile, currentResume)
    : '';

  async function handleCopyPlainText() {
    if (!plainText) return;
    await navigator.clipboard.writeText(plainText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  function handleDownloadTxt() {
    if (!plainText || !activeJob) return;
    const blob = new Blob([plainText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${career.profile.displayName.replace(/\s+/g, '_')}_${activeJob.organization.replace(/\s+/g, '_')}_ATS.txt`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      {/* Step 1: Narrative Arc Selection */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5 no-print">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs text-slate-500">
              Target: {activeJob.title} · {activeJob.organization}
            </p>
            <h2 className="text-xl font-semibold text-slate-900 mt-0.5">
              01. Choose Your Narrative Arc
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Your graph has {matchResult.storyThreads.length} cross-role skill threads. Pick one cohesive story arc so every role builds toward {activeJob.title}.
            </p>
          </div>
          <button
            onClick={handleProposeArcs}
            disabled={loadingArcs}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap"
          >
            {loadingArcs && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            {arcs.length > 0 ? 'Refresh Arc Options' : 'Propose Arcs from Graph'}
          </button>
        </div>

        {/* Cross-role threads surfaced directly from graph */}
        {matchResult.storyThreads.length > 0 && (
          <div className="pt-2 border-t border-slate-100">
            <p className="text-xs font-medium text-slate-500 mb-2">
              Detected Cross-Role Story Threads
            </p>
            <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-slate-700">
              {matchResult.storyThreads.slice(0, 6).map((thread) => (
                <span key={thread.skillId}>
                  <span className="font-medium text-slate-900">{thread.skillName}</span>{' '}
                  <span className="text-slate-500 tabular-nums">
                    ({thread.roleIds.length} roles · {thread.accomplishmentIds.length} wins)
                  </span>
                </span>
              ))}
            </div>
          </div>
        )}

        {arcs.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {arcs.map((arc) => {
              const isSelected = selectedArc?.id === arc.id && !customArc.trim();
              return (
                <button
                  key={arc.id}
                  onClick={() => {
                    setCustomArc('');
                    setSelectedArc(arc);
                  }}
                  className={`text-left p-4 rounded-xl border transition-colors space-y-2 ${
                    isSelected
                      ? 'border-blue-700 bg-blue-50/60'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <p className="text-xs font-semibold text-blue-700">{arc.title}</p>
                  <p className="text-sm font-medium text-slate-900">{arc.arcStatement}</p>
                  <p className="text-xs text-slate-600 leading-relaxed">{arc.rationale}</p>
                </button>
              );
            })}
          </div>
        )}

        <div className="space-y-2 pt-2 border-t border-slate-100">
          <label className="block text-xs font-medium text-slate-700">
            Or write / refine your own 1-sentence Narrative Arc
          </label>
          <input
            type="text"
            value={customArc}
            onChange={(e) => setCustomArc(e.target.value)}
            placeholder={
              selectedArc?.arcStatement ||
              'e.g., Systems engineer who learned to align cross-functional teams and now delivers multi-quarter cloud platform programs.'
            }
            className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
          />
        </div>

        {error && (
          <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg p-3">
            {error}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-4">
          <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={includeCoverLetter}
              onChange={(e) => setIncludeCoverLetter(e.target.checked)}
              className="rounded border-slate-300 text-blue-700 focus:ring-blue-600"
            />
            Also draft grounded Cover Letter using {activeJob.organization}&rsquo;s mission &amp; values
          </label>

          <button
            onClick={handleGenerateResume}
            disabled={loadingResume || (!selectedArc && !customArc.trim())}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-50 whitespace-nowrap"
          >
            {loadingResume && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            {loadingResume ? 'Writing 1-Page ATS Resume…' : 'Generate Tailored Resume'}
          </button>
        </div>
      </div>

      {/* Step 2: Generated Resume + Acceptance Criteria Gate (#17) */}
      {currentResume && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Acceptance Checks & Traceability Controls */}
          <div className="lg:col-span-4 space-y-4 no-print">
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  02. Acceptance Criteria
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Automated verification before export
                </p>
              </div>

              <div className="space-y-2.5 text-sm">
                {[
                  {
                    label: 'Parses cleanly (ATS single-column)',
                    ok: currentResume.acceptanceChecks.parsesCleanly,
                  },
                  {
                    label: `Covers provable required skills (${currentResume.acceptanceChecks.details.provableRequiredCovered}/${currentResume.acceptanceChecks.details.provableRequiredTotal})`,
                    ok: currentResume.acceptanceChecks.coversProvable,
                  },
                  {
                    label: '100% traceable (zero invented numbers)',
                    ok: currentResume.acceptanceChecks.traceable,
                  },
                  {
                    label: 'Unified under one narrative arc',
                    ok: currentResume.acceptanceChecks.oneArc,
                  },
                  {
                    label: `Fits one page (${currentResume.acceptanceChecks.details.estimatedWordCount} words · ${currentResume.acceptanceChecks.details.plainTextLineCount} lines)`,
                    ok: currentResume.acceptanceChecks.onePage,
                  },
                ].map((check) => (
                  <div key={check.label} className="flex items-start gap-2.5">
                    {check.ok ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                    ) : (
                      <XCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    )}
                    <span className="text-slate-800 text-xs leading-relaxed tabular-nums">
                      {check.label}
                    </span>
                  </div>
                ))}
              </div>

              {currentResume.acceptanceChecks.details.inventedNumbers.length > 0 && (
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900 space-y-1">
                  <p className="font-semibold">Numbers needing verification:</p>
                  <ul className="list-disc pl-4 space-y-0.5">
                    {currentResume.acceptanceChecks.details.inventedNumbers.map((n, i) => (
                      <li key={i}>{n}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="pt-3 border-t border-slate-100 space-y-2">
                <button
                  onClick={() => window.print()}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Print / Save 1-Page PDF
                </button>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={handleCopyPlainText}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    {copied ? 'Copied!' : 'Copy ATS Text'}
                  </button>
                  <button
                    onClick={handleDownloadTxt}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download .txt
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Right: Document Sheet */}
          <div className="lg:col-span-8 space-y-4">
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit no-print">
              <button
                onClick={() => setViewMode('formatted')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  viewMode === 'formatted'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                1-Page Resume
              </button>
              <button
                onClick={() => setViewMode('ats')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  viewMode === 'ats'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                ATS Plain-Text Parse
              </button>
              {currentResume.coverLetter && (
                <button
                  onClick={() => setViewMode('cover')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    viewMode === 'cover'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Cover Letter
                </button>
              )}
            </div>

            {viewMode === 'formatted' && (
              <article className="print-sheet bg-white border border-slate-200 rounded-xl p-8 sm:p-10 space-y-5 text-slate-900">
                <header className="border-b border-slate-200 pb-4">
                  <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                    {career.profile.displayName}
                  </h1>
                  <p className="text-xs text-slate-600 mt-1">
                    {[career.profile.headline, career.profile.location, career.profile.email]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                </header>

                <section className="space-y-1.5">
                  <h2 className="text-xs font-bold tracking-wider text-slate-500 uppercase">
                    Summary
                  </h2>
                  <p className="text-[13.5px] leading-relaxed text-slate-800">
                    {currentResume.summary}
                  </p>
                </section>

                <section className="space-y-4">
                  <h2 className="text-xs font-bold tracking-wider text-slate-500 uppercase">
                    Experience
                  </h2>
                  {currentResume.experience.map((role) => (
                    <div key={role.roleId} className="space-y-1.5">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <h3 className="text-sm font-semibold text-slate-900">
                          {role.title} — {role.organization}
                        </h3>
                        <span className="text-xs font-mono text-slate-500 tabular-nums">
                          {role.timeframe}
                        </span>
                      </div>
                      <ul className="space-y-1.5 pl-4 list-disc">
                        {role.bullets.map((bullet, idx) => (
                          <li
                            key={`${role.roleId}-${idx}`}
                            className="text-[13.5px] leading-relaxed text-slate-800 group"
                          >
                            <span>{bullet.text}</span>{' '}
                            <button
                              onClick={() => onInspectAccomplishment(bullet.sourceAccomplishmentId)}
                              title="Trace bullet back to Accomplishment node in Career Graph"
                              className="no-print text-[11px] font-mono text-blue-700 opacity-70 group-hover:opacity-100 hover:underline ml-1"
                            >
                              [Trace]
                            </button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </section>

                {currentResume.skillsGroups.length > 0 && (
                  <section className="space-y-1.5">
                    <h2 className="text-xs font-bold tracking-wider text-slate-500 uppercase">
                      Skills
                    </h2>
                    <div className="space-y-1 text-[13px] text-slate-800">
                      {currentResume.skillsGroups.map((grp) => (
                        <p key={grp.label}>
                          <span className="font-semibold text-slate-900">{grp.label}:</span>{' '}
                          {grp.items.join(', ')}
                        </p>
                      ))}
                    </div>
                  </section>
                )}

                {currentResume.educationLines.length > 0 && (
                  <section className="space-y-1">
                    <h2 className="text-xs font-bold tracking-wider text-slate-500 uppercase">
                      Education
                    </h2>
                    {currentResume.educationLines.map((line, i) => (
                      <p key={i} className="text-[13px] text-slate-800">
                        {line}
                      </p>
                    ))}
                  </section>
                )}
              </article>
            )}

            {viewMode === 'ats' && (
              <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <FileText className="w-4 h-4" />
                  <span>Exact single-column plain-text extraction seen by ATS parsers</span>
                </div>
                <pre className="text-xs font-mono text-slate-800 bg-slate-50 p-4 rounded-lg border border-slate-200 whitespace-pre-wrap leading-relaxed overflow-x-auto">
                  {plainText}
                </pre>
              </div>
            )}

            {viewMode === 'cover' && currentResume.coverLetter && (
              <article className="print-sheet bg-white border border-slate-200 rounded-xl p-8 sm:p-10 space-y-4">
                <header className="border-b border-slate-200 pb-4">
                  <h2 className="text-lg font-semibold text-slate-900">
                    Cover Letter — {activeJob.title} at {activeJob.organization}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Grounded in your Narrative Arc and {activeJob.organization}&rsquo;s mission
                  </p>
                </header>
                <div className="text-[14px] leading-relaxed text-slate-800 whitespace-pre-line">
                  {currentResume.coverLetter}
                </div>
              </article>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
