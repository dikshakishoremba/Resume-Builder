# Security Specification — Career Graph Resume Builder

## 1. Data Invariants
- Every `/users/{userId}` document belongs exclusively to `request.auth.uid == userId`, with `email_verified == true`.
- Every subcollection document (`roles`, `accomplishments`, `education`, `jobs`, `resumes`) MUST have `userId == userId == request.auth.uid`, and its parent `/users/{userId}` document MUST exist (`exists(...)` on single-document operations).
- Every `accomplishments` document MUST reference a `roleId` that matches the ID pattern `^[a-zA-Z0-9_\-]+$` and belongs to the same user (`/users/{userId}/roles/{roleId}`).
- Every `resumes` document MUST reference an existing `jobId` under `/users/{userId}/jobs/{jobId}`.
- Every document ID path variable and `id`/`userId` field is strictly bounded (`<= 128` chars) and validated against `^[a-zA-Z0-9_\-]+$`.
- All `createdAt` timestamps MUST equal `request.time` on creation and remain immutable on update. All `updatedAt` timestamps MUST equal `request.time` on both creation and update.
- All strings and arrays have strict upper-bound `.size()` limits to prevent storage exhaustion.

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Cross-user read**: Authenticated user B (`uidB`) tries `get(/users/uidA)` or `list(/users/uidA/roles)`.
2. **Cross-user write**: Authenticated user B tries `create(/users/uidA/roles/r1)` with `userId: 'uidA'`.
3. **Identity spoofing**: Authenticated user A tries `create(/users/uidA/roles/r1)` with `userId: 'uidB'`.
4. **Unverified email write**: Authenticated user with `email_verified: false` attempts to create `/users/{uid}`.
5. **Shadow / ghost field injection**: User A sends `{ ...validRole, isAdmin: true }` on create or update.
6. **ID poisoning**: User A attempts to write `/users/{uid}/roles/${'x'.repeat(300)}` or `/users/{uid}/roles/bad..id`.
7. **Timestamp forgery**: User A sends `createdAt: new Date('2020-01-01')` instead of `request.time`.
8. **Immutable field mutation**: User A updates `/users/{uid}/roles/r1` attempting to change `id`, `userId`, or `createdAt`.
9. **Orphaned accomplishment**: User A creates `/users/{uid}/accomplishments/a1` referencing a non-existent `roleId`.
10. **Orphaned resume**: User A creates `/users/{uid}/resumes/res1` referencing a non-existent `jobId`.
11. **Array overflow / type poisoning**: User A submits `skills` with 50 items or `tools: [12345]`.
12. **Blanket list scraping**: Any user attempts `list(/users)` without owner match.
