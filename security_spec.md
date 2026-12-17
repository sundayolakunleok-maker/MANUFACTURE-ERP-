# Security Specification — Manufacturing ERP

## 1. Core Data Invariants
1. **Verified & Provisioned Identity Gate**: Google Sign-In admin bootstrap requires `request.auth.token.email_verified == true`. Plant access requires either the verified Executive Director email (`sundayolakunleok@gmail.com`) or an `'Active'` `/members/{request.auth.uid}` record provisioned by the Executive Director / Administration.
2. **Hierarchical RBAC Enforcement**:
   - **Superadmin (Executive Director)**: Bootstrap email (`sundayolakunleok@gmail.com`) or `/superadmins/{uid}`. Full plant governance, including provisioning Username/Email + Password worker accounts, assigning/removing `Superadmin` and `Admin` roles, and removing members.
   - **Admin (Admin Department)**: `/admins/{uid}` + active `/members/{uid}`. Can configure company settings, dropdown lists, audit logs, backups, approve non-admin roles (`Manager`, `Operator`, `QC`, `User`), and delete operational records.
   - **Operator, QC, Manager, User**: Role-scoped write permissions enforced in `firestore.rules` (`memberRoleIn(...)`), e.g. `Operator` can log production orders, inventory movements, and machine maintenance; `QC` can inspect and record quality control verdicts; `Manager` can manage operations & procurement.
3. **Zero Plaintext Passwords in Firestore**: Worker passwords are never written to Firestore; they are provisioned directly into Firebase Authentication via an isolated secondary Auth instance and can be reset via email or changed by the signed-in worker.
4. **PII Isolation**: User emails/phones/departments live under `/users/{userId}/private/{docId}`, Employee contact details live under `/employees/{employeeId}/private/{docId}`, and Supplier contact details live under `/suppliers/{supplierId}/private/{docId}`, readable/writable only by `isSelfUid`/`isOwner` or `isAdmin`.
5. **Domain Integrity**:
   - `production_orders`: `plannedQty >= 0 && actualQty >= 0`; terminal states (`Completed`, `Cancelled`) locked against non-admin edits.
   - `quality_control`: `qtyChecked >= 0 && qtyDefective >= 0 && qtyDefective <= qtyChecked`.
   - `inventory_transactions`: `quantity > 0`, append-only (`update` disabled, `delete` Admin-only), referencing existing `items/{itemId}` on `create`.
   - `purchases`: `quantity > 0 && unitPrice >= 0 && totalCost >= 0`.
   - `expenses`: `amount > 0`; terminal states (`Paid`, `Rejected`) locked against non-admin edits.
   - `audit_logs`: strictly append-only (`update` and `delete` always denied).
6. **Strict Key & Timestamp Discipline**: Every `create` enforces `hasAll` + `hasOnly` and `createdAt == request.time`; every `update` enforces `isValid[Entity]` + `affectedKeys().hasOnly(...)` + immutable `ownerId` and `createdAt`.
7. **Path & Size Guards**: Every single-document ID path matches `^[a-zA-Z0-9_-]{1,128}$` and every string field enforces explicit `.size() <= MAX`.
