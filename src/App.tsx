import { useCallback, useEffect, useRef, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from './lib/firebase';
import {
  appendMessageToConversation,
  archiveConversation,
  createConversationWithUserMessage,
  createMemory,
  deleteConversationWithMessages,
  deleteMemory,
  ensureUserProfile,
  renameConversation,
  seedStarterMemories,
  toggleMemoryPin,
  updateMemory,
  updateUserAutoRemember,
  updateUserProfileSettings,
  updateUserTheme,
} from './lib/store';
import { streamNovaChat, summarizeConversation } from './lib/api';
import type {
  ChatMessage,
  Conversation,
  Memory,
  MemoryCategory,
  SuggestedMemory,
  ThemeMode,
  UserProfile,
  WorkspaceView,
} from './types';
import { ErrorBoundary } from './components/ErrorBoundary';
import { WelcomeScreen } from './components/WelcomeScreen';
import { Sidebar } from './components/Sidebar';
import { ChatWorkspace } from './components/ChatWorkspace';
import { MemoryVault } from './components/MemoryVault';
import { MemoryModal, type MemoryDraft } from './components/MemoryModal';
import { SettingsModal } from './components/SettingsModal';

function getInitialTheme(): ThemeMode {
  if (typeof document !== 'undefined' && document.documentElement.classList.contains('dark')) {
    return 'dark';
  }
  return 'light';
}

function applyThemeToDom(mode: ThemeMode) {
  if (typeof document === 'undefined') return;
  if (mode === 'dark') {
    document.documentElement.classList.add('dark');
  } else {
    document.documentElement.classList.remove('dark');
  }
  try {
    localStorage.setItem('nova-theme', mode);
  } catch {
    // ignore storage restriction
  }
}

function NovaApp() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [theme, setTheme] = useState<ThemeMode>(getInitialTheme);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [profileReady, setProfileReady] = useState(false);

  const [activeView, setActiveView] = useState<WorkspaceView>('chat');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [memories, setMemories] = useState<Memory[]>([]);
  const [loadingMemories, setLoadingMemories] = useState(true);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [hasPendingSync, setHasPendingSync] = useState(false);

  // Streaming & AI states
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamingText, setStreamingText] = useState('');
  const [recalledInFlight, setRecalledInFlight] = useState<string[]>([]);
  const [recalledReasons, setRecalledReasons] = useState<Record<string, string>>({});
  const [suggestions, setSuggestions] = useState<SuggestedMemory[]>([]);
  const [chatError, setChatError] = useState<string | null>(null);
  const [summarizing, setSummarizing] = useState(false);
  const [seedingStarters, setSeedingStarters] = useState(false);
  const [prefillPrompt, setPrefillPrompt] = useState('');
  const abortControllerRef = useRef<AbortController | null>(null);

  // Modals
  const [memoryModalOpen, setMemoryModalOpen] = useState(false);
  const [editingMemory, setEditingMemory] = useState<Memory | null>(null);
  const [memoryDraft, setMemoryDraft] = useState<Partial<MemoryDraft> | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);

  // Sync theme to DOM
  useEffect(() => {
    applyThemeToDom(theme);
  }, [theme]);

  // Firebase Auth listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (!firebaseUser) {
        setProfile(null);
        setProfileReady(false);
        setMemories([]);
        setConversations([]);
        setMessages([]);
        setActiveConversationId(null);
        setSuggestions([]);
      }
    });
    return () => unsubscribe();
  }, []);

  // Ensure user profile exists & subscribe to profile
  useEffect(() => {
    if (!authReady || !user) return;
    let active = true;
    let unsubProfile: (() => void) | null = null;

    const init = async () => {
      try {
        await ensureUserProfile(
          user.uid,
          user.displayName || user.email?.split('@')[0] || 'Creator',
          theme
        );
        if (!active) return;
        setProfileReady(true);

        const profilePath = `users/${user.uid}`;
        unsubProfile = onSnapshot(
          doc(db, 'users', user.uid),
          { includeMetadataChanges: true },
          (snap) => {
            if (snap.exists()) {
              const data = snap.data() as UserProfile;
              setProfile(data);
              if (data.theme === 'dark' || data.theme === 'light') {
                setTheme(data.theme);
              }
            }
          },
          (error) => {
            handleFirestoreError(error, OperationType.GET, profilePath);
          }
        );
      } catch (err) {
        console.error('Failed to initialize creator profile:', err);
      }
    };

    void init();

    return () => {
      active = false;
      unsubProfile?.();
    };
  }, [authReady, user]);

  // Subscribe to Memories & Conversations once profile is ready
  useEffect(() => {
    if (!authReady || !user || !profileReady) return;

    setLoadingMemories(true);
    const memoriesPath = `users/${user.uid}/memories`;
    const memQuery = query(
      collection(db, 'users', user.uid, 'memories'),
      where('ownerId', '==', user.uid)
    );

    const unsubMemories = onSnapshot(
      memQuery,
      { includeMetadataChanges: true },
      (snap) => {
        const items: Memory[] = snap.docs
          .map((d) => ({
            id: d.id,
            ...(d.data() as Omit<Memory, 'id'>),
          }))
          .sort((a, b) => {
            const aTime = a.updatedAt?.toMillis?.() ?? Number.MAX_SAFE_INTEGER;
            const bTime = b.updatedAt?.toMillis?.() ?? Number.MAX_SAFE_INTEGER;
            return bTime - aTime;
          });
        setMemories(items);
        setLoadingMemories(false);
        setHasPendingSync(snap.metadata.hasPendingWrites);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, memoriesPath);
      }
    );

    const convPath = `users/${user.uid}/conversations`;
    const convQuery = query(
      collection(db, 'users', user.uid, 'conversations'),
      where('ownerId', '==', user.uid)
    );

    const unsubConversations = onSnapshot(
      convQuery,
      { includeMetadataChanges: true },
      (snap) => {
        const items: Conversation[] = snap.docs
          .map((d) => ({
            id: d.id,
            ...(d.data() as Omit<Conversation, 'id'>),
          }))
          .sort((a, b) => {
            const aTime = a.updatedAt?.toMillis?.() ?? Number.MAX_SAFE_INTEGER;
            const bTime = b.updatedAt?.toMillis?.() ?? Number.MAX_SAFE_INTEGER;
            return bTime - aTime;
          });
        setConversations(items);
        setHasPendingSync((prev) => prev || snap.metadata.hasPendingWrites);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, convPath);
      }
    );

    return () => {
      unsubMemories();
      unsubConversations();
    };
  }, [authReady, user, profileReady]);

  // Subscribe to Messages for active conversation
  useEffect(() => {
    if (!authReady || !user || !profileReady || !activeConversationId) {
      setMessages([]);
      setLoadingMessages(false);
      return;
    }

    setLoadingMessages(true);
    const messagesPath = `users/${user.uid}/conversations/${activeConversationId}/messages`;
    const msgQuery = query(
      collection(
        db,
        'users',
        user.uid,
        'conversations',
        activeConversationId,
        'messages'
      ),
      where('ownerId', '==', user.uid)
    );

    const unsub = onSnapshot(
      msgQuery,
      { includeMetadataChanges: true },
      (snap) => {
        const items: ChatMessage[] = snap.docs
          .map((d) => ({
            id: d.id,
            ...(d.data() as Omit<ChatMessage, 'id'>),
          }))
          .sort((a, b) => {
            const aTime = a.createdAt?.toMillis?.() ?? Number.MAX_SAFE_INTEGER;
            const bTime = b.createdAt?.toMillis?.() ?? Number.MAX_SAFE_INTEGER;
            return aTime - bTime;
          });
        setMessages(items);
        setLoadingMessages(false);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, messagesPath);
      }
    );

    return () => unsub();
  }, [authReady, user, profileReady, activeConversationId]);

  const handleToggleTheme = useCallback(
    (next: ThemeMode) => {
      setTheme(next);
      if (user && profileReady) {
        void updateUserTheme(user.uid, next);
      }
    },
    [user, profileReady]
  );

  const handleSignIn = async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in failed.';
      if (!msg.includes('popup-closed-by-user')) {
        setAuthError('Could not sign in with Google. Please try again.');
      }
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    abortControllerRef.current?.abort();
    await signOut(auth);
  };

  const handleNewChat = () => {
    abortControllerRef.current?.abort();
    setIsStreaming(false);
    setStreamingText('');
    setRecalledInFlight([]);
    setRecalledReasons({});
    setSuggestions([]);
    setChatError(null);
    setActiveConversationId(null);
    setActiveView('chat');
  };

  const handleSelectConversation = (convId: string) => {
    if (convId !== activeConversationId) {
      abortControllerRef.current?.abort();
      setIsStreaming(false);
      setStreamingText('');
      setRecalledInFlight([]);
      setRecalledReasons({});
      setSuggestions([]);
      setChatError(null);
      setActiveConversationId(convId);
    }
    setActiveView('chat');
  };

  const handleSendMessage = async (content: string) => {
    if (!user || !profileReady) return;
    setChatError(null);
    setSuggestions([]);
    setStreamingText('');
    setRecalledInFlight([]);
    setRecalledReasons({});

    const existingHistory = messages.map((m) => ({
      role: m.role,
      content: m.content,
    }));

    let convId = activeConversationId;
    let nextMessageCount = messages.length + 1;

    try {
      if (!convId) {
        const created = await createConversationWithUserMessage(user.uid, content);
        convId = created.conversationId;
        setActiveConversationId(convId);
        nextMessageCount = 1;
      } else {
        await appendMessageToConversation(
          user.uid,
          convId,
          nextMessageCount,
          'user',
          content,
          []
        );
      }
    } catch (err) {
      setChatError(
        err instanceof Error ? err.message : 'Could not save your message.'
      );
      return;
    }

    const controller = new AbortController();
    abortControllerRef.current = controller;
    setIsStreaming(true);

    let capturedRecalledIds: string[] = [];
    let accumulatedReply = '';

    try {
      accumulatedReply = await streamNovaChat({
        message: content,
        history: existingHistory,
        memories,
        creatorProfile: {
          displayName: profile?.displayName || 'Creator',
          creatorFocus: profile?.creatorFocus || 'Content creation',
        },
        autoRemember: profile?.autoRemember ?? true,
        signal: controller.signal,
        onRecalled: (ids, reasons) => {
          capturedRecalledIds = ids;
          setRecalledInFlight(ids);
          setRecalledReasons(reasons);
        },
        onDelta: (chunk) => {
          setStreamingText((prev) => prev + chunk);
        },
        onSuggestions: (incomingSuggestions) => {
          setSuggestions(incomingSuggestions);
        },
      });

      if (accumulatedReply.trim() && convId) {
        await appendMessageToConversation(
          user.uid,
          convId,
          nextMessageCount + 1,
          'assistant',
          accumulatedReply,
          capturedRecalledIds
        );
      }
    } catch (err) {
      if (controller.signal.aborted) {
        if (accumulatedReply.trim() && convId) {
          await appendMessageToConversation(
            user.uid,
            convId,
            nextMessageCount + 1,
            'assistant',
            accumulatedReply,
            capturedRecalledIds
          );
        }
      } else {
        setChatError(
          err instanceof Error
            ? err.message
            : 'Nova could not generate a response right now.'
        );
      }
    } finally {
      setIsStreaming(false);
      setStreamingText('');
      setRecalledInFlight([]);
      abortControllerRef.current = null;
    }
  };

  const handleStopStreaming = () => {
    abortControllerRef.current?.abort();
  };

  const handleSaveSuggestion = async (suggestion: SuggestedMemory) => {
    if (!user) return;
    await createMemory(user.uid, {
      title: suggestion.title,
      content: suggestion.content,
      category: suggestion.category,
      tags: suggestion.tags,
      pinned: false,
      sourceConversationId: activeConversationId ?? '',
    });
    setSuggestions((prev) =>
      prev.map((s) => (s.id === suggestion.id ? { ...s, saved: true } : s))
    );
  };

  const handleDismissSuggestion = (suggestionId: string) => {
    setSuggestions((prev) => prev.filter((s) => s.id !== suggestionId));
  };

  const handleOpenNewMemory = (draft?: {
    title?: string;
    content?: string;
    category?: MemoryCategory;
    tags?: string[];
    sourceConversationId?: string;
  }) => {
    setEditingMemory(null);
    setMemoryDraft(draft ?? null);
    setMemoryModalOpen(true);
  };

  const handleEditMemory = (memory: Memory) => {
    setEditingMemory(memory);
    setMemoryDraft(null);
    setMemoryModalOpen(true);
  };

  const handleSaveMemoryModal = async (draft: MemoryDraft) => {
    if (!user) return;
    if (draft.id) {
      await updateMemory(user.uid, draft.id, {
        title: draft.title,
        content: draft.content,
        category: draft.category,
        tags: draft.tags,
        pinned: draft.pinned,
      });
    } else {
      await createMemory(user.uid, {
        title: draft.title,
        content: draft.content,
        category: draft.category,
        tags: draft.tags,
        pinned: draft.pinned,
        sourceConversationId: draft.sourceConversationId ?? '',
      });
    }
  };

  const handleDeleteMemory = async (memoryId: string) => {
    if (!user) return;
    await deleteMemory(user.uid, memoryId);
  };

  const handleToggleMemoryPin = async (memory: Memory) => {
    if (!user) return;
    await toggleMemoryPin(user.uid, memory.id, !memory.pinned);
  };

  const handleUseMemoryInChat = (memory: Memory) => {
    setPrefillPrompt(
      `Using my saved memory "${memory.title}", help me build on this: `
    );
    setActiveView('chat');
  };

  const handleSummarizeToMemory = async () => {
    const activeConv = conversations.find((c) => c.id === activeConversationId);
    if (!activeConv || messages.length === 0) return;

    setSummarizing(true);
    setChatError(null);
    try {
      const summary = await summarizeConversation(
        activeConv.title,
        messages.map((m) => ({ role: m.role, content: m.content }))
      );
      handleOpenNewMemory({
        title: summary.title,
        content: summary.content,
        category: 'conversation',
        tags: summary.tags,
        sourceConversationId: activeConv.id,
      });
    } catch (err) {
      setChatError(
        err instanceof Error ? err.message : 'Unable to summarize conversation.'
      );
    } finally {
      setSummarizing(false);
    }
  };

  const handleSeedStarters = async () => {
    if (!user) return;
    setSeedingStarters(true);
    try {
      await seedStarterMemories(user.uid);
    } finally {
      setSeedingStarters(false);
    }
  };

  const handleRenameConversation = async (id: string, title: string) => {
    if (!user) return;
    await renameConversation(user.uid, id, title);
  };

  const handleArchiveConversation = async (id: string) => {
    if (!user) return;
    await archiveConversation(user.uid, id);
  };

  const handleDeleteConversation = async (id: string) => {
    if (!user) return;
    if (activeConversationId === id) {
      setActiveConversationId(null);
      setMessages([]);
      setSuggestions([]);
    }
    await deleteConversationWithMessages(user.uid, id);
  };

  const handleToggleAutoRemember = async (next: boolean) => {
    if (!user) return;
    await updateUserAutoRemember(user.uid, next);
  };

  const handleSaveSettings = async (input: {
    displayName: string;
    creatorFocus: string;
    theme: ThemeMode;
    autoRemember: boolean;
  }) => {
    if (!user) return;
    setTheme(input.theme);
    await updateUserProfileSettings(user.uid, input);
  };

  // Initial auth loading screen
  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FFFFFF] dark:bg-[#0B0B0D]">
        <p className="font-display text-lg font-semibold tracking-[-0.03em] text-[#1D1D1F] dark:text-[#F5F5F7]">
          nova
        </p>
      </div>
    );
  }

  // Unauthenticated Welcome / Sign-In Screen
  if (!user) {
    return (
      <WelcomeScreen
        theme={theme}
        onToggleTheme={handleToggleTheme}
        onSignIn={handleSignIn}
        signingIn={signingIn}
        authError={authError}
      />
    );
  }

  const activeConversation =
    conversations.find((c) => c.id === activeConversationId) ?? null;

  return (
    <div className="h-screen w-screen overflow-hidden flex bg-[#FFFFFF] dark:bg-[#0B0B0D] text-[#1D1D1F] dark:text-[#F5F5F7]">
      <Sidebar
        profile={profile}
        userEmail={user.email}
        activeView={activeView}
        onSelectView={setActiveView}
        conversations={conversations}
        activeConversationId={activeConversationId}
        onSelectConversation={handleSelectConversation}
        onNewChat={handleNewChat}
        onRenameConversation={handleRenameConversation}
        onArchiveConversation={handleArchiveConversation}
        onDeleteConversation={handleDeleteConversation}
        memories={memories}
        onInspectMemory={handleEditMemory}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        hasPendingSync={hasPendingSync}
        onOpenSettings={() => setSettingsOpen(true)}
        onSignOut={handleSignOut}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      {activeView === 'chat' ? (
        <ChatWorkspace
          profile={profile}
          conversation={activeConversation}
          messages={messages}
          loadingMessages={loadingMessages}
          memories={memories}
          streamingText={streamingText}
          isStreaming={isStreaming}
          recalledInFlight={recalledInFlight}
          recalledReasons={recalledReasons}
          suggestions={suggestions}
          chatError={chatError}
          prefillPrompt={prefillPrompt}
          onConsumePrefill={() => setPrefillPrompt('')}
          onSendMessage={handleSendMessage}
          onStopStreaming={handleStopStreaming}
          onSaveSuggestion={handleSaveSuggestion}
          onDismissSuggestion={handleDismissSuggestion}
          onOpenNewMemory={handleOpenNewMemory}
          onInspectMemory={handleEditMemory}
          onSummarizeToMemory={handleSummarizeToMemory}
          summarizing={summarizing}
          onToggleAutoRemember={handleToggleAutoRemember}
          onSeedStarterMemories={handleSeedStarters}
          seedingStarters={seedingStarters}
          onNewChat={handleNewChat}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
        />
      ) : (
        <MemoryVault
          memories={memories}
          loading={loadingMemories}
          onCreateMemory={() => handleOpenNewMemory()}
          onEditMemory={handleEditMemory}
          onTogglePin={handleToggleMemoryPin}
          onDeleteMemory={handleDeleteMemory}
          onUseInChat={handleUseMemoryInChat}
          onSeedStarterMemories={handleSeedStarters}
          seedingStarters={seedingStarters}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
        />
      )}

      <MemoryModal
        open={memoryModalOpen}
        editingMemory={editingMemory}
        initialDraft={memoryDraft}
        onClose={() => setMemoryModalOpen(false)}
        onSave={handleSaveMemoryModal}
        onDelete={handleDeleteMemory}
      />

      <SettingsModal
        open={settingsOpen}
        profile={profile}
        userEmail={user.email}
        theme={theme}
        onClose={() => setSettingsOpen(false)}
        onSave={handleSaveSettings}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <NovaApp />
    </ErrorBoundary>
  );
}
