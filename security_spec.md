# Security Specification — Konekt Services

## 1. Data Invariants
1. `appConfig`, `services`, and `paymentMethods` are developer-controlled catalog/configuration collections. Only a verified admin (`isAdmin()`) may create, update, or delete documents.
2. `providers` contains public business contact listings (business name, service phone/WhatsApp, location, availability, services, rates). A signed-in verified user may create a listing with `ownerId == request.auth.uid`, `verified == false`, `featured == false`. Owners may update their own listing fields but never self-verify, self-feature, or reassign `ownerId`. Inactive listings are only listable by their owner or an admin.
3. `providerPrivate` isolates provider email, ID reference, and private notes strictly to `ownerId == request.auth.uid` or `isAdmin()`.
4. `bookings` are private to the booking's `customerId`, the provider's `providerOwnerId`, or `isAdmin()`. Bookings must reference an existing `serviceId`, `providerId`, and `paymentMethodId`. Terminal statuses (`completed`, `cancelled`) are locked against non-admin mutations.
5. `admins` and `seedMeta` are strictly `isAdmin()` only. `isAdmin()` always checks `request.auth.token.email_verified == true`.
6. Every timestamp (`createdAt`, `updatedAt`, `seededAt`) must match `request.time` on write. Every string field is bounded by `.size()` and every path ID matches `^[a-zA-Z0-9_\\-]+$`.

## 2. Dirty Dozen Attack Payloads
1. Unverified email spoofing `karu.peter2011@gmail.com` attempting to edit `appConfig/main` -> DENIED.
2. Non-admin customer attempting to create or delete a service in `/services/{id}` -> DENIED.
3. Non-admin customer attempting to edit MoMo merchant code in `/paymentMethods/momo` -> DENIED.
4. Provider setting `verified: true` or `featured: true` during `/providers/{id}` create -> DENIED.
5. Provider adding shadow field `isSuperAdmin: true` to `/providers/{id}` -> DENIED.
6. Another signed-in user reading `/providerPrivate/{otherProviderId}` -> DENIED.
7. Customer creating a booking with `customerId` set to another user's UID -> DENIED.
8. Customer creating a booking with `paymentStatus: "paid"` or `status: "completed"` -> DENIED.
9. Customer updating a booking whose status is already `"completed"` -> DENIED.
10. Attacker passing a 2KB invalid document ID containing `/` or spaces -> DENIED.
11. Unauthenticated user listing `/bookings` -> DENIED.
12. Non-admin user injecting `ownerId` spoof or client-forged timestamp into `/providers/{id}` -> DENIED.
