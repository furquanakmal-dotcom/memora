import { useEffect, useState } from 'react';
import { Moon, Sun, X } from 'lucide-react';
import type { ThemeMode, UserProfile } from '../types';
import { SCHEMA_LIMITS } from '../lib/validation';

interface SettingsModalProps {
  open: boolean;
  profile: UserProfile | null;
  userEmail: string | null;
  theme: ThemeMode;
  onClose: () => void;
  onSave: (input: {
    displayName: string;
    creatorFocus: string;
    theme: ThemeMode;
    autoRemember: boolean;
  }) => Promise<void>;
}

export function SettingsModal({
  open,
  profile,
  userEmail,
  theme,
  onClose,
  onSave,
}: SettingsModalProps) {
  const [displayName, setDisplayName] = useState('');
  const [creatorFocus, setCreatorFocus] = useState('');
  const [selectedTheme, setSelectedTheme] = useState<ThemeMode>(theme);
  const [autoRemember, setAutoRemember] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setDisplayName(profile?.displayName ?? '');
    setCreatorFocus(profile?.creatorFocus ?? '');
    setSelectedTheme(theme);
    setAutoRemember(profile?.autoRemember ?? true);
  }, [open, profile, theme]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave({
        displayName,
        creatorFocus,
        theme: selectedTheme,
        autoRemember,
      });
      onClose();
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
        aria-labelledby="settings-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl bg-[#FFFFFF] dark:bg-[#141416] border border-black/[0.08] dark:border-white/[0.1] shadow-xl overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-black/[0.06] dark:border-white/[0.08] flex items-center justify-between">
          <h2
            id="settings-modal-title"
            className="font-display text-base font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]"
          >
            Creator settings
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="p-1.5 rounded-lg text-[#86868B] hover:text-[#1D1D1F] dark:hover:text-[#F5F5F7] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="p-6 space-y-5">
          <div>
            <label
              htmlFor="settings-name"
              className="block text-xs font-medium text-[#6E6E73] dark:text-[#98989D] mb-1.5"
            >
              Creator name
            </label>
            <input
              id="settings-name"
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              maxLength={SCHEMA_LIMITS.DISPLAY_NAME_MAX}
              required
              className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-[#F5F5F7] dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.1] text-[#1D1D1F] dark:text-[#F5F5F7] focus:outline-none focus:border-black/[0.25] dark:focus:border-white/[0.28]"
            />
          </div>

          <div>
            <label
              htmlFor="settings-focus"
              className="block text-xs font-medium text-[#6E6E73] dark:text-[#98989D] mb-1.5"
            >
              Creative focus
            </label>
            <input
              id="settings-focus"
              type="text"
              value={creatorFocus}
              onChange={(e) => setCreatorFocus(e.target.value)}
              maxLength={SCHEMA_LIMITS.CREATOR_FOCUS_MAX}
              placeholder="e.g., Documentary YouTube essays, newsletters, podcasts"
              className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-[#F5F5F7] dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.1] text-[#1D1D1F] dark:text-[#F5F5F7] placeholder:text-[#86868B] focus:outline-none focus:border-black/[0.25] dark:focus:border-white/[0.28]"
            />
            <p className="mt-1.5 text-[11px] text-[#86868B] dark:text-[#8E8E93]">
              Shared with Nova to calibrate tone, framing, and recommendations.
            </p>
          </div>

          {/* Appearance */}
          <div>
            <span className="block text-xs font-medium text-[#6E6E73] dark:text-[#98989D] mb-2">
              Appearance
            </span>
            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#F5F5F7] dark:bg-[#1C1C1E]">
              <button
                type="button"
                onClick={() => setSelectedTheme('light')}
                className={`py-2 px-3 text-xs font-medium rounded-lg inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                  selectedTheme === 'light'
                    ? 'bg-white text-[#1D1D1F] shadow-2xs'
                    : 'text-[#6E6E73] dark:text-[#98989D]'
                }`}
              >
                <Sun className="w-3.5 h-3.5" />
                <span>Light</span>
              </button>
              <button
                type="button"
                onClick={() => setSelectedTheme('dark')}
                className={`py-2 px-3 text-xs font-medium rounded-lg inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                  selectedTheme === 'dark'
                    ? 'bg-[#2C2C2E] text-[#F5F5F7]'
                    : 'text-[#6E6E73] dark:text-[#98989D]'
                }`}
              >
                <Moon className="w-3.5 h-3.5" />
                <span>Dark</span>
              </button>
            </div>
          </div>

          {/* Auto-remember toggle */}
          <div className="flex items-center justify-between gap-4 pt-1">
            <div>
              <p className="text-xs font-medium text-[#1D1D1F] dark:text-[#F5F5F7]">
                Auto-suggest memories
              </p>
              <p className="text-[11px] text-[#86868B] dark:text-[#8E8E93] mt-0.5">
                Propose durable preferences and ideas after each reply.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={autoRemember}
              onClick={() => setAutoRemember((v) => !v)}
              className={`w-10 h-6 rounded-full inline-flex items-center px-1 transition-colors shrink-0 cursor-pointer ${
                autoRemember
                  ? 'bg-[#1D1D1F] dark:bg-[#F5F5F7] justify-end'
                  : 'bg-black/[0.15] dark:bg-white/[0.18] justify-start'
              }`}
            >
              <span className="w-4 h-4 rounded-full bg-white dark:bg-[#0B0B0D]" />
            </button>
          </div>

          {/* Account info */}
          {userEmail && (
            <div className="pt-3 border-t border-black/[0.06] dark:border-white/[0.08] text-xs text-[#86868B] dark:text-[#8E8E93] flex items-center justify-between">
              <span>Cloud sync account</span>
              <span className="text-[#1D1D1F] dark:text-[#E5E5EA] truncate max-w-[210px]">
                {userEmail}
              </span>
            </div>
          )}

          <div className="pt-3 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium rounded-xl text-[#6E6E73] dark:text-[#98989D] hover:text-[#1D1D1F] dark:hover:text-[#F5F5F7] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-xs font-medium rounded-xl bg-[#1D1D1F] text-white dark:bg-[#F5F5F7] dark:text-[#1D1D1F] hover:opacity-90 disabled:opacity-50 transition-opacity cursor-pointer"
            >
              {saving ? 'Saving...' : 'Save preferences'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
