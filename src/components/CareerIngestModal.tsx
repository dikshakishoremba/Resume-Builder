import { useState } from 'react';
import { Loader2, X } from 'lucide-react';
import { makeSafeId } from '../lib/careerStore';
import type {
  Accomplishment,
  CareerGraph,
  CareerRole,
  Education,
  ExtractedCareerPayload,
} from '../shared/types';

interface CareerIngestModalProps {
  isOpen: boolean;
  userId: string;
  currentEmail: string;
  onClose: () => void;
  onImportComplete: (career: CareerGraph) => Promise<void>;
}

export function CareerIngestModal({
  isOpen,
  userId,
  currentEmail,
  onClose,
  onImportComplete,
}: CareerIngestModalProps) {
  const [rawText, setRawText] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  async function handleExtract() {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/career/extract', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rawText }),
      });
      const data = (await res.json()) as ExtractedCareerPayload & { error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'Extraction failed.');
      }

      const tempToRealRoleId = new Map<string, string>();
      const roles: CareerRole[] = (data.roles ?? []).map((r, idx) => {
        const id = makeSafeId(`role_${idx}`);
        tempToRealRoleId.set(r.tempId, id);
        return {
          id,
          userId,
          title: r.title,
          organization: r.organization,
          clientOrganization: r.clientOrganization ?? '',
          domain: r.domain ?? '',
          start: r.start ?? '',
          end: r.end ?? '',
          summary: r.summary ?? '',
        };
      });

      if (roles.length === 0) {
        const fallbackId = makeSafeId('role');
        roles.push({
          id: fallbackId,
          userId,
          title: 'Experience',
          organization: 'General',
          clientOrganization: '',
          domain: '',
          start: '',
          end: 'Present',
          summary: '',
        });
      }

      const accomplishments: Accomplishment[] = (data.accomplishments ?? []).map((a, idx) => ({
        id: makeSafeId(`acc_${idx}`),
        userId,
        roleId: tempToRealRoleId.get(a.roleTempId) ?? roles[0].id,
        what: a.what,
        how: a.how ?? '',
        outcome: a.outcome ?? '',
        ownershipVerb: a.ownershipVerb,
        skills: a.skills ?? [],
        tools: a.tools ?? [],
        missingMetrics: a.missingMetrics ?? [],
        notes: a.notes ?? [],
        rawText: a.rawText || a.what,
      }));

      const education: Education[] = (data.education ?? []).map((e, idx) => ({
        id: makeSafeId(`edu_${idx}`),
        userId,
        institution: e.institution,
        degree: e.degree ?? '',
        field: e.field ?? '',
        start: e.start ?? '',
        end: e.end ?? '',
      }));

      const nextCareer: CareerGraph = {
        profile: {
          uid: userId,
          displayName: data.profile?.displayName || 'Career Builder User',
          email: currentEmail,
          headline: data.profile?.headline || '',
          location: data.profile?.location || '',
          summaryBio: data.profile?.summaryBio || '',
        },
        roles,
        accomplishments,
        education,
      };

      await onImportComplete(nextCareer);
      setRawText('');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to extract career graph.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-xl max-w-2xl w-full p-6 space-y-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Add a New Career Story
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Write your career story from scratch in plain words, or paste an existing resume or LinkedIn summary. We extract Roles, XYZ Accomplishments, Education, and your Overall Narrative without inventing numbers.
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <textarea
          rows={10}
          value={rawText}
          onChange={(e) => setRawText(e.target.value)}
          placeholder="Example: I'm Priya Nair in Austin, TX. From 2021 to 2024 I worked as a Product Manager at FinLedger where I led the launch of automated invoice reconciliation with 3 engineers..."
          className="w-full px-3.5 py-3 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
        />

        {error && (
          <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg p-3">
            {error}
          </p>
        )}

        <div className="flex items-center justify-between gap-4 pt-2">
          <p className="text-xs text-slate-500">
            This replaces your current Career Graph roles and accomplishments. To add a single win instead, use Quick Win.
          </p>
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              onClick={handleExtract}
              disabled={loading || rawText.trim().length < 20}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-50"
            >
              {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {loading ? 'Extracting Graph…' : 'Extract & Save Graph'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
