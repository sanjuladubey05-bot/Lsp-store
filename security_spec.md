# Security Specification & Red Team Audit (`security_spec.md`)

## Phase 0: Data Invariants

1. **Master Gate & Relational Sync**:
   - Subcollections `/users/{userId}/private/{docId}` and `/users/{userId}/savedAccounts/{accountId}` require that the parent `/users/{userId}` document exists and its `uid` matches `request.auth.uid` (or `isAdmin()`).
2. **Self-Role Escalation Prevention**:
   - Customers creating `/users/{userId}` MUST set `role == 'customer'` and `status == 'active'`, unless `isAdmin()`.
3. **PII Isolation**:
   - Customer email and phone number reside in `/users/{userId}/private/{docId}`, never in `/users/{userId}`, and are readable strictly by `isOwner(userId)` or `isAdmin()`.
4. **Order Integrity & Terminal State Locking**:
   - Customers creating `/orders/{orderId}` must set `userId == request.auth.uid`, `paymentStatus == 'PENDING'`, `orderStatus == 'PENDING_PAYMENT'`, and `createdAt == request.time`.
   - Once an order reaches a terminal state (`COMPLETED`, `CANCELLED`, `REFUNDED`), non-admin updates are locked.
   - Customers cannot self-mark orders as `PAYMENT_VERIFIED` or `COMPLETED` via client updates; only admins or server-verified operations can transition payment/supplier states.
5. **Query Enforcer**:
   - Every `allow list` on private collections (`/orders`, `/tickets`) strictly checks `resource.data.userId == request.auth.uid || isAdmin()`.
6. **Temporal Integrity**:
   - All `createdAt` and `updatedAt` timestamps on write operations must equal `request.time`.

## The "Dirty Dozen" Adversarial Payloads

1. **Payload 1 (Privilege Escalation on User Create)**:
   `{ uid: "attacker_1", displayName: "Hacker", role: "admin", status: "active", createdAt: request.time, updatedAt: request.time }` -> Rejected (`role == 'customer'` required for non-admins).
2. **Payload 2 (Shadow Field Injection on Order Create)**:
   `{ ...validOrder, isVerifiedAdminOverride: true }` -> Rejected (`data.keys().hasOnly(...)` blocks shadow keys).
3. **Payload 3 (Unverified Admin Email Spoof)**:
   Auth token has `email: "sanjuladubey05@gmail.com"` with `email_verified: false` attempting to write `/games/valorant` -> Rejected (`request.auth.token.email_verified == true` is enforced).
4. **Payload 4 (PII Cross-User Read)**:
   User `user_b` attempts `get(/users/user_a/private/info)` -> Rejected (`isOwner(userId) || isAdmin()` required).
5. **Payload 5 (Order Status Shortcutting on Create)**:
   Customer creates order with `orderStatus: "COMPLETED"` and `paymentStatus: "VERIFIED"` -> Rejected (create rule mandates `orderStatus == 'PENDING_PAYMENT'` and `paymentStatus == 'PENDING'`).
6. **Payload 6 (Terminal State Mutation)**:
   Customer attempts to update an order whose `existing().orderStatus == 'COMPLETED'` -> Rejected (terminal state lock + action allowlist).
7. **Payload 7 (ID Poisoning / 2KB Document ID)**:
   Path variable `{orderId}` with 2048 chars or special characters `$#@!` -> Rejected (`isValidId()` enforces `<= 128` chars and `^[a-zA-Z0-9_\-]+$`).
8. **Payload 8 (Orphaned Subcollection Write)**:
   User writes `/users/user_a/savedAccounts/acc_1` when `/users/user_a` does not exist -> Rejected (`exists()` / `get()` Master Gate check on parent `/users/{userId}`).
9. **Payload 9 (Unauthorized Order List Scraping)**:
   Authenticated user runs `getDocs(collection(db, 'orders'))` without filtering by `userId` -> Rejected (`allow list` checks `resource.data.userId == request.auth.uid`).
10. **Payload 10 (Immutable Field Tampering on Ticket Update)**:
    Customer updates `createdAt` or `userId` on `/tickets/{ticketId}` -> Rejected (`incoming().userId == existing().userId && incoming().createdAt == existing().createdAt`).
11. **Payload 11 (Forged Client Timestamp)**:
    Customer submits `createdAt: Timestamp(2020, 1, 1)` -> Rejected (`incoming().createdAt == request.time`).
12. **Payload 12 (Value Poisoning on Update)**:
    Customer updates `subject` on `/tickets/{ticketId}` with a 50,000-character string -> Rejected (`isValidSupportTicket(incoming())` wraps the update block and enforces `.size() <= 140`).

## Phase 5: Red Team Conflict Report

- `/games/{gameId}` & `/packages/{packageId}`: Publicly readable catalog; writes restricted strictly to `isAdmin()` with full `isValidGame` / `isValidGamePackage` schema and key validation.
- `/users/{userId}`: Non-PII public profile; `create` enforces `role == 'customer'`; `update` enforces `affectedKeys().hasOnly(['displayName', 'updatedAt'])` for owners.
- `/users/{userId}/private/{docId}`: Split-collection PII isolation; Master Gate checks parent `/users/{userId}`; `read` and `write` restricted to `isOwner(userId) || isAdmin()`.
- `/users/{userId}/savedAccounts/{accountId}`: Master Gate checks parent `/users/{userId}`; `isValidSavedGameAccount` enforces strict bounds.
- `/orders/{orderId}`: `allow list` enforces `resource.data.userId == request.auth.uid || isAdmin()`; customers can only cancel their own `PENDING_PAYMENT` orders (`orderStatus == 'CANCELLED'`), while admins can transition fulfilment statuses.
- `/tickets/{ticketId}`: `allow list` enforces `resource.data.userId == request.auth.uid || isAdmin()`; terminal state `CLOSED` is locked for non-admins.
