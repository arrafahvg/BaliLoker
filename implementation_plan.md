# Implementation Plan: Payments & Refunds Management

Implement the full Payments & Refunds Management modules in the BaliKerja admin dashboard (`/admin/payments` and `/admin/refunds`) as specified in `docs/BALI_KERJA_BUILD_SPEC.md` (§4, §5, §6, §7, §9, §36, §77, §78) and `docs/BUILD_TRACKER.md`.

## User Review Required

> [!IMPORTANT]
> - **Gateway Reconciliation**: Midtrans status check will query `GET /v2/{order_id}/status`. In local dev or when `MIDTRANS_SERVER_KEY` is not provided, the action will report that the gateway is unconfigured and allow simulated reconciliation for testing.
> - **Manual Refund Workflow**: For payment methods where the provider does not support automated API refunds (such as QRIS and Bank Transfer / Virtual Account), the admin will have a "Mark Manually Refunded" action that captures reference/transfer notes, moves status to `COMPLETED`, updates payment to `REFUNDED`, and logs to `audit_logs`.
> - **Admin Roles**: The `ADMIN` role will be granted `"payments"` and `"refunds"` permissions alongside `FINANCE` and `SUPER_ADMIN`.

## Proposed Changes

### Authorization & Gateway Integration

#### [MODIFY] [admin-auth.ts](file:///c:/Users/user/Documents/BaliLoker/web/lib/admin-auth.ts)
- Update `ROLE_PERMISSIONS` so the `ADMIN` role includes `"payments"` and `"refunds"` capabilities (in addition to `FINANCE` and `SUPER_ADMIN`).

#### [MODIFY] [midtrans.ts](file:///c:/Users/user/Documents/BaliLoker/web/lib/payment/midtrans.ts)
- Enhance `getStatus(externalId)` to return a structured status result (transaction status, status code, payment type, gross amount, settlement time) rather than just a plain string.
- Provide graceful error information when keys are missing or orders are not found on the gateway.

---

### Payments Management Module (`/admin/payments`)

#### [NEW] [web/app/admin/(dashboard)/payments/page.tsx](file:///c:/Users/user/Documents/BaliLoker/web/app/admin/(dashboard)/payments/page.tsx)
- Server Component that enforces `requireAdmin("payments")`.
- Fetches payments joined with `job_submissions` and `jobs`.
- Computes aggregate economics for summary KPI cards:
  - **Gross Revenue**: Total collected from `PAID` payments.
  - **Pending Volume**: Total IDR and count of `PENDING` payments.
  - **Estimated Gateway Fees**: Based on payment type rates (QRIS 0.7%, GoPay 2%, VA fixed Rp4,000).
  - **Refunded Total**: Sum of refunded IDR.
  - **Net Revenue**: Gross Revenue - Estimated Fees - Refunds (§4, §36).
- Supports search and filter params: `status`, `paymentType`, `q` (order ID, company, job title, contact email), and `page`.

#### [NEW] [web/app/admin/(dashboard)/payments/PaymentsList.tsx](file:///c:/Users/user/Documents/BaliLoker/web/app/admin/(dashboard)/payments/PaymentsList.tsx)
- Interactive client component matching BaliKerja UI conventions:
  - Economics summary cards with clear metrics.
  - Filter tabs: `All`, `PAID`, `PENDING`, `FAILED`, `EXPIRED`, `REFUND_REQUESTED`, `REFUNDED`.
  - Search input with debounce/submit.
  - Payments table displaying Order ID, Date, Company & Job Title, Payer Contact, Amount, Method, and Status Badge.
  - **Reconcile Action**: Trigger gateway check via server action to detect discrepancies and synchronize database status.
  - **Details Drawer / Modal**: View full transaction metadata, webhook payloads, and timestamp history.
  - Pagination controls.

---

### Refunds Management Module (`/admin/refunds`)

#### [NEW] [web/app/admin/(dashboard)/refunds/page.tsx](file:///c:/Users/user/Documents/BaliLoker/web/app/admin/(dashboard)/refunds/page.tsx)
- Server Component enforcing `requireAdmin("refunds")`.
- Fetches refunds joined with `payments`, `job_submissions`, and `jobs`.
- Computes summary counts and volume:
  - **Total Completed Refunds**: Amount & count.
  - **Pending / Processing**: Amount & count awaiting gateway or manual action.
  - **Manual Action Required / Failed**: Count needing urgent intervention.
- Supports search and filter params: `status`, `q`, and `page`.

#### [NEW] [web/app/admin/(dashboard)/refunds/RefundsList.tsx](file:///c:/Users/user/Documents/BaliLoker/web/app/admin/(dashboard)/refunds/RefundsList.tsx)
- Interactive client component:
  - Summary KPI cards for refunds.
  - Status tabs: `All`, `REQUESTED`, `PROCESSING`, `COMPLETED`, `FAILED`.
  - Search by Refund ID, Payment Order ID, Company, Job Title, or Contact.
  - Refunds table showing Refund ID, Original Order ID, Company, Reason, Amount, Status, and Timestamps.
  - **Reconcile Action**: Query gateway for refund settlement status.
  - **Mark Manually Refunded Action**: Dialog allowing admin/finance to enter reference note (e.g. bank transfer proof) and mark `COMPLETED`.
  - **Retry Refund Action**: Retry sending refund to payment gateway if in `REQUESTED` or `FAILED`.
  - Pagination controls.

---

### Server Actions & Audit Logging

#### [MODIFY] [actions.ts](file:///c:/Users/user/Documents/BaliLoker/web/app/admin/(dashboard)/actions.ts)
- Add payment & refund server actions with strict role authorization and audit logging:
  - `reconcilePaymentAction(paymentId: string)`: checks gateway status, updates payment and job status if settled/expired, logs `RECONCILE_PAYMENT` to `audit_logs`, and revalidates paths.
  - `reconcileRefundAction(refundId: string)`: checks gateway status for refund, updates refund and payment if finalized, logs `RECONCILE_REFUND` to `audit_logs`.
  - `markRefundManualAction(refundId: string, referenceNote: string)`: sets refund to `COMPLETED`, payment to `REFUNDED`, records reference note in `raw_payload`, and logs `MANUAL_REFUND_COMPLETED` to `audit_logs`.
  - `retryRefundAction(refundId: string)`: re-attempts provider refund call for `REQUESTED` or `FAILED` refunds.

---

### Documentation & Tracker

#### [MODIFY] [docs/BUILD_TRACKER.md](file:///c:/Users/user/Documents/BaliLoker/docs/BUILD_TRACKER.md)
- Update Acceptance Criteria #18 (Admin views revenue), #19 (Admin views refunds), and §77/§78 status rows.
- Record implementation commit notes and verification details.

## Verification Plan

### Automated Verification
- Run Next.js production build:
  ```bash
  cd web && npm run build
  ```
- Run ESLint to ensure clean types and code quality:
  ```bash
  cd web && npm run lint
  ```

### Functional / Manual Verification
- Test `/admin/payments`:
  - Verify page loads with KPI summary cards (Gross, Pending, Fees, Net).
  - Test status filter tabs (`All`, `PAID`, `PENDING`, `FAILED`, etc.).
  - Test search by order ID, job title, and company.
  - Test "Reconcile" action on a payment.
- Test `/admin/refunds`:
  - Verify page loads with KPI summary cards.
  - Test status filters (`REQUESTED`, `PROCESSING`, `COMPLETED`, `FAILED`).
  - Test "Mark Manually Refunded" dialog and submission.
  - Test "Reconcile" action.
- Verify `audit_logs` entries are created for reconciliation and manual refund completion.
