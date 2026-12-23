import { useState } from 'react';
import { ArrowRight, CheckCircle2, HelpCircle, Loader2, Plus } from 'lucide-react';
import { makeSafeId } from '../lib/careerStore';
import { SKILL_BY_ID } from '../shared/skills';
import type {
  Accomplishment,
  CareerGraph,
  CareerRole,
  JobRequirement,
  QuickWinResult,
} from '../shared/types';

interface QuickWinPanelProps {
  career: CareerGraph;
  userId: string;
  gapContext: JobRequirement | null;
  onClearGapContext: () => void;
  onWinAdded: (newRoles: CareerRole[], newAccs: Accomplishment[]) => Promise<void>;
  onUpdateAccomplishment: (acc: Accomplishment) => Promise<void>;
}

export function QuickWinPanel({
  career,
  userId,
  gapContext,
  onClearGapContext,
  onWinAdded,
  onUpdateAccomplishment,
}: QuickWinPanelProps) {
  const [winText, setWinText] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastResult, setLastResult] = useState<{
    result: QuickWinResult;
    savedAccs: Accomplishment[];
  } | null>(null);
  const [followUpMetric, setFollowUpMetric] = useState('');
  const [metricSaved, setMetricSaved] = useState(false);

  const gapSkillName = gapContext
    ? SKILL_BY_ID[gapContext.skillId]?.name ?? gapContext.skillId
    : null;

  async function handleSubmitWin() {
    setError(null);
    setMetricSaved(false);
    setFollowUpMetric('');
    setLoading(true);
    try {
      const res = await fetch('/api/career/quick-win', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          winText,
          career,
          gapSkillContext: gapContext
            ? {
                skillId: gapContext.skillId,
                skillName: gapSkillName,
                jobPhrase: gapContext.jobPhrase,
              }
            : undefined,
        }),
      });
      const data = (await res.json()) as QuickWinResult & { error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'Could not extract win.');
      }

      const newRoles: CareerRole[] = [];
      const newAccs: Accomplishment[] = [];

      for (const item of data.accomplishments ?? []) {
        let roleId = item.targetRoleId;
        if (roleId === 'new') {
          const createdRoleId = makeSafeId('role');
          const nr = item.newRole;
          newRoles.push({
            id: createdRoleId,
            userId,
            title: nr?.title || 'Role',
            organization: nr?.organization || 'Organization',
            clientOrganization: '',
            domain: nr?.domain || '',
            start: nr?.start || '',
            end: nr?.end || 'Present',
            summary: '',
          });
          roleId = createdRoleId;
        }
        newAccs.push({
          id: makeSafeId('acc'),
          userId,
          roleId,
          what: item.what,
          how: item.how ?? '',
          outcome: item.outcome ?? '',
          ownershipVerb: item.ownershipVerb,
          skills: item.skills ?? [],
          tools: item.tools ?? [],
          missingMetrics: item.missingMetrics ?? [],
          notes: item.notes ?? [],
          rawText: winText.trim(),
        });
      }

      await onWinAdded(newRoles, newAccs);
      setLastResult({ result: data, savedAccs: newAccs });
      setWinText('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to capture win.');
    } finally {
      setLoading(false);
    }
  }

  async function handleSaveFollowUpOutcome() {
    if (!lastResult || lastResult.savedAccs.length === 0 || !followUpMetric.trim()) return;
    const target = lastResult.savedAccs[0];
    const updated: Accomplishment = {
      ...target,
      outcome: followUpMetric.trim(),
      missingMetrics: [],
    };
    await onUpdateAccomplishment(updated);
    setLastResult({
      ...lastResult,
      savedAccs: [updated, ...lastResult.savedAccs.slice(1)],
    });
    setMetricSaved(true);
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold text-slate-900">
              {gapContext ? `Gap Interview: ${gapSkillName}` : 'Capture Any Win in Plain Words'}
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              {gapContext
                ? `The target job asks for "${gapContext.jobPhrase}". Think back across any project, role, or informal initiative—have you done work related to ${gapSkillName}?`
                : 'Log wins anytime—big or small—without formatting resume bullets. Each win is extracted into XYZ form and added directly to your Career Graph.'}
            </p>
          </div>
          {gapContext && (
            <button
              onClick={onClearGapContext}
              className="px-3 py-1.5 text-xs font-medium text-slate-600 bg-slate-100 rounded-lg hover:bg-slate-200 whitespace-nowrap"
            >
              Exit Gap Interview
            </button>
          )}
        </div>

        <textarea
          rows={4}
          value={winText}
          onChange={(e) => setWinText(e.target.value)}
          placeholder={
            gapContext
              ? `Example: At Cascade Telemetry, I reviewed our AWS RDS and Kafka cluster spend with SRE and trimmed idle staging nodes, saving roughly 18% on monthly infra bills...`
              : 'Example: Last week I ran a cross-team triage with support and payments engineers to trace a checkout timeout bug, and we cut failed checkouts from 4% down to 0.3%...'
          }
          className="w-full px-4 py-3 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
        />

        {error && (
          <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg p-3">
            {error}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-4">
          <p className="text-xs text-slate-500">
            Adds to your existing {career.roles.length} roles and {career.accomplishments.length} accomplishments without overwriting.
          </p>
          <button
            onClick={handleSubmitWin}
            disabled={loading || winText.trim().length < 8}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-50 whitespace-nowrap"
          >
            {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
            {loading ? 'Extracting XYZ & Linking Skills…' : 'Add Win to Career Graph'}
          </button>
        </div>
      </div>

      {lastResult && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Added to your Career Graph
              </h3>
              <p className="text-sm text-slate-600 mt-1">{lastResult.result.insights.summary}</p>
            </div>
          </div>

          {/* Story Insights */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
            <div>
              <p className="text-xs font-medium text-slate-500">Skills Strengthened</p>
              <p className="text-sm text-slate-900 mt-1">
                {lastResult.result.insights.strengthenedSkills.join(' · ') || 'Mapped to graph'}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500">Story Threads Supported</p>
              <p className="text-sm text-slate-900 mt-1">
                {lastResult.result.insights.supportedThreads.join(' · ') || 'New thread started'}
              </p>
            </div>
          </div>

          {/* Extracted XYZ Preview */}
          <div className="space-y-3 pt-2 border-t border-slate-100">
            {lastResult.savedAccs.map((acc) => {
              const role = career.roles.find((r) => r.id === acc.roleId);
              return (
                <div key={acc.id} className="p-4 bg-slate-50 rounded-lg border border-slate-200 space-y-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="font-medium text-slate-900">
                      {role ? `${role.title} @ ${role.organization}` : 'New Role'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>Ownership: {acc.ownershipVerb}</span>
                  </div>
                  <p className="text-sm text-slate-900">
                    <span className="font-medium">What:</span> {acc.what}
                  </p>
                  {acc.how && (
                    <p className="text-sm text-slate-700">
                      <span className="font-medium">How:</span> {acc.how}
                    </p>
                  )}
                  <p className="text-sm text-slate-700">
                    <span className="font-medium">Outcome:</span>{' '}
                    {acc.outcome || 'Not specified yet'}
                  </p>
                </div>
              );
            })}
          </div>

          {/* One short follow-up when metric is missing (#18) */}
          {lastResult.result.followUpQuestion && !metricSaved && (
            <div className="p-4 bg-amber-50 border border-amber-200 rounded-lg space-y-3">
              <div className="flex items-start gap-2">
                <HelpCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-semibold text-amber-900">Quick follow-up (optional)</p>
                  <p className="text-sm text-amber-900 mt-0.5">
                    {lastResult.result.followUpQuestion}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={followUpMetric}
                  onChange={(e) => setFollowUpMetric(e.target.value)}
                  placeholder="Type the concrete outcome or scale if you remember it..."
                  className="flex-1 min-w-[240px] px-3 py-2 text-sm bg-white border border-amber-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
                <button
                  onClick={handleSaveFollowUpOutcome}
                  disabled={!followUpMetric.trim()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-50"
                >
                  Save Outcome
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {metricSaved && (
            <p className="text-xs font-medium text-emerald-700">
              Outcome updated on the Accomplishment node.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
