# SRMAPEXA Firestore Security Specification

## 1. Data Invariants
1. **PII Isolation**: Raw student email addresses, notification preferences, and saved resource IDs live strictly inside `/users/{userId}/private/info`, readable and writable only by `request.auth.uid == userId` or `isAdmin()`.
2. **Email Verification Gate**: All authenticated writes require `request.auth.token.email_verified == true`.
3. **Immutable Ownership & Temporal Integrity**: `ownerId` / `authorId` / `uploaderId` / `creatorId` / `reporterId` must equal `request.auth.uid` on create and remain immutable on update. `createdAt` must equal `request.time` on create and remain immutable on update; `updatedAt` must equal `request.time` on create and update.
4. **Role & Privilege Protection**: Users cannot set `isBanned` or write to `/admins/{uid}` or `/settings/{id}` or `/announcements/{id}`. Only admins (`exists(/databases/$(database)/documents/admins/$(request.auth.uid))` or verified bootstrapped admin email) can moderate content, verify resources, manage announcements, or update campus settings.
5. **Private Personal Data**: `/attendance` and `/timetable` records are strictly private to `ownerId == request.auth.uid` on both `get`, `list`, `create`, `update`, and `delete`.
6. **Master Gate & Atomicity**: Subcollections `/posts/{postId}/likes/{userId}`, `/posts/{postId}/comments/{commentId}`, and `/events/{eventId}/registrations/{userId}` verify the parent document exists via `exists()`.
7. **Classroom Privacy**: `currentClassroom` on `/users/{userId}` may only be non-empty when `privacy.shareClassroom == true` (enforced both in client and rules).

## 2. Dirty Dozen Adversarial Payloads
1. **Shadow Role Escalation**: User creates `/users/{uid}` with extra field `isAdmin: true` or `role: "admin"` -> Rejected by `hasOnly(...)`.
2. **Self-Ban Bypass**: User updates own `/users/{uid}` setting `isBanned: false` when banned -> Rejected by `affectedKeys().hasOnly(...)`.
3. **PII Cross-Read**: User B calls `get(/users/userA/private/info)` -> Rejected because `request.auth.uid != 'userA'` and not admin.
4. **Attendance Scraping**: User B calls `list(/attendance)` without `where('ownerId', '==', userB)` -> Rejected because `allow list` checks `resource.data.ownerId == request.auth.uid`.
5. **Author Spoofing on Post**: User A creates `/posts/p1` with `authorId: 'userB'` -> Rejected by `data.authorId == request.auth.uid`.
6. **Unverified Email Write**: User with `email_verified: false` creates `/posts/p1` -> Rejected by `isVerifiedUser()`.
7. **Timestamp Forgery**: User creates `/posts/p1` with `createdAt: Timestamp(2020-01-01)` -> Rejected by `data.createdAt == request.time`.
8. **ID Poisoning**: User creates `/posts/<1500_char_string>` -> Rejected by `isValidId(postId)`.
9. **Array Exhaustion**: User creates `/users/{uid}` with 200 items in `interests` -> Rejected by `interests.size() <= 10`.
10. **Friend Request Status Shortcut**: Sender updates `/friendRequests/{id}` to `status: 'accepted'` -> Rejected because only `toUid` can accept a `pending` request.
11. **Report Tampering**: Regular student updates `/reports/{id}` to `status: 'resolved'` -> Rejected because only `isAdmin()` can update reports.
12. **Verified Resource Forgery**: Regular student creates `/resources/{id}` with `verificationStatus: 'verified'` -> Rejected because non-admins may only create `'student_shared'`.
