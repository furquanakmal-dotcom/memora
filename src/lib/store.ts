import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import type { MemoryCategory, ThemeMode, UserProfile } from '../types';
import {
  generateSafeId,
  sanitizeConversationPreview,
  sanitizeConversationTitle,
  sanitizeCreatorFocus,
  sanitizeDisplayName,
  sanitizeMemoryPayload,
  sanitizeMessageContent,
  sanitizeRecalledIds,
  sanitizeTheme,
  STARTER_CREATOR_MEMORIES,
} from './validation';

export async function ensureUserProfile(
  uid: string,
  displayName: string,
  initialTheme: ThemeMode
): Promise<UserProfile> {
  const userPath = `users/${uid}`;
  const userRef = doc(db, 'users', uid);

  let snap;
  try {
    snap = await getDoc(userRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }

  if (snap.exists()) {
    return snap.data() as UserProfile;
  }

  const newProfile = {
    ownerId: uid,
    displayName: sanitizeDisplayName(displayName),
    creatorFocus: 'Video essays, writing & creative direction',
    theme: sanitizeTheme(initialTheme),
    autoRemember: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(userRef, newProfile);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, userPath);
  }

  return {
    ...newProfile,
    createdAt: null,
    updatedAt: null,
  };
}

export async function updateUserTheme(uid: string, theme: ThemeMode): Promise<void> {
  const userPath = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      theme: sanitizeTheme(theme),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, userPath);
  }
}

export async function updateUserAutoRemember(
  uid: string,
  autoRemember: boolean
): Promise<void> {
  const userPath = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      autoRemember: Boolean(autoRemember),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, userPath);
  }
}

export async function updateUserProfileSettings(
  uid: string,
  input: {
    displayName: string;
    creatorFocus: string;
    theme: ThemeMode;
    autoRemember: boolean;
  }
): Promise<void> {
  const userPath = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: sanitizeDisplayName(input.displayName),
      creatorFocus: sanitizeCreatorFocus(input.creatorFocus),
      theme: sanitizeTheme(input.theme),
      autoRemember: Boolean(input.autoRemember),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, userPath);
  }
}

export async function createMemory(
  uid: string,
  input: {
    title: string;
    content: string;
    category: MemoryCategory;
    tags: string[];
    pinned: boolean;
    sourceConversationId?: string;
  }
): Promise<string> {
  const memoryId = generateSafeId('mem');
  const path = `users/${uid}/memories/${memoryId}`;
  const clean = sanitizeMemoryPayload(input);

  try {
    await setDoc(doc(db, 'users', uid, 'memories', memoryId), {
      ownerId: uid,
      ...clean,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  return memoryId;
}

export async function updateMemory(
  uid: string,
  memoryId: string,
  input: {
    title: string;
    content: string;
    category: MemoryCategory;
    tags: string[];
    pinned: boolean;
  }
): Promise<void> {
  const path = `users/${uid}/memories/${memoryId}`;
  const clean = sanitizeMemoryPayload(input);

  try {
    await updateDoc(doc(db, 'users', uid, 'memories', memoryId), {
      title: clean.title,
      content: clean.content,
      category: clean.category,
      tags: clean.tags,
      pinned: clean.pinned,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function toggleMemoryPin(
  uid: string,
  memoryId: string,
  pinned: boolean
): Promise<void> {
  const path = `users/${uid}/memories/${memoryId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'memories', memoryId), {
      pinned: Boolean(pinned),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteMemory(uid: string, memoryId: string): Promise<void> {
  const path = `users/${uid}/memories/${memoryId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'memories', memoryId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function seedStarterMemories(uid: string): Promise<void> {
  const path = `users/${uid}/memories`;
  try {
    const batch = writeBatch(db);
    for (const item of STARTER_CREATOR_MEMORIES) {
      const memoryId = generateSafeId('mem');
      const clean = sanitizeMemoryPayload(item);
      batch.set(doc(db, 'users', uid, 'memories', memoryId), {
        ownerId: uid,
        ...clean,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function createConversationWithUserMessage(
  uid: string,
  userContent: string
): Promise<{ conversationId: string; messageId: string; title: string }> {
  const conversationId = generateSafeId('conv');
  const messageId = generateSafeId('msg');
  const cleanContent = sanitizeMessageContent(userContent);
  const title = sanitizeConversationTitle(
    cleanContent.length > 56 ? `${cleanContent.slice(0, 56)}...` : cleanContent
  );
  const preview = sanitizeConversationPreview(cleanContent);
  const path = `users/${uid}/conversations/${conversationId}`;

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'users', uid, 'conversations', conversationId), {
      ownerId: uid,
      title,
      preview,
      messageCount: 1,
      archived: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(
      doc(db, 'users', uid, 'conversations', conversationId, 'messages', messageId),
      {
        ownerId: uid,
        conversationId,
        role: 'user',
        content: cleanContent,
        recalledMemoryIds: [],
        createdAt: serverTimestamp(),
      }
    );
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  return { conversationId, messageId, title };
}

export async function appendMessageToConversation(
  uid: string,
  conversationId: string,
  nextMessageCount: number,
  role: 'user' | 'assistant',
  content: string,
  recalledMemoryIds: string[] = []
): Promise<string> {
  const messageId = generateSafeId('msg');
  const cleanContent = sanitizeMessageContent(content);
  const preview = sanitizeConversationPreview(cleanContent);
  const cleanRecalled = sanitizeRecalledIds(recalledMemoryIds);
  const path = `users/${uid}/conversations/${conversationId}/messages/${messageId}`;

  try {
    const batch = writeBatch(db);
    batch.set(
      doc(db, 'users', uid, 'conversations', conversationId, 'messages', messageId),
      {
        ownerId: uid,
        conversationId,
        role,
        content: cleanContent,
        recalledMemoryIds: cleanRecalled,
        createdAt: serverTimestamp(),
      }
    );
    batch.update(doc(db, 'users', uid, 'conversations', conversationId), {
      preview,
      messageCount: Math.min(10000, Math.max(1, Math.floor(nextMessageCount))),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }

  return messageId;
}

export async function renameConversation(
  uid: string,
  conversationId: string,
  title: string
): Promise<void> {
  const path = `users/${uid}/conversations/${conversationId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'conversations', conversationId), {
      title: sanitizeConversationTitle(title),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function archiveConversation(
  uid: string,
  conversationId: string
): Promise<void> {
  const path = `users/${uid}/conversations/${conversationId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'conversations', conversationId), {
      archived: true,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteConversationWithMessages(
  uid: string,
  conversationId: string
): Promise<void> {
  const messagesPath = `users/${uid}/conversations/${conversationId}/messages`;
  const convPath = `users/${uid}/conversations/${conversationId}`;

  let msgDocs;
  try {
    const q = query(
      collection(db, 'users', uid, 'conversations', conversationId, 'messages'),
      where('ownerId', '==', uid)
    );
    msgDocs = await getDocs(q);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, messagesPath);
  }

  try {
    const batch = writeBatch(db);
    for (const msgDoc of msgDocs.docs) {
      batch.delete(msgDoc.ref);
    }
    batch.delete(doc(db, 'users', uid, 'conversations', conversationId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, convPath);
  }
}
