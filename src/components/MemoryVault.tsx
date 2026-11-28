import { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Menu,
  Pencil,
  Pin,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { Memory, MemoryCategory, SemanticSearchMatch } from '../types';
import { semanticSearchMemories } from '../lib/api';
import { CATEGORY_LABELS, formatRelativeTime } from '../lib/validation';

interface MemoryVaultProps {
  memories: Memory[];
  loading: boolean;
  onCreateMemory: () => void;
  onEditMemory: (memory: Memory) => void;
  onTogglePin: (memory: Memory) => Promise<void>;
  onDeleteMemory: (memoryId: string) => Promise<void>;
  onUseInChat: (memory: Memory) => void;
  onSeedStarterMemories: () => Promise<void>;
  seedingStarters: boolean;
  onOpenMobileMenu: () => void;
}

type FilterCategory = 'all' | MemoryCategory;

const FILTER_TABS: Array<{ id: FilterCategory; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'preference', label: 'Preferences' },
  { id: 'project', label: 'Projects' },
  { id: 'idea', label: 'Ideas' },
  { id: 'conversation', label: 'Conversations' },
];

export function MemoryVault({
  memories,
  loading,
  onCreateMemory,
  onEditMemory,
  onTogglePin,
  onDeleteMemory,
  onUseInChat,
  onSeedStarterMemories,
  seedingStarters,
  onOpenMobileMenu,
}: MemoryVaultProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<FilterCategory>('all');
  const [pinnedOnly, setPinnedOnly] = useState(false);

  const [semanticMatches, setSemanticMatches] = useState<SemanticSearchMatch[] | null>(
    null
  );
  const [semanticQueryLabel, setSemanticQueryLabel] = useState('');
  const [searchingSemantic, setSearchingSemantic] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const runSemanticSearch = async () => {
    const q = searchQuery.trim();
    if (!q) {
      setSemanticMatches(null);
      setSemanticQueryLabel('');
      setSearchError(null);
      return;
    }
    setSearchingSemantic(true);
    setSearchError(null);
    try {
      const results = await semanticSearchMemories(q, memories);
      setSemanticMatches(results);
      setSemanticQueryLabel(q);
    } catch (err) {
      setSearchError(
        err instanceof Error ? err.message : 'Semantic search failed.'
      );
    } finally {
      setSearchingSemantic(false);
    }
  };

  const clearSearch = () => {
    setSearchQuery('');
    setSemanticMatches(null);
    setSemanticQueryLabel('');
    setSearchError(null);
  };

  const semanticReasonMap = useMemo(() => {
    if (!semanticMatches) return null;
    return new Map(semanticMatches.map((m) => [m.id, m.reason]));
  }, [semanticMatches]);

  const displayedMemories = useMemo(() => {
    let list = memories;

    if (categoryFilter !== 'all') {
      list = list.filter((m) => m.category === categoryFilter);
    }
    if (pinnedOnly) {
      list = list.filter((m) => m.pinned);
    }

    if (semanticMatches !== null) {
      const rank = new Map(semanticMatches.map((m, idx) => [m.id, idx]));
      return list
        .filter((m) => rank.has(m.id))
        .sort((a, b) => (rank.get(a.id) ?? 999) - (rank.get(b.id) ?? 999));
    }

    const q = searchQuery.trim().toLowerCase();
    if (q) {
      list = list.filter((m) => {
        const hay = `${m.title} ${m.content} ${m.category} ${m.tags.join(' ')}`.toLowerCase();
        return hay.includes(q);
      });
    }

    return [...list].sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      const aTime = a.updatedAt?.toMillis?.() ?? 0;
      const bTime = b.updatedAt?.toMillis?.() ?? 0;
      return bTime - aTime;
    });
  }, [memories, categoryFilter, pinnedOnly, searchQuery, semanticMatches]);

  return (
    <div className="flex-1 flex flex-col min-w-0 h-full bg-[#FFFFFF] dark:bg-[#0B0B0D]">
      {/* Header */}
      <header className="h-14 px-4 md:px-8 border-b border-black/[0.06] dark:border-white/[0.08] flex items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open navigation"
            className="lg:hidden p-1.5 -ml-1.5 rounded-lg text-[#6E6E73] dark:text-[#98989D] hover:bg-black/[0.04] dark:hover:bg-white/[0.06]"
          >
            <Menu className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-2.5 min-w-0">
            <h1 className="font-display text-sm font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] whitespace-nowrap">
              Memory Vault
            </h1>
            <span aria-hidden="true" className="text-[#D2D2D7] dark:text-[#3A3A3C]">
              /
            </span>
            <span className="text-xs text-[#86868B] dark:text-[#8E8E93] font-mono tabular-nums whitespace-nowrap">
              {memories.length} total · {memories.filter((m) => m.pinned).length} pinned
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={onCreateMemory}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-lg bg-[#1D1D1F] text-white dark:bg-[#F5F5F7] dark:text-[#1D1D1F] hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>New memory</span>
        </button>
      </header>

      {/* Main Scrollable Vault Content */}
      <div className="flex-1 overflow-y-auto px-4 md:px-8 py-6 md:py-8">
        <div className="max-w-[1040px] mx-auto space-y-6">
          {/* Search & Filter Toolbar */}
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#86868B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    if (semanticMatches !== null && e.target.value.trim() === '') {
                      setSemanticMatches(null);
                      setSemanticQueryLabel('');
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void runSemanticSearch();
                    }
                  }}
                  placeholder="Search by keyword, or press Enter for AI semantic recall..."
                  className="w-full pl-10 pr-9 py-2.5 text-sm rounded-xl bg-[#F5F5F7] dark:bg-[#141416] border border-black/[0.07] dark:border-white/[0.09] text-[#1D1D1F] dark:text-[#F5F5F7] placeholder:text-[#86868B] dark:placeholder:text-[#7A7A80] focus:outline-none focus:border-black/[0.22] dark:focus:border-white/[0.25]"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={clearSearch}
                    aria-label="Clear search"
                    className="p-1 rounded-md text-[#86868B] hover:text-[#1D1D1F] dark:hover:text-[#F5F5F7] absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => void runSemanticSearch()}
                disabled={!searchQuery.trim() || searchingSemantic || memories.length === 0}
                className="px-4 py-2.5 text-xs font-medium rounded-xl border border-black/[0.1] dark:border-white/[0.12] bg-[#FFFFFF] dark:bg-[#161618] text-[#1D1D1F] dark:text-[#F5F5F7] hover:bg-[#F5F5F7] dark:hover:bg-[#1E1E22] disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {searchingSemantic ? 'Searching...' : 'Semantic search'}
              </button>
            </div>

            {/* Category Segmented Controls & Pinned Filter */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div
                role="tablist"
                aria-label="Filter memories by category"
                className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#F5F5F7] dark:bg-[#141416]"
              >
                {FILTER_TABS.map((tab) => {
                  const active = categoryFilter === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setCategoryFilter(tab.id)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                        active
                          ? 'bg-white dark:bg-[#262629] text-[#1D1D1F] dark:text-[#F5F5F7] shadow-2xs'
                          : 'text-[#6E6E73] dark:text-[#98989D] hover:text-[#1D1D1F] dark:hover:text-[#F5F5F7]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => setPinnedOnly((p) => !p)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                  pinnedOnly
                    ? 'border-[#0071E3]/40 bg-[#0071E3]/[0.07] text-[#0071E3] dark:border-[#2997FF]/40 dark:bg-[#2997FF]/[0.12] dark:text-[#2997FF]'
                    : 'border-black/[0.08] dark:border-white/[0.1] text-[#6E6E73] dark:text-[#98989D] hover:text-[#1D1D1F] dark:hover:text-[#F5F5F7]'
                }`}
              >
                <Pin className="w-3.5 h-3.5" />
                <span>Pinned only</span>
              </button>
            </div>

            {semanticMatches !== null && (
              <div className="flex items-center justify-between gap-4 py-2 border-b border-black/[0.06] dark:border-white/[0.08] text-xs">
                <p className="text-[#6E6E73] dark:text-[#98989D]">
                  Semantic recall for{' '}
                  <span className="font-medium text-[#1D1D1F] dark:text-[#F5F5F7]">
                    “{semanticQueryLabel}”
                  </span>
                  {' · '}
                  <span className="font-mono tabular-nums">
                    {displayedMemories.length}{' '}
                    {displayedMemories.length === 1 ? 'match' : 'matches'}
                  </span>
                </p>
                <button
                  type="button"
                  onClick={clearSearch}
                  className="text-[#0071E3] dark:text-[#2997FF] hover:underline whitespace-nowrap cursor-pointer"
                >
                  Reset search
                </button>
              </div>
            )}

            {searchError && (
              <p role="alert" className="text-xs text-[#DC2626] dark:text-[#F87171]">
                {searchError}
              </p>
            )}
          </div>

          {/* Content States */}
          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 animate-pulse">
              {[1, 2, 3, 4].map((n) => (
                <div
                  key={n}
                  className="h-44 rounded-2xl border border-black/[0.06] dark:border-white/[0.08] bg-[#F5F5F7]/60 dark:bg-[#141416]"
                />
              ))}
            </div>
          ) : memories.length === 0 ? (
            <div className="py-16 px-6 text-center rounded-2xl border border-black/[0.07] dark:border-white/[0.09] bg-[#F5F5F7]/50 dark:bg-[#121214]">
              <h2 className="font-display text-lg font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                Your Memory Vault is empty
              </h2>
              <p className="mt-2 text-sm text-[#6E6E73] dark:text-[#98989D] max-w-md mx-auto leading-relaxed">
                Save your editorial tone, camera setup, sponsor guidelines, active projects, and
                story ideas. Nova automatically retrieves relevant memories during every chat.
              </p>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={onCreateMemory}
                  className="px-4 py-2 text-xs font-medium rounded-xl bg-[#1D1D1F] text-white dark:bg-[#F5F5F7] dark:text-[#1D1D1F] hover:opacity-90 transition-opacity whitespace-nowrap cursor-pointer"
                >
                  Add first memory
                </button>
                <button
                  type="button"
                  onClick={() => void onSeedStarterMemories()}
                  disabled={seedingStarters}
                  className="px-4 py-2 text-xs font-medium rounded-xl border border-black/[0.1] dark:border-white/[0.14] text-[#1D1D1F] dark:text-[#F5F5F7] hover:bg-black/[0.03] dark:hover:bg-white/[0.05] disabled:opacity-50 transition-colors whitespace-nowrap cursor-pointer"
                >
                  {seedingStarters ? 'Loading samples...' : 'Load sample creator memories'}
                </button>
              </div>
            </div>
          ) : displayedMemories.length === 0 ? (
            <div className="py-14 text-center">
              <p className="font-display text-base font-medium text-[#1D1D1F] dark:text-[#F5F5F7]">
                No matching memories
              </p>
              <p className="mt-1.5 text-xs text-[#6E6E73] dark:text-[#98989D]">
                Try clearing your filters or running Semantic search for conceptual matches.
              </p>
              <button
                type="button"
                onClick={() => {
                  clearSearch();
                  setCategoryFilter('all');
                  setPinnedOnly(false);
                }}
                className="mt-4 px-3.5 py-1.5 text-xs font-medium rounded-lg border border-black/[0.1] dark:border-white/[0.12] text-[#1D1D1F] dark:text-[#F5F5F7] cursor-pointer"
              >
                Reset filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {displayedMemories.map((mem) => {
                const semanticReason = semanticReasonMap?.get(mem.id);
                const isConfirmingDelete = confirmDeleteId === mem.id;

                return (
                  <article
                    key={mem.id}
                    className="group rounded-2xl p-6 bg-[#FFFFFF] dark:bg-[#121214] border border-black/[0.08] dark:border-white/[0.09] hover:border-black/[0.16] dark:hover:border-white/[0.18] transition-colors flex flex-col justify-between gap-5"
                  >
                    <div>
                      {/* Quiet Unboxed Metadata Line (Zero-Pill Discipline) */}
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs text-[#86868B] dark:text-[#8E8E93] flex items-center flex-wrap gap-1.5">
                          <span className="font-medium text-[#6E6E73] dark:text-[#A1A1A6]">
                            {CATEGORY_LABELS[mem.category]}
                          </span>
                          {mem.pinned && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-[#0071E3] dark:text-[#2997FF]">
                                Pinned
                              </span>
                            </>
                          )}
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            {formatRelativeTime(mem.updatedAt)}
                          </span>
                        </p>

                        <button
                          type="button"
                          onClick={() => void onTogglePin(mem)}
                          title={mem.pinned ? 'Unpin memory' : 'Pin to active context'}
                          aria-label={mem.pinned ? 'Unpin memory' : 'Pin memory'}
                          className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                            mem.pinned
                              ? 'text-[#0071E3] dark:text-[#2997FF]'
                              : 'text-[#86868B] hover:text-[#1D1D1F] dark:hover:text-[#F5F5F7]'
                          }`}
                        >
                          <Pin className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <h2 className="mt-2 font-display text-base font-semibold tracking-[-0.015em] text-[#1D1D1F] dark:text-[#F5F5F7]">
                        {mem.title}
                      </h2>

                      <p className="mt-2 text-sm leading-relaxed text-[#6E6E73] dark:text-[#A1A1A6] whitespace-pre-line line-clamp-5">
                        {mem.content}
                      </p>

                      {semanticReason && (
                        <p className="mt-3 text-xs text-[#0071E3] dark:text-[#2997FF]">
                          Match: {semanticReason}
                        </p>
                      )}
                    </div>

                    {/* Footer: Quiet Unboxed Tags & Actions */}
                    <div className="pt-4 border-t border-black/[0.06] dark:border-white/[0.07] flex items-center justify-between gap-3">
                      <p className="text-xs text-[#86868B] dark:text-[#8E8E93] truncate">
                        {mem.tags.length > 0
                          ? mem.tags.map((t) => `#${t}`).join('  ')
                          : 'No tags'}
                      </p>

                      {isConfirmingDelete ? (
                        <div className="flex items-center gap-2 shrink-0 text-xs">
                          <button
                            type="button"
                            onClick={async () => {
                              setConfirmDeleteId(null);
                              await onDeleteMemory(mem.id);
                            }}
                            className="px-2.5 py-1 rounded-lg bg-[#DC2626] text-white font-medium cursor-pointer"
                          >
                            Delete
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="text-[#6E6E73] dark:text-[#98989D] cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => onUseInChat(mem)}
                            title="Use in conversation"
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-lg text-[#1D1D1F] dark:text-[#F5F5F7] hover:bg-[#F5F5F7] dark:hover:bg-[#1E1E22] transition-colors whitespace-nowrap cursor-pointer"
                          >
                            <span>Ask Nova</span>
                            <ArrowUpRight className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onEditMemory(mem)}
                            aria-label={`Edit ${mem.title}`}
                            title="Edit"
                            className="p-1.5 rounded-lg text-[#6E6E73] dark:text-[#98989D] hover:text-[#1D1D1F] dark:hover:text-[#F5F5F7] hover:bg-[#F5F5F7] dark:hover:bg-[#1E1E22] transition-colors cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(mem.id)}
                            aria-label={`Delete ${mem.title}`}
                            title="Delete"
                            className="p-1.5 rounded-lg text-[#6E6E73] dark:text-[#98989D] hover:text-[#DC2626] dark:hover:text-[#F87171] hover:bg-[#F5F5F7] dark:hover:bg-[#1E1E22] transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
