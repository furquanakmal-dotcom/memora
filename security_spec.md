# Nova Security Specification (Phase 0 — Payload-First TDD)

## 1. Data Invariants
1. Every document under `/users/{userId}` and its subcollections (`memories`, `conversations`, `messages`) is strictly private to the verified owner (`request.auth.uid == userId && request.auth.token.email_verified == true`).
2. A `Memory` or `Conversation` cannot be created unless the parent `/users/{userId}` document exists and belongs to the authenticated user (Master Gate).
3. A `Message` cannot be created unless its parent `/users/{userId}/conversations/{conversationId}` exists (or is created in the same atomic batch via `existsAfter`), belongs to the authenticated user, and is not `archived`.
4. `ownerId`, `createdAt`, and `conversationId` are strictly immutable after creation.
5. All `createdAt` and `updatedAt` timestamps must match `request.time` (server timestamps only).
6. Once a `Conversation` transitions to `archived: true`, it is terminally locked against further edits or new messages.
7. All strings and arrays enforce strict upper bounds (`tags.size() <= 8`, `recalledMemoryIds.size() <= 12`, `title <= 140`, `content <= 4000` for memories and `<= 16000` for messages) and all document IDs match `^[a-zA-Z0-9_\-]+$` (`<= 128` chars).
8. Every `allow list` rule enforces `resource.data.ownerId == request.auth.uid` without delegating query security to the client and without O(n) `get()` calls.

## 2. The "Dirty Dozen" Malicious Payloads
1. **Unverified Email Write**: Auth token has `email_verified: false` attempting to create `/users/u1/memories/m1`.
2. **Cross-Tenant Read/List**: User `u2` attempting `get` or `list` on `/users/u1/memories`.
3. **Owner Spoofing**: User `u1` creating a memory at `/users/u1/memories/m1` with `ownerId: "u2"`.
4. **Shadow / Ghost Field Injection**: User `u1` creating a memory with an extra unallowed key `isAdmin: true` or `systemScore: 99`.
5. **ID Poisoning**: User `u1` creating a memory with a 200-character or invalid-symbol document ID (`bad$id!...`).
6. **Client Timestamp Forgery**: User `u1` creating a memory with a backdated `createdAt` instead of `request.time`.
7. **Immutable Field Mutation**: User `u1` updating a memory and changing `createdAt` or `ownerId`.
8. **Array Overflow (Denial of Wallet)**: User `u1` creating a memory with 15 `tags` (exceeds max 8) or non-string first tag element (`[123]`).
9. **Value Poisoning on Allowed Key**: User `u1` updating a memory's `title` to a 500-char string or boolean `true`.
10. **Orphaned Message Write**: User `u1` writing a message to a non-existent `conversationId`.
11. **Terminal State Violation**: User `u1` updating `title` or appending a message to a conversation where `archived: true`.
12. **Message Mutation Attempt**: User `u1` attempting to `update` an append-only message document in `/users/u1/conversations/c1/messages/msg1`.
