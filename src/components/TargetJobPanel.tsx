import { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  HelpCircle,
  Loader2,
  Plus,
} from 'lucide-react';
import { makeSafeId } from '../lib/careerStore';
import type {
  CareerGraph,
  GraphMatchResult,
  JobGraph,
  JobRequirement,
} from '../shared/types';

interface TargetJobPanelProps {
  career: CareerGraph;
  userId: string;
  jobs: JobGraph[];
  activeJob: JobGraph | null;
  matchResult: GraphMatchResult | null;
  onSelectJob: (job: JobGraph) => void;
  onSaveNewJob: (job: JobGraph) => Promise<void>;
  onLaunchGapInterview: (req: JobRequirement) => void;
  onProceedToResume: () => void;
}

export function TargetJobPanel({
  userId,
  jobs,
  activeJob,
  matchResult,
  onSelectJob,
  onSaveNewJob,
  onLaunchGapInterview,
  onProceedToResume,
}: TargetJobPanelProps) {
  const [showNewForm, setShowNewForm] = useState(jobs.length === 0);
  const [rawDescription, setRawDescription] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleExtractJob() {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/job/extract', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rawDescription }),
      });
      const data = (await res.json()) as {
        title: string;
        organization: string;
        organizationMission: string;
        organizationIndustry: string;
        organizationValues: string[];
        requirements: JobRequirement[];
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || 'Could not extract job description.');
      }

      const newJob: JobGraph = {
        id: makeSafeId('job'),
        userId,
        title: data.title || 'Target Role',
        organization: data.organization || 'Target Organization',
        organizationMission: data.organizationMission ?? '',
        organizationIndustry: data.organizationIndustry ?? '',
        organizationValues: data.organizationValues ?? [],
        rawDescription: rawDescription.trim(),
        requirements: data.requirements ?? [],
      };
      await onSaveNewJob(newJob);
      setRawDescription('');
      setShowNewForm(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to parse job description.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Job Selector + New Job Trigger */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          {jobs.map((job) => (
            <button
              key={job.id}
              onClick={() => {
                setShowNewForm(false);
                onSelectJob(job);
              }}
              className={`px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                activeJob?.id === job.id && !showNewForm
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {job.title} · {job.organization}
            </button>
          ))}
        </div>

        <button
          onClick={() => setShowNewForm((v) => !v)}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 whitespace-nowrap"
        >
          <Plus className="w-3.5 h-3.5" />
          {showNewForm ? 'Back to Active Job' : 'Paste New Job Description'}
        </button>
      </div>

      {showNewForm && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Extract Target Job Graph
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Paste the full job posting. We map Required and Preferred skills onto the same 34-skill taxonomy as your Career Graph, save company mission/values for your cover letter, and omit compensation boilerplate.
            </p>
          </div>
          <textarea
            rows={10}
            value={rawDescription}
            onChange={(e) => setRawDescription(e.target.value)}
            placeholder="Paste job title, responsibilities, required/preferred qualifications, and company overview..."
            className="w-full px-4 py-3 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
          />
          {error && (
            <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg p-3">
              {error}
            </p>
          )}
          <div className="flex justify-end gap-2">
            {activeJob && (
              <button
                onClick={() => setShowNewForm(false)}
                className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
              >
                Cancel
              </button>
            )}
            <button
              onClick={handleExtractJob}
              disabled={loading || rawDescription.trim().length < 30}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-50"
            >
              {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {loading ? 'Mapping Job Requirements…' : 'Build Job Graph & Match'}
            </button>
          </div>
        </div>
      )}

      {!showNewForm && activeJob && matchResult && (
        <div className="space-y-6">
          {/* Job Header & Coverage Summary */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-1 max-w-2xl">
                <p className="text-xs text-slate-500">
                  {activeJob.organization}
                  {activeJob.organizationIndustry ? ` · ${activeJob.organizationIndustry}` : ''}
                </p>
                <h2 className="text-xl font-semibold text-slate-900">{activeJob.title}</h2>
                {activeJob.organizationMission && (
                  <p className="text-sm text-slate-600 leading-relaxed pt-1">
                    Mission: {activeJob.organizationMission}
                  </p>
                )}
                {activeJob.organizationValues.length > 0 && (
                  <p className="text-xs text-slate-500 pt-1">
                    Values: {activeJob.organizationValues.join(' · ')}
                  </p>
                )}
              </div>

              <button
                onClick={onProceedToResume}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 whitespace-nowrap shrink-0"
              >
                Open in Resume Studio
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Real Graph Coverage Numbers (zero hallucinated scores) */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-slate-100">
              <div>
                <p className="text-xs text-slate-500">Required Skills Proven</p>
                <p className="text-2xl font-semibold text-slate-900 tabular-nums mt-0.5">
                  {matchResult.requiredCovered} / {matchResult.requiredTotal}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Preferred Skills Proven</p>
                <p className="text-2xl font-semibold text-slate-900 tabular-nums mt-0.5">
                  {matchResult.preferredCovered} / {matchResult.preferredTotal}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Unproven Gaps</p>
                <p className="text-2xl font-semibold text-red-700 tabular-nums mt-0.5">
                  {matchResult.gaps.length}
                </p>
              </div>
            </div>
          </div>

          {/* Requirement-by-Requirement Path Traversal Table */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Graph Path Evidence & Gaps
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Path query: Job Requirement → Canonical Skill ← Accomplishment ← Role
                </p>
              </div>
            </div>

            <div className="divide-y divide-slate-200">
              {matchResult.coverageByRequirement.map((item) => (
                <div key={item.requirement.skillId} className="p-6 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        {item.covered ? (
                          <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Proven
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 font-medium text-red-700">
                            <AlertTriangle className="w-3.5 h-3.5" />
                            Gap
                          </span>
                        )}
                        <span aria-hidden="true">·</span>
                        <span className="font-mono text-slate-600 uppercase">
                          {item.requirement.priority}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-medium text-slate-900">{item.skillName}</span>
                      </div>
                      <p className="text-sm font-medium text-slate-900">
                        JD wording: &ldquo;{item.requirement.jobPhrase}&rdquo;
                      </p>
                    </div>

                    {!item.covered && (
                      <button
                        onClick={() => onLaunchGapInterview(item.requirement)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 whitespace-nowrap shrink-0"
                      >
                        <HelpCircle className="w-3.5 h-3.5" />
                        Run Gap Interview
                      </button>
                    )}
                  </div>

                  {item.covered && (
                    <div className="space-y-2 pl-0 sm:pl-5">
                      {item.matchingAccomplishments.map((match) => {
                        const rel = match.matchedRequirements.find(
                          (mr) => mr.skillId === item.requirement.skillId
                        );
                        return (
                          <div
                            key={`${item.requirement.skillId}-${match.accomplishment.id}`}
                            className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-sm space-y-1"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                              <span>
                                {match.role.title} @ {match.role.organization} ({match.role.start} –{' '}
                                {match.role.end})
                              </span>
                              <span className="font-mono tabular-nums">
                                {rel?.weight === 2 ? 'Direct proof 2x' : 'Supporting 1x'} · Total score{' '}
                                {match.score}
                              </span>
                            </div>
                            <p className="text-slate-900">{match.accomplishment.what}</p>
                            {match.accomplishment.outcome && (
                              <p className="text-xs text-emerald-800">
                                Outcome: {match.accomplishment.outcome}
                              </p>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
