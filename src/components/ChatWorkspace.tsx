import { useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  ArrowUp,
  BookmarkPlus,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Menu,
  Plus,
  Square,
  X,
} from 'lucide-react';
import type {
  ChatMessage,
  Conversation,
  Memory,
  MemoryCategory,
  SuggestedMemory,
  UserProfile,
} from '../types';
import { CATEGORY_LABELS, formatRelativeTime } from '../lib/validation';

interface ChatWorkspaceProps {
  profile: UserProfile | null;
  conversation: Conversation | null;
  messages: ChatMessage[];
  loadingMessages: boolean;
  memories: Memory[];
  streamingText: string;
  isStreaming: boolean;
  recalledInFlight: string[];
  recalledReasons: Record<string, string>;
  suggestions: SuggestedMemory[];
  chatError: string | null;
  prefillPrompt: string;
  onConsumePrefill: () => void;
  onSendMessage: (content: string) => Promise<void>;
  onStopStreaming: () => void;
  onSaveSuggestion: (suggestion: SuggestedMemory) => Promise<void>;
  onDismissSuggestion: (suggestionId: string) => void;
  onOpenNewMemory: (draft?: {
    title?: string;
    content?: string;
    category?: MemoryCategory;
    tags?: string[];
    sourceConversationId?: string;
  }) => void;
  onInspectMemory: (memory: Memory) => void;
  onSummarizeToMemory: () => Promise<void>;
  summarizing: boolean;
  onToggleAutoRemember: (next: boolean) => Promise<void>;
  onSeedStarterMemories: () => Promise<void>;
  seedingStarters: boolean;
  onNewChat: () => void;
  onOpenMobileMenu: () => void;
}

const STARTER_PROMPTS = [
  {
    label: 'Draft an opening hook',
    prompt:
      'Write three calm, documentary-style opening hooks for my next project using my saved voice and pacing preferences.',
  },
  {
    label: 'Remember my creative workflow',
    prompt:
      'Please remember my studio workflow: I publish one long-form YouTube essay every second Sunday, script in three acts, and film in natural diffused lighting.',
  },
  {
    label: 'Turn an active project into shorts',
    prompt:
      'Look at my active projects and ideas, and suggest three concise 60-second short-form concepts I can film this week.',
  },
];

