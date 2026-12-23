import { useState } from 'react';
import { FileEdit, Loader2, Trash2, X } from 'lucide-react';

interface StartScratchModalProps {
  isOpen: boolean;
  isSignedIn: boolean;
  hasExistingNodes: boolean;
  onClose: () => void;
  onStartBlank: (openStoryWriterAfter: boolean) => Promise<void>;
}

export function StartScratchModal({
  isOpen,
  isSignedIn,
  hasExistingNodes,
  onClose,
  onStartBlank,
}: StartScratchModalProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  async function handleConfirm(openStoryWriterAfter: boolean) {
    setError(null);
    setLoading(true);
    try {
      await onStartBlank(openStoryWriterAfter);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not clear career graph.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-6 space-y-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Start a Career Graph from Scratch
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              {hasExistingNodes
                ? `This clears your current roles, accomplishments, and overall story${isSignedIn ? ' in your cloud workspace' : ''} so you can build your own career story from a clean slate.`
                : 'Choose how you want to begin building your new Career Graph.'}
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

        {error && (
          <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg p-3">
            {error}
          </p>
        )}

        <div className="space-y-2.5 pt-1">
          <button
            onClick={() => handleConfirm(true)}
            disabled={loading}
            className="w-full flex items-center justify-between gap-4 p-4 text-left bg-blue-50/70 border border-blue-200 rounded-xl hover:bg-blue-50 transition-colors disabled:opacity-50"
          >
            <div>
              <p className="text-sm font-semibold text-slate-900">
                Clear &amp; Write a New Career Story
              </p>
              <p className="text-xs text-slate-600 mt-0.5">
                Start with a blank graph and immediately tell your story in plain words or paste a resume.
              </p>
            </div>
            {loading ? (
              <Loader2 className="w-4 h-4 text-blue-700 animate-spin shrink-0" />
            ) : (
              <FileEdit className="w-4 h-4 text-blue-700 shrink-0" />
            )}
          </button>

          <button
            onClick={() => handleConfirm(false)}
            disabled={loading}
            className="w-full flex items-center justify-between gap-4 p-4 text-left bg-white border border-slate-200 rounded-xl hover:bg-slate-50 transition-colors disabled:opacity-50"
          >
            <div>
              <p className="text-sm font-semibold text-slate-900">
                Start with Empty Canvas (Add Roles Manually)
              </p>
              <p className="text-xs text-slate-600 mt-0.5">
                Clear everything to 0 nodes and add roles, XYZ accomplishments, and wins one by one.
              </p>
            </div>
            <Trash2 className="w-4 h-4 text-slate-500 shrink-0" />
          </button>
        </div>

        <div className="flex justify-end pt-2">
          <button
            onClick={onClose}
            disabled={loading}
            className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
