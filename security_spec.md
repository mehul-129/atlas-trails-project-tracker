# Atlas Trails Firestore Security Specification

## 1. Data Invariants
1. Every workspace document (`/users/{userId}`, `/users/{userId}/settings/{settingId}`, `/users/{userId}/teamMembers/{memberId}`, `/users/{userId}/projects/{projectId}`) is strictly owned by `userId == request.auth.uid` with `request.auth.token.email_verified == true`.
2. Document IDs (`userId`, `settingId`, `memberId`, `projectId`) must match `^[a-zA-Z0-9_-]+$` and be <= 128 characters.
3. No shadow/ghost fields are allowed (`keys().hasAll(...)` + `keys().hasOnly(...)` on create; `affectedKeys().hasOnly(...)` on update).
4. Timestamps (`createdAt`, `updatedAt`) must match `request.time`; `createdAt` and `userId`/`uid` are immutable after creation.
5. Arrays (`milestones`, `assignedMembers`, `customEventTypes`) are strictly bounded (`<= 30`, `<= 25`, `<= 40`) with element type checks.
6. Numerical financial fields (`totalAmount`, `advanceReceived`, `estimatedCost`, `actualCost`) must be finite non-negative numbers.

## 2. Adversarial "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated read/write to `/users/{uid}/projects/{id}` (`request.auth == null`).
2. Unverified email write (`request.auth.token.email_verified == false`).
3. Cross-tenant read or list (`request.auth.uid != userId`).
4. Identity spoofing on create (`incoming().userId != request.auth.uid`).
5. Shadow/ghost field injection (`isAdmin: true` or `extraField: 123` on create or update).
6. Oversized document ID poisoning (`projectId` > 128 chars or containing invalid chars like `$` / spaces).
7. Oversized text field DoW (`travelNotes` > 2000 chars or `name` > 200 chars).
8. Unbounded array injection (`milestones.size() > 30` or `assignedMembers.size() > 25`).
9. Array element type poisoning (`assignedMembers: [12345]`).
10. Invalid stage enum (`stage: "Deleted"`).
11. Timestamp forgery (`createdAt` or `updatedAt` != `request.time`).
12. Immutable field mutation (`userId` or `createdAt` or `id` modified on update).
