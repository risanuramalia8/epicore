# Security Specification & Payload-First TDD — PRODI MANAGEMENT SYSTEM

## 1. Data Invariants
1. **Single-Tenant Study Program Lock**: Every institutional document must carry `prodiId == "d3-pengawasan-epidemiologi"`. Cross-prodi or missing `prodiId` writes are rejected.
2. **Verified Identity & Active RBAC Gate**: No anonymous or unverified email (`email_verified != true`) may read or write any study program data. Newly registered non-admin users default to `status == "pending"` and cannot elevate their own `role` or `status`.
3. **Bootstrapped Super Admin**: `risanuramalia8@gmail.com` (verified) is bootstrapped as `Super Admin`.
4. **PII Isolation**: `users/{userId}` contains `email`, `phone`, `nip` and is strictly readable only by the document owner or `Super Admin` / `Admin Program Studi` / `Kaprodi`. Non-PII PIC selection uses `userDirectory/{userId}`.
5. **Temporal & Audit Integrity**: `createdAt == request.time`, `createdBy == request.auth.uid` on create; `createdAt`, `createdBy`, `prodiId` immutable on update; `updatedAt == request.time` and `updatedBy == request.auth.uid` on update.
6. **Immutable Audit Trail**: `activityLogs` is append-only (`create` allowed for active staff with `actorUid == request.auth.uid`, `update` and `delete` denied).
7. **No Base64 Blobs / Oversized Payloads**: All string fields have strict `.size()` bounds; binary files must be stored in Firebase Storage and only metadata + `fileUrl` stored in Firestore.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Self-Privilege Escalation**: User creates `users/{uid}` with `role: "Super Admin"`, `status: "active"`.
2. **Role Mutation on Self-Update**: Active `Dosen/Tim` updates `users/{uid}` changing `role` to `"Kaprodi"`.
3. **Unverified Email Spoofing**: Request with `email: "risanuramalia8@gmail.com"` and `email_verified: false`.
4. **Pending User Data Read**: User with `status: "pending"` attempts `list` on `/programWorks`.
5. **Shadow / Ghost Field Injection**: Active user creates `/programWorks/{id}` with extra field `adminOverride: true`.
6. **ID Poisoning**: User attempts write to `/programWorks/invalid..id!@#` or >128 chars.
7. **Cross-Prodi Tenant Injection**: User creates `/performanceIndicators/{id}` with `prodiId: "prodi-lain"`.
8. **Timestamp Forgery**: User creates `/agendas/{id}` with backdated `createdAt` (`!= request.time`).
9. **Immutable Field Tampering**: User updates `/programWorks/{id}` changing `createdBy` or `createdAt`.
10. **PII Scraping**: `Dosen/Tim` attempts `get` or `list` on another user's `/users/{otherUid}`.
11. **Audit Log Tampering**: Even `Super Admin` attempts `update` or `delete` on `/activityLogs/{logId}`.
12. **Blanket Query Without Scope**: Query on `/notifications` without scoping or reading another user's notification (`targetUid != request.auth.uid`).
