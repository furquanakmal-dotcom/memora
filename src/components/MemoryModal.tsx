import { useEffect, useState } from 'react';
import { Pin, X } from 'lucide-react';
import type { Memory, MemoryCategory } from '../types';
import {
  CATEGORY_LABELS,
  parseTagsInput,
  SCHEMA_LIMITS,
  VALID_MEMORY_CATEGORIES,
} from '../lib/validation';

export interface MemoryDraft {
  id?: string;
  title: string;
  content: string;
  category: MemoryCategory;
  tags: string[];
  pinned: boolean;
  sourceConversationId?: string;
}

interface MemoryModalProps {
  open: boolean;
  editingMemory: Memory | null;
  initialDraft: Partial<MemoryDraft> | null;
  onClose: () => void;
  onSave: (draft: MemoryDraft) => Promise<void>;
  onDelete?: (memoryId: string) => Promise<void>;
}

export function MemoryModal({
  open,
  editingMemory,
  initialDraft,
  onClose,
  onSave,
  onDelete,
}: MemoryModalProps) {
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [category, setCategory] = useState<MemoryCategory>('preference');
  const [tagsRaw, setTagsRaw] = useState('');
  const [pinned, setPinned] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editingMemory) {
      setTitle(editingMemory.title);
      setContent(editingMemory.content);
      setCategory(editingMemory.category);
      setTagsRaw(editingMemory.tags.join(', '));
      setPinned(editingMemory.pinned);
    } else {
      setTitle(initialDraft?.title ?? '');
      setContent(initialDraft?.content ?? '');
      setCategory(initialDraft?.category ?? 'preference');
      setTagsRaw((initialDraft?.tags ?? []).join(', '));
      setPinned(Boolean(initialDraft?.pinned));
    }
  }, [open, editingMemory, initialDraft]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) {
      setError('Please provide both a title and memory note.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSave({
        id: editingMemory?.id,
        title: title.trim(),
        content: content.trim(),
        category,
        tags: parseTagsInput(tagsRaw),
        pinned,
        sourceConversationId:
          editingMemory?.sourceConversationId ??
          initialDraft?.sourceConversationId ??
          '',
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save memory.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/35 backdrop-blur-[3px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="memory-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-2xl bg-[#FFFFFF] dark:bg-[#141416] border border-black/[0.08] dark:border-white/[0.1] shadow-xl overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-black/[0.06] dark:border-white/[0.08] flex items-center justify-between">
          <h2
            id="memory-modal-title"
            className="font-display text-base font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]"
          >
            {editingMemory ? 'Edit memory' : 'Save to Memory Vault'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-lg text-[#86868B] hover:text-[#1D1D1F] dark:hover:text-[#F5F5F7] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="p-6 space-y-5">
          {/* Category Segmented Picker */}
          <div>
            <label className="block text-xs font-medium text-[#6E6E73] dark:text-[#98989D] mb-2">
              Category
            </label>
            <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-[#F5F5F7] dark:bg-[#1C1C1E]">
              {VALID_MEMORY_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`py-1.5 px-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                    category === cat
                      ? 'bg-white dark:bg-[#2C2C2E] text-[#1D1D1F] dark:text-[#F5F5F7] shadow-2xs'
                      : 'text-[#6E6E73] dark:text-[#98989D] hover:text-[#1D1D1F] dark:hover:text-[#F5F5F7]'
                  }`}
                >
                  {CATEGORY_LABELS[cat]}
                </button>
              ))}
            </div>
          </div>

          {/* Title */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="memory-title-input"
                className="text-xs font-medium text-[#6E6E73] dark:text-[#98989D]"
              >
                Title
              </label>
              <span className="font-mono text-[11px] tabular-nums text-[#86868B]">
                {title.length}/{SCHEMA_LIMITS.MEMORY_TITLE_MAX}
              </span>
            </div>
            <input
              id="memory-title-input"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={SCHEMA_LIMITS.MEMORY_TITLE_MAX}
              placeholder="e.g., Documentary voiceover tone & pacing"
              required
              className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-[#F5F5F7] dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.1] text-[#1D1D1F] dark:text-[#F5F5F7] placeholder:text-[#86868B] focus:outline-none focus:border-black/[0.25] dark:focus:border-white/[0.28]"
            />
          </div>

          {/* Content */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="memory-content-input"
                className="text-xs font-medium text-[#6E6E73] dark:text-[#98989D]"
              >
                Memory details
              </label>
              <span className="font-mono text-[11px] tabular-nums text-[#86868B]">
                {content.length}/{SCHEMA_LIMITS.MEMORY_CONTENT_MAX}
              </span>
            </div>
            <textarea
              id="memory-content-input"
              rows={5}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              maxLength={SCHEMA_LIMITS.MEMORY_CONTENT_MAX}
              placeholder="Describe the preference, project brief, idea, or key decision Nova should remember..."
              required
              className="w-full px-3.5 py-2.5 text-sm leading-relaxed rounded-xl bg-[#F5F5F7] dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.1] text-[#1D1D1F] dark:text-[#F5F5F7] placeholder:text-[#86868B] focus:outline-none focus:border-black/[0.25] dark:focus:border-white/[0.28] resize-y"
            />
          </div>

          {/* Tags & Pin */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
            <div>
              <label
                htmlFor="memory-tags-input"
                className="block text-xs font-medium text-[#6E6E73] dark:text-[#98989D] mb-1.5"
              >
                Tags (comma-separated)
              </label>
              <input
                id="memory-tags-input"
                type="text"
                value={tagsRaw}
                onChange={(e) => setTagsRaw(e.target.value)}
                placeholder="youtube, tone, gear"
                className="w-full px-3.5 py-2 text-sm rounded-xl bg-[#F5F5F7] dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.1] text-[#1D1D1F] dark:text-[#F5F5F7] placeholder:text-[#86868B] focus:outline-none focus:border-black/[0.25] dark:focus:border-white/[0.28]"
              />
            </div>

            <button
              type="button"
              onClick={() => setPinned((p) => !p)}
              className={`h-[38px] px-3.5 rounded-xl border text-xs font-medium inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap cursor-pointer ${
                pinned
                  ? 'border-[#0071E3]/45 bg-[#0071E3]/[0.08] text-[#0071E3] dark:border-[#2997FF]/45 dark:bg-[#2997FF]/[0.12] dark:text-[#2997FF]'
                  : 'border-black/[0.08] dark:border-white/[0.1] text-[#6E6E73] dark:text-[#98989D] hover:text-[#1D1D1F] dark:hover:text-[#F5F5F7]'
              }`}
            >
              <Pin className="w-3.5 h-3.5" />
              <span>{pinned ? 'Pinned to active context' : 'Pin to active context'}</span>
            </button>
          </div>

          {error && (
            <p role="alert" className="text-xs text-[#DC2626] dark:text-[#F87171]">
              {error}
            </p>
          )}

          {/* Footer Actions */}
          <div className="pt-4 border-t border-black/[0.06] dark:border-white/[0.08] flex items-center justify-between gap-3">
            <div>
              {editingMemory && onDelete && (
                <button
                  type="button"
                  onClick={async () => {
                    setSaving(true);
                    try {
                      await onDelete(editingMemory.id);
                      onClose();
                    } finally {
                      setSaving(false);
                    }
                  }}
                  disabled={saving}
                  className="text-xs font-medium text-[#DC2626] dark:text-[#F87171] hover:underline cursor-pointer"
                >
                  Delete memory
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-medium rounded-xl text-[#6E6E73] dark:text-[#98989D] hover:text-[#1D1D1F] dark:hover:text-[#F5F5F7] transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 text-xs font-medium rounded-xl bg-[#1D1D1F] text-white dark:bg-[#F5F5F7] dark:text-[#1D1D1F] hover:opacity-90 disabled:opacity-50 transition-opacity whitespace-nowrap cursor-pointer"
              >
                {saving ? 'Saving...' : editingMemory ? 'Save changes' : 'Save memory'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
