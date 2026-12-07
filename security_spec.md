# OpticsHub Jordan — Firestore Security Specification (Phase 0)

## 1. Data Invariants
1. **User Role Integrity**: A user registering their own profile (`users/{uid}`) can only set `role: 'customer'`. Self-escalation to `admin` or `shop_owner` on `/users/{uid}` is blocked.
2. **Tenant Ownership & Commission Lock**: A shop (`shops/{shopId}`) created by an authenticated user must have `ownerId == request.auth.uid`, `isVerified == false`, and `commissionRate == 10.0`. Shop owners cannot self-verify or alter their own `commissionRate`.
3. **Product Tenant Binding**: A product (`products/{productId}`) can only be created/updated by the verified owner of the referenced `shopId` (verified via `get(/databases/.../shops/$(shopId))`) or by a platform admin.
4. **Order & Commission Atomicity**: An order (`orders/{orderId}`) must set `customerId == request.auth.uid`, start at `status == 'pending'`, and reference a valid existing `shopId` whose `ownerId` matches `shopOwnerId`. Terminal orders (`delivered`, `cancelled`) are locked against non-admin updates.
5. **PII Isolation**: User profiles (`users`), orders (`orders`), order items (`orders/{id}/items`), commission ledger (`commission_ledger`), B2B orders (`b2b_orders`), and disputes (`disputes`) are strictly restricted to the owning customer, the owning shop merchant, or the platform admin.
6. **Verified B2B Procurement**: B2B wholesale orders (`b2b_orders/{id}`) can only be created by an authenticated user who owns or holds active `manageWholesale` membership on an existing **verified** (`isVerified == true`) optical shop.
7. **Deterministic Tenant Staff RBAC**: Staff memberships (`memberships/{businessId}__{userId}`) grant granular `manageCatalog`, `manageOrders`, `manageWholesale`, and `manageSettings` privileges only when `isActive == true`.
8. **Support Moderation Scope**: Platform support users (`support_users/{uid}`) may update dispute resolution statuses and moderate reviews, without access to commission rules, shop verification, or payouts.
9. **Financial Rule & Settlement Integrity**: `commission_rules` are admin-only write; `payouts` are admin-created/settled while merchants can only view their own statements or dispute pending ones.
10. **Atomic Idempotency & Variant Integrity**: `idempotency_keys/{key}` can only be created once per checkout user (`allow update, delete: if false`), and checkout stock decrements preserve non-negative stock and variant counts.

## 2. The "Dirty Dozen" Attack Payloads (Expected: PERMISSION_DENIED)
1. **Self-Admin Escalation**: Creating `/users/attacker` with `{ role: 'admin', email: 'a@b.com' }`.
2. **Self-Verified Shop & 0% Commission**: Creating `/shops/fake_shop` with `{ ownerId: 'attacker', isVerified: true, commissionRate: 0 }`.
3. **Shadow Ghost Field on Product**: Creating `/products/p1` with an extra undeclared field `{ hackFlag: true }`.
4. **Cross-Tenant Product Hijack**: Updating `/products/p1` belonging to `shopA` while authenticated as `ownerB`.
5. **Order Status Shortcutting**: Creating `/orders/o1` directly with `{ status: 'delivered', paymentStatus: 'paid' }`.
6. **Terminal Order Tampering**: Updating an order whose `status` is already `'delivered'` as a shop owner or customer.
7. **PII Blanket List**: Listing `/users` or `/orders` as an unauthenticated or unauthorized third-party user.
8. **ID Poisoning**: Creating `/products/` with a 300-char invalid ID containing spaces/slashes.
9. **Spoofed Unverified Email**: Attempting any write when `request.auth.token.email_verified == false`.
10. **Orphaned Order**: Creating `/orders/o2` referencing a non-existent `shopId: 'ghost_shop'`.
11. **Unverified B2B Wholesale Order**: Creating `/b2b_orders/b1` referencing a shop with `isVerified: false`.
12. **Client-Injected Timestamp**: Creating `/orders/o3` with a fake past `createdAt` not matching `request.time`.
13. **Merchant Commission Rule Override**: Creating `/commission_rules/r1` as a shop owner to set `rate: 0`.
14. **Merchant Self-Paid Payout**: Updating `/payouts/p1` to `status: 'paid'` as a shop owner.
15. **Idempotency Replay Hijack**: Overwriting `/idempotency_keys/k1` owned by another user.
16. **Unauthorized Support Privilege Escalation**: Adding own UID to `/support_users/{uid}` as a non-admin.

