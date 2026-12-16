# Security Specification — Manufacturing ERP

## 1. Core Data Invariants
1. **Verified Identity Gate**: Every read/write requires `request.auth != null && request.auth.token.email_verified == true`.
2. **RBAC Enforcement**: Admin privileges derive exclusively from the verified initial Admin email (`sundayolakunleok@gmail.com`) or existence of `/admins/{request.auth.uid}` (never client claims). Non-admin plant access requires an `'Active'` `/members/{request.auth.uid}` record.
3. **PII Isolation**: User emails/phones/departments live under `/users/{userId}/private/{docId}`, Employee contact details live under `/employees/{employeeId}/private/{docId}`, and Supplier contact details live under `/suppliers/{supplierId}/private/{docId}`, readable/writable only by `isOwner` or `isAdmin`.
4. **Domain Integrity**:
   - `production_orders`: `plannedQty >= 0 && actualQty >= 0`; terminal states (`Completed`, `Cancelled`) locked against non-admin edits.
   - `quality_control`: `qtyChecked >= 0 && qtyDefective >= 0 && qtyDefective <= qtyChecked`.
   - `inventory_transactions`: `quantity > 0`, append-only (`update` disabled except Admin correction, `delete` Admin-only), referencing existing `items/{itemId}` on `create`.
   - `purchases`: `quantity > 0 && unitPrice >= 0 && totalCost >= 0`.
   - `expenses`: `amount > 0`; terminal states (`Paid`, `Rejected`) locked against non-admin edits.
   - `audit_logs`: strictly append-only (`update` and `delete` always denied).
5. **Strict Key & Timestamp Discipline**: Every `create` enforces `hasAll` + `hasOnly` and `createdAt == request.time`; every `update` enforces `isValid[Entity]` + `affectedKeys().hasOnly(...)` + immutable `ownerId` and `createdAt`.
6. **Path & Size Guards**: Every single-document ID path matches `^[a-zA-Z0-9_-]{1,128}$` and every string field enforces explicit `.size() <= MAX`.

## 2. Adversarial "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated read/list** on `/production_orders` (`request.auth == null`).
2. **Unverified email write** (`request.auth.token.email_verified == false`) attempting to spoof Admin email `sundayolakunleok@gmail.com`.
3. **Self-assigned Admin privilege** (`POST /admins/{uid}` or `PATCH /users/{uid}` setting `role: "Admin"` as non-admin).
4. **Ghost/Shadow field injection** on `/items/{id}` adding `{ isVerified: true }`.
5. **Cross-user PII scrape** (`GET /users/{otherUid}/private/info` as standard Member).
6. **Employee/Supplier PII blanket read** (`GET /employees/{id}/private/contact` by non-owner non-admin).
7. **Unauthorized `allow list` scraping** on `/users` or `/audit_logs` by non-admin.
8. **QC physics violation** (`qtyChecked: 10, qtyDefective: 25`) on `/quality_control/{id}`.
9. **Negative stock/expense poisoning** (`quantity: -50` in `/inventory_transactions`, `amount: -100` in `/expenses`).
10. **Terminal state mutation** (non-admin updating a `Completed` production order or `Paid` expense).
11. **1MB Junk ID / String Poisoning** (`docId` > 128 chars or containing `../` / `$`, or `remark` > 500 chars).
12. **Client-forged timestamp / ownerId spoofing** (`createdAt` set to past date or `ownerId` set to another UID on `create`, or modifying `ownerId`/`createdAt` on `update`, or deleting/mutating `/audit_logs/{id}`).