export function ChatWorkspace({
  profile,
  conversation,
  messages,
  loadingMessages,
  memories,
  streamingText,
  isStreaming,
  recalledInFlight,
  recalledReasons,
  suggestions,
  chatError,
  prefillPrompt,
  onConsumePrefill,
  onSendMessage,
  onStopStreaming,
  onSaveSuggestion,
  onDismissSuggestion,
  onOpenNewMemory,
  onInspectMemory,
  onSummarizeToMemory,
  summarizing,
  onToggleAutoRemember,
  onSeedStarterMemories,
  seedingStarters,
  onNewChat,
  onOpenMobileMenu,
}: ChatWorkspaceProps) {
  const [input, setInput] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [expandedRecalledId, setExpandedRecalledId] = useState<string | null>(null);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const memoryMap = new Map(memories.map((m) => [m.id, m]));
  const pinnedCount = memories.filter((m) => m.pinned).length;
  const firstName = (profile?.displayName || 'Creator').split(/\s+/)[0];

  useEffect(() => {
    if (prefillPrompt) {
      setInput(prefillPrompt);
      onConsumePrefill();
      textareaRef.current?.focus();
    }
  }, [prefillPrompt, onConsumePrefill]);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, streamingText, suggestions.length]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  }, [input]);

  const handleSubmit = async () => {
    const trimmed = input.trim();
    if (!trimmed || isStreaming || conversation?.archived) return;
    setInput('');
    await onSendMessage(trimmed);
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // clipboard unavailable
    }
  };

  const renderRecalledDisclosure = (
    messageKey: string,
    recalledIds: string[],
    liveReasons?: Record<string, string>
  ) => {
    const resolved = recalledIds
      .map((id) => memoryMap.get(id))
      .filter((m): m is Memory => Boolean(m));

    if (resolved.length === 0) return null;

    const isExpanded = expandedRecalledId === messageKey;

    return (
      <div className="mb-3">
        <button
          type="button"
          onClick={() =>
            setExpandedRecalledId(isExpanded ? null : messageKey)
          }
          className="inline-flex items-center gap-1.5 text-xs text-[#6E6E73] dark:text-[#98989D] hover:text-[#1D1D1F] dark:hover:text-[#F5F5F7] transition-colors cursor-pointer"
        >
          <span className="font-mono tabular-nums">
            Recalled {resolved.length} {resolved.length === 1 ? 'memory' : 'memories'}
          </span>
          <span aria-hidden="true">·</span>
          <span className="truncate max-w-[360px]">
            {resolved.map((m) => m.title).join(', ')}
          </span>
          {isExpanded ? (
            <ChevronUp className="w-3.5 h-3.5 shrink-0" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5 shrink-0" />
          )}
        </button>

        {isExpanded && (
          <div className="mt-2.5 p-3 rounded-xl border border-black/[0.07] dark:border-white/[0.08] bg-[#F5F5F7]/70 dark:bg-[#141416] space-y-2.5">
            {resolved.map((mem) => (
              <button
                key={mem.id}
                type="button"
                onClick={() => onInspectMemory(mem)}
                className="block w-full text-left py-1 group cursor-pointer"
              >
                <div className="flex items-center gap-2 text-xs">
                  <span className="font-medium text-[#1D1D1F] dark:text-[#F5F5F7] group-hover:underline">
                    {mem.title}
                  </span>
                  <span aria-hidden="true" className="text-[#86868B]">
                    ·
                  </span>
                  <span className="text-[#86868B] dark:text-[#8E8E93]">
                    {CATEGORY_LABELS[mem.category]}
                  </span>
                  {liveReasons?.[mem.id] && (
                    <>
                      <span aria-hidden="true" className="text-[#86868B]">
                        ·
                      </span>
                      <span className="text-[#0071E3] dark:text-[#2997FF]">
                        {liveReasons[mem.id]}
                      </span>
                    </>
                  )}
                </div>
                <p className="mt-0.5 text-xs text-[#6E6E73] dark:text-[#98989D] line-clamp-2">
                  {mem.content}
                </p>
              </button>
            ))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="flex-1 flex flex-col min-w-0 h-full bg-[#FFFFFF] dark:bg-[#0B0B0D]">
      {/* Contextual Top Header */}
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

          <div className="min-w-0 flex items-center gap-2.5">
            <h1 className="font-display text-sm font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] truncate">
              {conversation ? conversation.title : 'New conversation'}
            </h1>
            <span
              aria-hidden="true"
              className="hidden sm:inline text-[#D2D2D7] dark:text-[#3A3A3C]"
            >
              /
            </span>
            <span className="hidden sm:inline text-xs text-[#86868B] dark:text-[#8E8E93] font-mono tabular-nums whitespace-nowrap">
              {memories.length} {memories.length === 1 ? 'memory' : 'memories'} indexed
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {conversation && messages.length >= 2 && (
            <button
              type="button"
              onClick={() => void onSummarizeToMemory()}
              disabled={summarizing || isStreaming}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-black/[0.09] dark:border-white/[0.12] text-[#1D1D1F] dark:text-[#F5F5F7] hover:bg-[#F5F5F7] dark:hover:bg-[#161618] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <BookmarkPlus className="w-3.5 h-3.5" />
              <span>{summarizing ? 'Distilling...' : 'Save session'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() =>
              onOpenNewMemory({
                sourceConversationId: conversation?.id ?? '',
              })
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-[#F5F5F7] dark:bg-[#1C1C1E] text-[#1D1D1F] dark:text-[#F5F5F7] hover:bg-[#EBEBF0] dark:hover:bg-[#2C2C2E] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add memory</span>
          </button>
        </div>
      </header>

      {/* Main Conversation Stream */}
      <div className="flex-1 overflow-y-auto px-4 md:px-8">
        <div className="max-w-[740px] mx-auto py-8 md:py-12">
          {loadingMessages ? (
            <div className="space-y-6 animate-pulse">
              <div className="h-14 w-3/4 rounded-2xl bg-[#F5F5F7] dark:bg-[#161618] ml-auto" />
              <div className="space-y-2.5">
                <div className="h-4 w-5/6 rounded bg-[#F5F5F7] dark:bg-[#161618]" />
                <div className="h-4 w-4/6 rounded bg-[#F5F5F7] dark:bg-[#161618]" />
                <div className="h-4 w-2/3 rounded bg-[#F5F5F7] dark:bg-[#161618]" />
              </div>
            </div>
          ) : messages.length === 0 && !isStreaming ? (
            <div className="pt-8 md:pt-14">
              <p className="text-xs text-[#86868B] dark:text-[#8E8E93] font-mono tabular-nums">
                {memories.length === 0
                  ? 'Empty memory vault'
                  : `${memories.length} saved memories · ${pinnedCount} pinned to active context`}
              </p>

              <h2
                className="mt-3 font-display font-semibold tracking-[-0.03em] text-[#1D1D1F] dark:text-[#F5F5F7]"
                style={{
                  fontSize: 'clamp(1.75rem, 3vw, 2.35rem)',
                  textWrap: 'balance',
                }}
              >
                What are we working on, {firstName}?
              </h2>

              <p className="mt-3 text-sm leading-relaxed text-[#6E6E73] dark:text-[#98989D] max-w-xl">
                Share a script idea, creative constraint, or preference. Nova automatically pulls
                relevant context from your Memory Vault and suggests durable details worth keeping.
              </p>

              {memories.length === 0 && (
                <div className="mt-6 pt-5 border-t border-black/[0.06] dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
                  <p className="text-xs text-[#6E6E73] dark:text-[#98989D]">
                    Want to see contextual recall immediately? Load five sample creator memories.
                  </p>
                  <button
                    type="button"
                    onClick={() => void onSeedStarterMemories()}
                    disabled={seedingStarters}
                    className="px-3.5 py-1.5 text-xs font-medium rounded-lg border border-black/[0.1] dark:border-white/[0.14] text-[#1D1D1F] dark:text-[#F5F5F7] hover:bg-[#F5F5F7] dark:hover:bg-[#161618] disabled:opacity-50 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    {seedingStarters ? 'Adding...' : 'Load sample memories'}
                  </button>
                </div>
              )}

              {/* Starter Prompts */}
              <div className="mt-10 grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                {STARTER_PROMPTS.map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => {
                      setInput(item.prompt);
                      textareaRef.current?.focus();
                    }}
                    className="text-left p-4 rounded-2xl border border-black/[0.07] dark:border-white/[0.09] bg-[#FFFFFF] dark:bg-[#121214] hover:bg-[#F5F5F7] dark:hover:bg-[#18181B] transition-colors cursor-pointer flex flex-col justify-between gap-2.5"
                  >
                    <p className="font-display text-xs font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                      {item.label}
                    </p>
                    <p className="text-xs leading-relaxed text-[#6E6E73] dark:text-[#98989D] line-clamp-3">
                      {item.prompt}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-8">
              {messages.map((msg) => (
                <div key={msg.id} className="group">
                  {msg.role === 'user' ? (
                    <div className="flex flex-col items-end">
                      <div className="max-w-[85%] rounded-2xl px-4.5 py-3 bg-[#F5F5F7] dark:bg-[#1C1C1E] text-[#1D1D1F] dark:text-[#F5F5F7] text-[15px] leading-relaxed whitespace-pre-wrap">
                        {msg.content}
                      </div>
                      <div className="mt-1.5 flex items-center gap-3 text-[11px] text-[#86868B] dark:text-[#8E8E93] opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                        <span className="font-mono tabular-nums">
                          {formatRelativeTime(msg.createdAt)}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            onOpenNewMemory({
                              title: msg.content.slice(0, 64),
                              content: msg.content,
                              category: 'preference',
                              sourceConversationId: conversation?.id ?? '',
                            })
                          }
                          className="hover:text-[#1D1D1F] dark:hover:text-[#F5F5F7] transition-colors cursor-pointer"
                        >
                          Save to memory
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="pr-2">
                      <div className="flex items-center gap-2 mb-2 text-xs text-[#86868B] dark:text-[#8E8E93]">
                        <span className="font-display font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                          nova
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {formatRelativeTime(msg.createdAt)}
                        </span>
                      </div>

                      {renderRecalledDisclosure(msg.id, msg.recalledMemoryIds)}

                      <div className="nova-prose text-[#1D1D1F] dark:text-[#E5E5EA]">
                        <ReactMarkdown remarkPlugins={[remarkGfm]}>
                          {msg.content}
                        </ReactMarkdown>
                      </div>

                      <div className="mt-3 flex items-center gap-4 text-xs text-[#86868B] dark:text-[#8E8E93] opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                        <button
                          type="button"
                          onClick={() => void handleCopy(msg.id, msg.content)}
                          className="inline-flex items-center gap-1 hover:text-[#1D1D1F] dark:hover:text-[#F5F5F7] transition-colors cursor-pointer"
                        >
                          {copiedId === msg.id ? (
                            <>
                              <Check className="w-3.5 h-3.5" />
                              <span>Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              <span>Copy</span>
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onOpenNewMemory({
                              title:
                                conversation?.title
                                  ? `${conversation.title} — note`
                                  : 'Creative note',
                              content: msg.content.slice(0, 3800),
                              category: 'idea',
                              sourceConversationId: conversation?.id ?? '',
                            })
                          }
                          className="inline-flex items-center gap-1 hover:text-[#1D1D1F] dark:hover:text-[#F5F5F7] transition-colors cursor-pointer"
                        >
                          <BookmarkPlus className="w-3.5 h-3.5" />
                          <span>Save as memory</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ))}

              {/* Active Streaming Reply */}
              {isStreaming && (
                <div className="pr-2">
                  <div className="flex items-center gap-2 mb-2 text-xs text-[#86868B] dark:text-[#8E8E93]">
                    <span className="font-display font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                      nova
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{streamingText ? 'Writing...' : 'Recalling context...'}</span>
                  </div>

                  {renderRecalledDisclosure(
                    'in-flight',
                    recalledInFlight,
                    recalledReasons
                  )}

                  {streamingText ? (
                    <div className="nova-prose text-[#1D1D1F] dark:text-[#E5E5EA]">
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>
                        {streamingText}
                      </ReactMarkdown>
                    </div>
                  ) : (
                    <div className="space-y-2.5 pt-1 max-w-md animate-pulse">
                      <div className="h-3.5 w-3/4 rounded bg-[#F5F5F7] dark:bg-[#1C1C1E]" />
                      <div className="h-3.5 w-1/2 rounded bg-[#F5F5F7] dark:bg-[#1C1C1E]" />
                    </div>
                  )}
                </div>
              )}

              {/* Suggested Memories Extracted Automatically */}
              {suggestions.length > 0 && !isStreaming && (
                <div className="pt-5 border-t border-black/[0.07] dark:border-white/[0.09] space-y-3">
                  <p className="text-xs font-medium text-[#6E6E73] dark:text-[#98989D]">
                    Suggested to save to Memory Vault
                  </p>
                  <div className="space-y-2.5">
                    {suggestions.map((sug) => (
                      <div
                        key={sug.id}
                        className="rounded-2xl p-4 bg-[#F5F5F7] dark:bg-[#141416] border border-black/[0.06] dark:border-white/[0.08] flex flex-col sm:flex-row sm:items-start justify-between gap-4"
                      >
                        <div className="min-w-0">
                          <p className="text-xs text-[#86868B] dark:text-[#8E8E93]">
                            <span>{CATEGORY_LABELS[sug.category]}</span>
                            {sug.tags.length > 0 && (
                              <>
                                <span aria-hidden="true"> · </span>
                                <span>{sug.tags.join(', ')}</span>
                              </>
                            )}
                          </p>
                          <p className="mt-1 font-display text-sm font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                            {sug.title}
                          </p>
                          <p className="mt-1 text-xs leading-relaxed text-[#6E6E73] dark:text-[#98989D]">
                            {sug.content}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {sug.saved ? (
                            <span className="inline-flex items-center gap-1 text-xs font-medium text-[#16A34A] dark:text-[#4ADE80] whitespace-nowrap">
                              <Check className="w-3.5 h-3.5" />
                              <span>Saved</span>
                            </span>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => void onSaveSuggestion(sug)}
                                className="px-3 py-1.5 text-xs font-medium rounded-lg bg-[#1D1D1F] text-white dark:bg-[#F5F5F7] dark:text-[#1D1D1F] hover:opacity-90 transition-opacity whitespace-nowrap cursor-pointer"
                              >
                                Remember
                              </button>
                              <button
                                type="button"
                                onClick={() => onDismissSuggestion(sug.id)}
                                aria-label="Dismiss suggestion"
                                className="p-1.5 rounded-lg text-[#86868B] hover:text-[#1D1D1F] dark:hover:text-[#F5F5F7] transition-colors cursor-pointer"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {chatError && (
                <div
                  role="alert"
                  className="rounded-xl px-4 py-3 border border-[#DC2626]/25 bg-[#DC2626]/[0.05] text-xs text-[#DC2626] dark:text-[#F87171]"
                >
                  {chatError}
                </div>
              )}

              <div ref={scrollEndRef} />
            </div>
          )}
        </div>
      </div>

      {/* Bottom Composer */}
      <div className="px-4 md:px-8 pb-5 pt-2 shrink-0 bg-[#FFFFFF] dark:bg-[#0B0B0D]">
        <div className="max-w-[740px] mx-auto">
          {conversation?.archived ? (
            <div className="rounded-2xl px-5 py-3.5 bg-[#F5F5F7] dark:bg-[#141416] border border-black/[0.07] dark:border-white/[0.08] flex items-center justify-between gap-4">
              <p className="text-xs text-[#6E6E73] dark:text-[#98989D]">
                This conversation is archived and locked for reference.
              </p>
              <button
                type="button"
                onClick={onNewChat}
                className="px-3.5 py-1.5 text-xs font-medium rounded-lg bg-[#1D1D1F] text-white dark:bg-[#F5F5F7] dark:text-[#1D1D1F] whitespace-nowrap cursor-pointer"
              >
                Start new chat
              </button>
            </div>
          ) : (
            <div className="rounded-2xl bg-[#F5F5F7] dark:bg-[#141416] border border-black/[0.08] dark:border-white/[0.1] focus-within:border-black/[0.22] dark:focus-within:border-white/[0.26] transition-colors p-3">
              <textarea
                ref={textareaRef}
                rows={1}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    void handleSubmit();
                  }
                }}
                placeholder="Ask Nova anything, or share a preference or idea to remember..."
                disabled={isStreaming}
                className="w-full resize-none bg-transparent px-1.5 py-1 text-sm text-[#1D1D1F] dark:text-[#F5F5F7] placeholder:text-[#86868B] dark:placeholder:text-[#7A7A80] focus:outline-none max-h-[180px]"
              />

              <div className="mt-2 pt-2 border-t border-black/[0.05] dark:border-white/[0.06] flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() =>
                    void onToggleAutoRemember(!(profile?.autoRemember ?? true))
                  }
                  className="text-xs text-[#6E6E73] dark:text-[#98989D] hover:text-[#1D1D1F] dark:hover:text-[#F5F5F7] transition-colors flex items-center gap-2 cursor-pointer"
                >
                  <span
                    className={`w-7 h-4 rounded-full inline-flex items-center px-0.5 transition-colors ${
                      profile?.autoRemember ?? true
                        ? 'bg-[#1D1D1F] dark:bg-[#F5F5F7] justify-end'
                        : 'bg-black/[0.14] dark:bg-white/[0.18] justify-start'
                    }`}
                  >
                    <span className="w-3 h-3 rounded-full bg-white dark:bg-[#0B0B0D]" />
                  </span>
                  <span className="whitespace-nowrap">Auto-suggest memories</span>
                </button>

                <div className="flex items-center gap-2">
                  <span className="hidden sm:inline text-[11px] text-[#86868B] dark:text-[#8E8E93] font-mono">
                    Enter to send
                  </span>
                  {isStreaming ? (
                    <button
                      type="button"
                      onClick={onStopStreaming}
                      aria-label="Stop generating"
                      className="inline-flex items-center justify-center w-8 h-8 rounded-xl bg-[#1D1D1F] text-white dark:bg-[#F5F5F7] dark:text-[#1D1D1F] hover:opacity-90 transition-opacity cursor-pointer"
                    >
                      <Square className="w-3.5 h-3.5 fill-current" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void handleSubmit()}
                      disabled={!input.trim()}
                      aria-label="Send message"
                      className="inline-flex items-center justify-center w-8 h-8 rounded-xl bg-[#1D1D1F] text-white dark:bg-[#F5F5F7] dark:text-[#1D1D1F] hover:opacity-90 disabled:opacity-30 transition-opacity cursor-pointer"
                    >
                      <ArrowUp className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
