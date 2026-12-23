import { useEffect, useState } from 'react';
import { Check, Edit3, Loader2, RefreshCw } from 'lucide-react';
import type { CareerGraph } from '../shared/types';

interface OverallStoryCardProps {
  career: CareerGraph;
  isEditing: boolean;
  onSetEditing: (editing: boolean) => void;
  onSaveStory: (nextSummaryBio: string) => Promise<void>;
}

export function OverallStoryCard({
  career,
  isEditing,
  onSetEditing,
  onSaveStory,
}: OverallStoryCardProps) {
  const [draft, setDraft] = useState(career.profile.summaryBio);
  const [saving, setSaving] = useState(false);
  const [drafting, setDrafting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setDraft(career.profile.summaryBio);
  }, [career.profile.summaryBio]);

  async function handleDraftFromGraph() {
    setError(null);
    setDrafting(true);
    try {
      const res = await fetch('/api/career/story', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ career }),
      });
      const data = (await res.json()) as { summaryBio?: string; error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'Could not draft career story.');
      }
      if (data.summaryBio) {
        setDraft(data.summaryBio);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to draft story from graph.');
    } finally {
      setDrafting(false);
    }
  }

  async function handleSave() {
    setError(null);
    setSaving(true);
    try {
      await onSaveStory(draft.trim().slice(0, 1500));
      onSetEditing(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save overall story.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-3 no-print">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs text-slate-500">
            Overall Career Story · Shapes narrative arcs and resume summaries
          </p>
          <h2 className="text-base font-semibold text-slate-900 mt-0.5">
            Your Career Narrative
          </h2>
        </div>

        {!isEditing && (
          <button
            onClick={() => {
              setDraft(career.profile.summaryBio);
              setError(null);
              onSetEditing(true);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap"
          >
            <Edit3 className="w-3.5 h-3.5" />
            Edit Story
          </button>
        )}
      </div>

      {isEditing ? (
        <div className="space-y-3">
          <textarea
            rows={4}
            maxLength={1500}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Describe the overarching arc of your career in plain words—where you started, the threads you've built across roles, and where you're heading next..."
            className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
          />

          {error && (
            <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-2.5">
              {error}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleDraftFromGraph}
                disabled={drafting || career.roles.length === 0}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 disabled:opacity-50 whitespace-nowrap"
              >
                {drafting ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="w-3.5 h-3.5" />
                )}
                {drafting ? 'Drafting from Graph…' : 'Draft from Graph'}
              </button>
              <span className="text-xs text-slate-400 font-mono tabular-nums">
                {draft.length} / 1500
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setDraft(career.profile.summaryBio);
                  setError(null);
                  onSetEditing(false);
                }}
                className="px-3.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSave}
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-50"
              >
                {saving ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Check className="w-3.5 h-3.5" />
                )}
                {saving ? 'Saving…' : 'Save Story'}
              </button>
            </div>
          </div>
        </div>
      ) : (
        <p className="text-sm text-slate-700 leading-relaxed max-w-4xl">
          {career.profile.summaryBio ||
            'No overall career story added yet. Click Edit Story to write your career narrative or draft one from your graph.'}
        </p>
      )}
    </section>
  );
}
