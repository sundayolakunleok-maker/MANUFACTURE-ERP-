# Security Specification — Manufacturing ERP

## 1. Core Data Invariants
1. **Verified & Provisioned Identity Gate**: Google Sign-In admin bootstrap requires `request.auth.token.email_verified == true`. Plant access requires either the verified Executive Director email (`sundayolakunleok@gmail.com`) or an `'Active'` `/members/{request.auth.uid}` record provisioned by the Executive Director / Administration.
2. **Hierarchical RBAC Enforcement**:
   - **Superadmin (Executive Director)**: Bootstrap email (`sundayolakunleok@gmail.com`) or `/superadmins/{uid}`. Final approving authority for all Goods Releases, Incoming Customer Payments, Outgoing Payments, Expenses, Purchase Requests, Refunds/Reversals, and Credit Limit Exceptions. Can provision worker credentials and assign/revoke `Superadmin` and `Admin` roles.
   - **Admin (Head of Administration)**: `/admins/{uid}` + active `/members/{uid}`. Coordinates Customer Management, Sales Orders, Receipts, Purchases, Expenses, and submits Goods Release, Payment, Expense, and Purchase approval requests. Strictly blocked by `firestore.rules` and UI from approving restricted financial/release requests or granting `Superadmin`/`Admin` roles.
   - **FinanceOfficer (Accountant / Finance Officer)**: Prepares customer/outgoing payments, manages customer statements & customer financial reports, executes/reconciles ED-approved outgoing payments and approved expenses. Cannot approve own or others' financial requests.
   - **WarehouseOfficer (Storekeeper / Warehouse Officer)**: Views and dispatches ONLY ED-approved Goods Release Requests (`status == 'Approved' && stockDeducted == false`), creating a single atomic `SALE` inventory deduction (`stockDeducted = true`, `status = 'Completed'`). Cannot approve releases or dispatch Pending/Rejected requests.
   - **SalesOfficer**: Manages Customers, creates Sales Orders & Invoices, views Receipts & Statements, submits Sales Orders for Goods Release approval. Cannot approve payments, refunds, or release inventory.
   - **Operator, QC, Manager, User**: Role-scoped write permissions enforced in `firestore.rules` (`memberRoleIn(...)`).
3. **Zero Plaintext Passwords in Firestore**: Worker passwords are never written to Firestore; they are provisioned directly into Firebase Authentication via an isolated secondary Auth instance.
4. **PII Isolation**: Private contact fields (`email`, `phone`, `address`) live in isolated `/private/{docId}` subcollections for `users`, `employees`, `suppliers`, and `customers`, readable/writable strictly by authorized roles (`isAdmin()` or `SalesOfficer`/`FinanceOfficer` for customers). Plain `Operator`/`QC`/`User` roles cannot read customer PII.
5. **Financial, Stock & Approval Integrity**:
   - `sales_orders`: Trusted deterministic calculation (`grandTotal >= 0`, `amountPaid >= 0 && amountPaid <= grandTotal`, `outstandingAmount` reconciles with `grandTotal - amountPaid`). Only ED (`isSuperadmin()`) payment/refund transactions mutate `amountPaid` and `outstandingAmount`.
   - `customer_payments`: Non-ED callers can only create `'Pending Approval'` requests (`status == 'Pending Approval'`). Unverified/pending payments never reduce customer debt or issue Payment/Sales Receipts. Only ED (`isSuperadmin()`) can approve/reject.
   - `goods_releases`: Stock deduction happens ONCE upon authorized warehouse dispatch of an ED-approved release (`existing().status == 'Approved' && existing().stockDeducted == false`). Rejected or Pending releases cannot touch `inventory_transactions`.
   - `outgoing_payments` & `expenses`: Non-ED users cannot create directly as `'Approved'` or `'Paid'`; payment execution (`Processing`/`Completed`/`Paid`) requires prior ED approval. Pending/rejected expenses are excluded from confirmed financial reports.
   - `purchase_requests`: Cannot convert to a Purchase Order (`purchases`) until `status == 'Approved'` by ED.
   - `receipts`: Reprints only increment `reprintCount` by `+1`; monetary totals, items, and stock cannot be altered.
   - `customer_ledger`, `approval_audit_logs`, `audit_logs`, `idempotency_keys`: Strictly append-only/immutable (`allow update: if false; allow delete: if false;`).
6. **Strict Key & Timestamp Discipline**: Every `create` enforces `hasAll` + `hasOnly` and `createdAt == request.time`; every `update` enforces `isValid[Entity]` + `affectedKeys().hasOnly(...)` + immutable `ownerId` and `createdAt`.
7. **Path & Size Guards**: Every single-document ID path matches `^[a-zA-Z0-9_-]{1,128}$` and every string field and bounded array (`<= 50`) enforces explicit size constraints.

## 2. Adversarial Payload Matrix ("Dirty Dozen" Security Checks)
1. **Self-Assigned Executive Director**: Non-bootstrap user writes `members/{uid}` with `role: 'Superadmin'` or `admins/{uid}`/`superadmins/{uid}` -> DENIED.
2. **Head of Admin Self-Approval**: Admin (`!isSuperadmin()`) attempts to update `customer_payments/{id}`, `goods_releases/{id}`, `outgoing_payments/{id}`, `purchase_requests/{id}`, or `refund_requests/{id}` to `status: 'Approved'` -> DENIED.
3. **Skip Approval on Expense Creation**: Admin/Finance/Manager creates `/expenses/{id}` directly with `status: 'Approved'` or `status: 'Paid'` -> DENIED.
4. **Unapproved Goods Dispatch**: WarehouseOfficer updates `goods_releases/{id}` with `status: 'Pending Approval'` -> `status: 'Completed', stockDeducted: true` -> DENIED.
5. **Double Stock Deduction**: WarehouseOfficer attempts second dispatch on `goods_releases/{id}` where `existing().stockDeducted == true` -> DENIED.
6. **Duplicate Payment / Double Posting**: Updating an already `'Approved'` `customer_payments/{id}` -> DENIED.
7. **Tampered Sale Totals**: Client submits `sales_orders/{id}` with `grandTotal: 1000`, `amountPaid: 0`, `outstandingAmount: 0` -> DENIED.
8. **Unapproved PO Conversion**: Admin marks `purchase_requests/{id}` `status: 'Completed'` with `convertedPoId` while `existing().status != 'Approved'` -> DENIED.
9. **Unauthorized Customer PII Read**: Operator/QC reads `customers/{id}/private/contact` -> DENIED.
10. **Ledger / Approval Audit Tampering**: Any user updates or deletes `customer_ledger/{id}`, `approval_audit_logs/{id}`, or `audit_logs/{id}` -> DENIED.
11. **Shadow Field Injection on Receipts / Invoices**: Modifying `grandTotal`, `amountPaid`, or `items` during a `receipts/{id}` reprint -> DENIED.
12. **Idempotency Replay**: Re-creating an existing `idempotency_keys/{keyId}` -> DENIED (`create` only, no overwrite).
