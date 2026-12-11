# NIQ Security Specification

## 1. Data Invariants
1. **Identity Integrity**: Every user-authored record (`posts`, `stories`, `reels`, `comments`, `likes`, `messages`, `notifications`, `reports`, `virtualStudios`) must set `authorId`/`senderId`/`actorId`/`reporterId`/`ownerId` equal to `request.auth.uid` on creation and preserve it immutably on update.
2. **PII Isolation**: User email addresses live exclusively in `/users/{userId}/private/info`, readable and writable only by `request.auth.uid == userId`.
3. **Private Account Access**: Private account posts are restricted to followers or the author; follow requests for private accounts must be accepted by the target user before follow edges are created.
4. **Master Gate for Conversations**: Messages in `/conversations/{conversationId}/messages/{messageId}` require reading the parent conversation document via `get()` and verifying `request.auth.uid in parent.participantIds`.
5. **Temporal Integrity**: `createdAt` and `updatedAt` fields must equal `request.time` on creation, and `updatedAt == request.time` on update. Story `expiresAt` must be bounded within 25 hours of `request.time`.
6. **Virtual Stats Isolation**: `/virtualStudios/{studioId}` documents are strictly private to `ownerId == request.auth.uid`, enforce `isVirtualDemo == true`, and can never write into real user or post counters.

## 2. Dirty Dozen Adversarial Payloads
1. **Identity Spoofing on Post**: `{ authorId: "victim_uid", ... }` by attacker -> `PERMISSION_DENIED`.
2. **Ghost Field Injection on Profile Update**: `{ isVerified: true, bio: "hi" }` -> `PERMISSION_DENIED` (blocked by `affectedKeys().hasOnly(...)`).
3. **PII Blanket Read**: Authenticated non-owner reads `/users/victim_uid/private/info` -> `PERMISSION_DENIED`.
4. **Unverified Email Write**: Token with `email_verified: false` attempts creating a post -> `PERMISSION_DENIED`.
5. **Resource Poisoning via Giant ID**: Create `/posts/aaaa... (2KB)` -> `PERMISSION_DENIED` (`isValidId` max 128).
6. **Fake Follower Count Inflation**: Update `/users/victim/followersCount` without atomic `existsAfter` follower edge -> `PERMISSION_DENIED`.
7. **Unauthorized Group Chat Read**: Non-participant reads `/conversations/{id}/messages/{msgId}` -> `PERMISSION_DENIED`.
8. **Backdated Timestamp Spoof**: Create post with `createdAt` in 2020 -> `PERMISSION_DENIED` (`createdAt == request.time`).
9. **Immutable Author Tampering**: Update post attempting to change `authorId` -> `PERMISSION_DENIED`.
10. **Notification Enumeration**: User A lists notifications where `recipientId == "user_b"` -> `PERMISSION_DENIED`.
11. **Virtual Studio Contamination**: Create `virtualStudios` doc with `isVirtualDemo: false` or `ownerId != auth.uid` -> `PERMISSION_DENIED`.
12. **Unbounded Participant List**: Create conversation with 50 participant IDs -> `PERMISSION_DENIED` (`size() <= 25`).
