# Security Specification — Cryptid Archives

## 1. Data Invariants
1. **Default Deny**: Every unmatched path is denied read and write access.
2. **PII Isolation**: User profile documents (`/users/{userId}`) contain `email` and are strictly readable only by `ownerId == request.auth.uid` or verified admin.
3. **No Self-Assigned Roles**: Users cannot modify `/admins/*` or set `membershipTier` to anything other than `'free'` on creation.
4. **Moderation Integrity**: Community sighting submissions (`/submissions/{id}`) must always be created with `status == 'pending_review'` and `ownerId == request.auth.uid`. Non-admin users may never approve, verify, or alter moderator notes.
5. **Public Visibility Gate**: Public queries on `/submissions` only expose documents with `status == 'approved'`. Unreviewed submissions remain visible strictly to their owner and verified admins.
6. **Immutable Audit Trail**: `/audit_logs` records can only be created by verified admins and can never be updated or deleted.
7. **Timestamp & ID Integrity**: All `createdAt`/`updatedAt` timestamps must match `request.time`; all document IDs must match `^[a-zA-Z0-9_\-]+$` and be `<= 128` chars.
8. **Admin Verification**: Bootstrapped admin check strictly requires `request.auth.token.email_verified == true` AND `request.auth.token.email == 'vincisreptiles@gmail.com'`, or existence in `/admins/$(request.auth.uid)`.

## 2. Dirty Dozen Adversarial Payloads (all MUST yield `PERMISSION_DENIED`)
1. **Self-Admin Spoof**: Signed-in user writes `/admins/<uid>`.
2. **Unverified Admin Email Spoof**: User with `email: 'vincisreptiles@gmail.com'`, `email_verified: false` reads `/audit_logs`.
3. **PII Read Leak**: User A calls `get /users/<userB>`.
4. **Shadow Field Injection**: User creates `/collections/c1` with extra key `isVerified: true`.
5. **Submission Auto-Approve**: User creates `/submissions/s1` with `status: 'approved'`.
6. **Owner Spoofing**: User A creates `/notes/n1` with `ownerId: '<userB>'`.
7. **ID Poisoning**: User writes `/collections/` with a 500-character document ID containing spaces/symbols.
8. **Oversized Note Body**: User writes `/notes/n1` with `content` of 10,000 characters.
9. **Audit Tampering**: Admin attempts to `update` or `delete` `/audit_logs/l1`.
10. **Client Timestamp Forgery**: User creates `/collections/c1` with backdated `createdAt`.
11. **Tier Escalation**: User creates `/users/<uid>` with `membershipTier: 'archivist_preview'`.
12. **Blanket Unreviewed List**: Anonymous or non-owner user queries `/submissions` without `where('status', '==', 'approved')` or `where('ownerId', '==', uid)`.
