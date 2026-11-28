import { useState } from 'react';
import {
  Archive,
  Bookmark,
  Check,
  Cloud,
  CloudUpload,
  LogOut,
  MessageSquare,
  Moon,
  Pencil,
  Pin,
  Plus,
  Settings,
  Sun,
  Trash2,
  X,
} from 'lucide-react';
import type {
  Conversation,
  Memory,
  ThemeMode,
  UserProfile,
  WorkspaceView,
} from '../types';
import { formatRelativeTime } from '../lib/validation';

interface SidebarProps {
  profile: UserProfile | null;
  userEmail: string | null;
  activeView: WorkspaceView;
  onSelectView: (view: WorkspaceView) => void;
  conversations: Conversation[];
  activeConversationId: string | null;
  onSelectConversation: (id: string) => void;
  onNewChat: () => void;
  onRenameConversation: (id: string, title: string) => Promise<void>;
  onArchiveConversation: (id: string) => Promise<void>;
  onDeleteConversation: (id: string) => Promise<void>;
  memories: Memory[];
  onInspectMemory: (memory: Memory) => void;
  theme: ThemeMode;
  onToggleTheme: (next: ThemeMode) => void;
  hasPendingSync: boolean;
  onOpenSettings: () => void;
  onSignOut: () => Promise<void>;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({
  profile,
  userEmail,
  activeView,
  onSelectView,
  conversations,
  activeConversationId,
  onSelectConversation,
  onNewChat,
  onRenameConversation,
  onArchiveConversation,
  onDeleteConversation,
  memories,
  onInspectMemory,
  theme,
  onToggleTheme,
  hasPendingSync,
  onOpenSettings,
  onSignOut,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const pinnedMemories = memories.filter((m) => m.pinned).slice(0, 4);

  const startRename = (conv: Conversation) => {
    setEditingId(conv.id);
    setEditTitle(conv.title);
    setConfirmDeleteId(null);
  };

  const commitRename = async () => {
    if (!editingId) return;
    const trimmed = editTitle.trim();
    const targetId = editingId;
    setEditingId(null);
    if (trimmed) {
      await onRenameConversation(targetId, trimmed);
    }
  };

  const sidebarContent = (
    <aside className="flex flex-col h-full w-[272px] bg-[#F5F5F7] dark:bg-[#111113] border-r border-black/[0.07] dark:border-white/[0.08] select-none">
      {/* Brand & New Chat */}
      <div className="px-4 h-14 flex items-center justify-between border-b border-black/[0.06] dark:border-white/[0.07] shrink-0">
        <span className="font-display text-lg font-semibold tracking-[-0.03em] text-[#1D1D1F] dark:text-[#F5F5F7] whitespace-nowrap">
          nova
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              onNewChat();
              onCloseMobile();
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-[#1D1D1F] text-white dark:bg-[#F5F5F7] dark:text-[#1D1D1F] hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New chat</span>
          </button>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation"
            className="lg:hidden p-1.5 rounded-lg text-[#6E6E73] dark:text-[#98989D] hover:bg-black/[0.05] dark:hover:bg-white/[0.07]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Primary View Switcher */}
      <div className="px-3 pt-3 pb-2 shrink-0">
        <div
          role="tablist"
          aria-label="Workspace views"
          className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-black/[0.045] dark:bg-white/[0.06]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeView === 'chat'}
            onClick={() => {
              onSelectView('chat');
              onCloseMobile();
            }}
            className={`flex items-center justify-center gap-1.5 py-1.5 px-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              activeView === 'chat'
                ? 'bg-white dark:bg-[#232326] text-[#1D1D1F] dark:text-[#F5F5F7] shadow-2xs'
                : 'text-[#6E6E73] dark:text-[#98989D] hover:text-[#1D1D1F] dark:hover:text-[#F5F5F7]'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>Assistant</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeView === 'memories'}
            onClick={() => {
              onSelectView('memories');
              onCloseMobile();
            }}
            className={`flex items-center justify-center gap-1.5 py-1.5 px-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              activeView === 'memories'
                ? 'bg-white dark:bg-[#232326] text-[#1D1D1F] dark:text-[#F5F5F7] shadow-2xs'
                : 'text-[#6E6E73] dark:text-[#98989D] hover:text-[#1D1D1F] dark:hover:text-[#F5F5F7]'
            }`}
          >
            <Bookmark className="w-3.5 h-3.5" />
            <span>Memories</span>
            <span className="font-mono text-[11px] tabular-nums opacity-70">
              {memories.length}
            </span>
          </button>
        </div>
      </div>

      {/* Scrollable Navigation Body */}
      <div className="flex-1 overflow-y-auto px-3 py-2 space-y-6">
        {/* Pinned Memories Quick Access */}
        {pinnedMemories.length > 0 && (
          <div>
            <div className="px-2 mb-1.5 flex items-center justify-between">
              <span className="text-[11px] font-medium text-[#86868B] dark:text-[#8E8E93]">
                Pinned context
              </span>
              <button
                type="button"
                onClick={() => {
                  onSelectView('memories');
                  onCloseMobile();
                }}
                className="text-[11px] text-[#6E6E73] dark:text-[#98989D] hover:text-[#1D1D1F] dark:hover:text-[#F5F5F7] transition-colors cursor-pointer"
              >
                View all
              </button>
            </div>
            <div className="space-y-0.5">
              {pinnedMemories.map((mem) => (
                <button
                  key={mem.id}
                  type="button"
                  onClick={() => {
                    onInspectMemory(mem);
                    onCloseMobile();
                  }}
                  className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-black/[0.04] dark:hover:bg-white/[0.05] transition-colors flex items-center gap-2 group cursor-pointer"
                >
                  <Pin className="w-3 h-3 text-[#0071E3] dark:text-[#2997FF] shrink-0" />
                  <span className="text-xs text-[#1D1D1F] dark:text-[#E5E5EA] truncate">
                    {mem.title}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Recent Conversations */}
        <div>
          <div className="px-2 mb-1.5 flex items-center justify-between">
            <span className="text-[11px] font-medium text-[#86868B] dark:text-[#8E8E93]">
              Conversations
            </span>
            <span className="font-mono text-[11px] tabular-nums text-[#86868B] dark:text-[#8E8E93]">
              {conversations.length}
            </span>
          </div>

          {conversations.length === 0 ? (
            <p className="px-2.5 py-3 text-xs leading-relaxed text-[#86868B] dark:text-[#8E8E93]">
              Start a conversation and Nova will automatically recall your saved context.
            </p>
          ) : (
            <div className="space-y-0.5">
              {conversations.map((conv) => {
                const isActive =
                  activeView === 'chat' && activeConversationId === conv.id;
                const isEditing = editingId === conv.id;
                const isConfirmingDelete = confirmDeleteId === conv.id;

                return (
                  <div
                    key={conv.id}
                    className={`group rounded-lg transition-colors ${
                      isActive
                        ? 'bg-white dark:bg-[#1E1E22] shadow-2xs'
                        : 'hover:bg-black/[0.04] dark:hover:bg-white/[0.05]'
                    }`}
                  >
                    {isEditing ? (
                      <div className="px-2 py-1.5 flex items-center gap-1">
                        <input
                          type="text"
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') void commitRename();
                            if (e.key === 'Escape') setEditingId(null);
                          }}
                          autoFocus
                          maxLength={140}
                          className="w-full text-xs px-2 py-1 rounded bg-[#F5F5F7] dark:bg-[#0B0B0D] text-[#1D1D1F] dark:text-[#F5F5F7] border border-black/[0.12] dark:border-white/[0.15] focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => void commitRename()}
                          aria-label="Save title"
                          className="p-1 text-[#1D1D1F] dark:text-[#F5F5F7] hover:opacity-75 cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : isConfirmingDelete ? (
                      <div className="px-2.5 py-2 flex items-center justify-between gap-2 text-xs">
                        <span className="text-[#DC2626] dark:text-[#F87171] font-medium truncate">
                          Delete thread?
                        </span>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={async () => {
                              setConfirmDeleteId(null);
                              await onDeleteConversation(conv.id);
                            }}
                            className="px-2 py-0.5 rounded bg-[#DC2626] text-white text-[11px] font-medium cursor-pointer"
                          >
                            Delete
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-1.5 py-0.5 rounded text-[11px] text-[#6E6E73] dark:text-[#98989D] cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center">
                        <button
                          type="button"
                          onClick={() => {
                            onSelectConversation(conv.id);
                            onCloseMobile();
                          }}
                          className="flex-1 min-w-0 text-left px-2.5 py-2 cursor-pointer"
                        >
                          <p
                            className={`text-xs truncate ${
                              isActive
                                ? 'font-medium text-[#1D1D1F] dark:text-[#F5F5F7]'
                                : 'text-[#1D1D1F]/85 dark:text-[#E5E5EA]/85'
                            }`}
                          >
                            {conv.title}
                          </p>
                          <p className="mt-0.5 text-[11px] text-[#86868B] dark:text-[#8E8E93] flex items-center gap-1.5 truncate">
                            <span className="font-mono tabular-nums">
                              {formatRelativeTime(conv.updatedAt)}
                            </span>
                            {conv.archived && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>Archived</span>
                              </>
                            )}
                          </p>
                        </button>

                        <div className="pr-1.5 flex items-center gap-0.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity shrink-0">
                          {!conv.archived && (
                            <>
                              <button
                                type="button"
                                onClick={() => startRename(conv)}
                                title="Rename"
                                aria-label={`Rename ${conv.title}`}
                                className="p-1 rounded text-[#6E6E73] dark:text-[#98989D] hover:text-[#1D1D1F] dark:hover:text-[#F5F5F7] cursor-pointer"
                              >
                                <Pencil className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => void onArchiveConversation(conv.id)}
                                title="Archive"
                                aria-label={`Archive ${conv.title}`}
                                className="p-1 rounded text-[#6E6E73] dark:text-[#98989D] hover:text-[#1D1D1F] dark:hover:text-[#F5F5F7] cursor-pointer"
                              >
                                <Archive className="w-3 h-3" />
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(conv.id)}
                            title="Delete"
                            aria-label={`Delete ${conv.title}`}
                            className="p-1 rounded text-[#6E6E73] dark:text-[#98989D] hover:text-[#DC2626] dark:hover:text-[#F87171] cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Footer: Sync Status, Appearance Toggle, Account */}
      <div className="p-3 border-t border-black/[0.06] dark:border-white/[0.07] space-y-2.5 shrink-0">
        {/* Cloud Sync + Theme Row */}
        <div className="flex items-center justify-between gap-2 px-1">
          <div className="flex items-center gap-1.5 text-[11px] text-[#6E6E73] dark:text-[#98989D] min-w-0">
            {hasPendingSync ? (
              <CloudUpload className="w-3.5 h-3.5 shrink-0 text-[#0071E3] dark:text-[#2997FF]" />
            ) : (
              <Cloud className="w-3.5 h-3.5 shrink-0" />
            )}
            <span className="truncate">
              {hasPendingSync ? 'Syncing...' : 'Cloud synced'}
            </span>
          </div>

          <div
            role="group"
            aria-label="Theme"
            className="inline-flex items-center p-0.5 rounded-lg bg-black/[0.05] dark:bg-white/[0.07] shrink-0"
          >
            <button
              type="button"
              onClick={() => onToggleTheme('light')}
              aria-label="Light mode"
              title="Light mode"
              className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                theme === 'light'
                  ? 'bg-white text-[#1D1D1F] shadow-2xs'
                  : 'text-[#6E6E73] dark:text-[#98989D] hover:text-[#1D1D1F] dark:hover:text-[#F5F5F7]'
              }`}
            >
              <Sun className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onToggleTheme('dark')}
              aria-label="Dark mode"
              title="Dark mode"
              className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                theme === 'dark'
                  ? 'bg-[#2C2C2E] text-[#F5F5F7]'
                  : 'text-[#6E6E73] dark:text-[#98989D] hover:text-[#1D1D1F] dark:hover:text-[#F5F5F7]'
              }`}
            >
              <Moon className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Account & Settings */}
        <div className="flex items-center justify-between gap-2 pt-2 border-t border-black/[0.05] dark:border-white/[0.06]">
          <button
            type="button"
            onClick={() => {
              onOpenSettings();
              onCloseMobile();
            }}
            className="flex-1 min-w-0 flex items-center gap-2.5 px-1.5 py-1 rounded-lg hover:bg-black/[0.04] dark:hover:bg-white/[0.05] transition-colors text-left cursor-pointer"
          >
            <div className="w-7 h-7 rounded-full bg-[#E5E5EA] dark:bg-[#2C2C2E] flex items-center justify-center text-xs font-medium text-[#1D1D1F] dark:text-[#F5F5F7] shrink-0">
              {(profile?.displayName || 'C').charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium text-[#1D1D1F] dark:text-[#F5F5F7] truncate">
                {profile?.displayName || 'Creator'}
              </p>
              <p className="text-[11px] text-[#86868B] dark:text-[#8E8E93] truncate">
                {userEmail || 'Workspace settings'}
              </p>
            </div>
          </button>

          <div className="flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                onOpenSettings();
                onCloseMobile();
              }}
              aria-label="Creator settings"
              title="Settings"
              className="p-1.5 rounded-lg text-[#6E6E73] dark:text-[#98989D] hover:text-[#1D1D1F] dark:hover:text-[#F5F5F7] hover:bg-black/[0.04] dark:hover:bg-white/[0.05] transition-colors cursor-pointer"
            >
              <Settings className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => void onSignOut()}
              aria-label="Sign out"
              title="Sign out"
              className="p-1.5 rounded-lg text-[#6E6E73] dark:text-[#98989D] hover:text-[#1D1D1F] dark:hover:text-[#F5F5F7] hover:bg-black/[0.04] dark:hover:bg-white/[0.05] transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </aside>
  );

  return (
    <>
      <div className="hidden lg:block h-full shrink-0">{sidebarContent}</div>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/30 backdrop-blur-[2px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full">{sidebarContent}</div>
        </div>
      )}
    </>
  );
}
