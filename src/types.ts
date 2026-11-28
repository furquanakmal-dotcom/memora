import type { Timestamp } from 'firebase/firestore';

export type MemoryCategory = 'preference' | 'project' | 'idea' | 'conversation';

export type ThemeMode = 'light' | 'dark';

export interface UserProfile {
  ownerId: string;
  displayName: string;
  creatorFocus: string;
  theme: ThemeMode;
  autoRemember: boolean;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface Memory {
  id: string;
  ownerId: string;
  title: string;
  content: string;
  category: MemoryCategory;
  tags: string[];
  pinned: boolean;
  sourceConversationId: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface Conversation {
  id: string;
  ownerId: string;
  title: string;
  preview: string;
  messageCount: number;
  archived: boolean;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface ChatMessage {
  id: string;
  ownerId: string;
  conversationId: string;
  role: 'user' | 'assistant';
  content: string;
  recalledMemoryIds: string[];
  createdAt: Timestamp | null;
}

export interface SuggestedMemory {
  id: string;
  title: string;
  content: string;
  category: MemoryCategory;
  tags: string[];
  saved?: boolean;
}

export interface SemanticSearchMatch {
  id: string;
  reason: string;
}

export type WorkspaceView = 'chat' | 'memories';
