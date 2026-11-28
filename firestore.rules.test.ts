/**
 * Phase 0 Security Verification Suite — Nova Firestore Rules
 *
 * Verifies that all 12 "Dirty Dozen" adversarial payloads defined in security_spec.md
 * are rejected (PERMISSION_DENIED) by firestore.rules.
 *
 * Can be executed against the Firebase Emulator Suite with @firebase/rules-unit-testing.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  operation: 'create' | 'update' | 'get' | 'list';
  path: string;
  auth: { uid: string; email_verified: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_PAYLOADS: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Unverified Email Write',
    operation: 'create',
    path: 'users/u1/memories/mem_unverified',
    auth: { uid: 'u1', email_verified: false },
    payload: {
      ownerId: 'u1',
      title: 'Unverified note',
      content: 'Should be rejected because email is not verified.',
      category: 'idea',
      tags: ['test'],
      pinned: false,
      sourceConversationId: '',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Cross-Tenant Read',
    operation: 'get',
    path: 'users/u1/memories/mem_1',
    auth: { uid: 'u2', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Owner Spoofing',
    operation: 'create',
    path: 'users/u1/memories/mem_spoof',
    auth: { uid: 'u1', email_verified: true },
    payload: {
      ownerId: 'u2',
      title: 'Spoofed owner',
      content: 'Attempting to claim another user as owner.',
      category: 'preference',
      tags: [],
      pinned: false,
      sourceConversationId: '',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Shadow Field Injection',
    operation: 'create',
    path: 'users/u1/memories/mem_shadow',
    auth: { uid: 'u1', email_verified: true },
    payload: {
      ownerId: 'u1',
      title: 'Shadow field test',
      content: 'Injects unallowed key isVerified.',
      category: 'project',
      tags: [],
      pinned: false,
      sourceConversationId: '',
      isVerified: true,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'ID Poisoning',
    operation: 'create',
    path: `users/u1/memories/${'a'.repeat(160)}`,
    auth: { uid: 'u1', email_verified: true },
    payload: {
      ownerId: 'u1',
      title: 'Oversized ID',
      content: 'Document ID exceeds 128 char limit.',
      category: 'idea',
      tags: [],
      pinned: false,
      sourceConversationId: '',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Client Timestamp Forgery',
    operation: 'create',
    path: 'users/u1/memories/mem_forged_time',
    auth: { uid: 'u1', email_verified: true },
    payload: {
      ownerId: 'u1',
      title: 'Backdated memory',
      content: 'Uses forged timestamp instead of serverTimestamp().',
      category: 'idea',
      tags: [],
      pinned: false,
      sourceConversationId: '',
      createdAt: new Date('2020-01-01T00:00:00Z'),
      updatedAt: new Date('2020-01-01T00:00:00Z'),
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Immutable Field Mutation',
    operation: 'update',
    path: 'users/u1/memories/mem_1',
    auth: { uid: 'u1', email_verified: true },
    payload: {
      ownerId: 'u2',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Array Overflow & Type Poisoning',
    operation: 'create',
    path: 'users/u1/memories/mem_tags_overflow',
    auth: { uid: 'u1', email_verified: true },
    payload: {
      ownerId: 'u1',
      title: 'Too many tags',
      content: 'Exceeds max 8 tags.',
      category: 'idea',
      tags: ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10'],
      pinned: false,
      sourceConversationId: '',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Value Poisoning on Allowed Key',
    operation: 'update',
    path: 'users/u1/memories/mem_1',
    auth: { uid: 'u1', email_verified: true },
    payload: {
      title: 'x'.repeat(250),
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Orphaned Message Write',
    operation: 'create',
    path: 'users/u1/conversations/nonexistent_conv/messages/msg_orphan',
    auth: { uid: 'u1', email_verified: true },
    payload: {
      ownerId: 'u1',
      conversationId: 'nonexistent_conv',
      role: 'user',
      content: 'Hello from nowhere',
      recalledMemoryIds: [],
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Terminal State Violation on Archived Conversation',
    operation: 'update',
    path: 'users/u1/conversations/conv_archived',
    auth: { uid: 'u1', email_verified: true },
    payload: {
      title: 'Trying to rename archived thread',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Append-Only Message Mutation Attempt',
    operation: 'update',
    path: 'users/u1/conversations/conv_1/messages/msg_1',
    auth: { uid: 'u1', email_verified: true },
    payload: {
      content: 'Rewriting conversation history',
    },
    expected: 'PERMISSION_DENIED',
  },
];
