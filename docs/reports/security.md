# Security Baseline Report

## Implemented for this prototype

- The API binds to loopback by default and has no write routes.
- API responses use `no-store`, `nosniff`, a restrictive content policy, and deny framing.
- Cloudflare Pages receives a separate set of browser security headers from `apps/web/public/_headers`.
- Environment files, local Wrangler state, build output, and test output are ignored by Git.
- CI has read-only repository permissions and runs without deployment credentials.
- The form and cart do not transmit or persist personal data on a server.

## Not included

The API now uses PostgreSQL for product, order-request, customer, inquiry, inventory-ledger, and admin-session records. Admin routes require a scrypt-verified password, a six-digit TOTP code with a one-step clock tolerance and replay protection, an HttpOnly session cookie, CSRF header for state-changing requests, and an exact allowed browser origin. Login attempts are rate-limited per process/IP; this limit is not shared across instances. Public writes validate payload size/content, contact details, and privacy consent. Inventory changes and order status transitions run within database transactions.

Schema changes now use a version table and transactional startup migrations protected by a PostgreSQL advisory lock; migration execution and legacy-order backfill are covered by PostgreSQL integration tests.

Not implemented: independent security review, distributed WAF/rate limits, MFA enrollment/recovery or per-user secrets, multi-user roles, audit log for admin actions, data deletion/retention tooling, encrypted backups/restore tests, payment integration, delivery booking, accounting integration, or production API deployment. Do not treat this prototype as security-certified.

## Before handling real orders

Before handling real orders, select a hosting provider, configure TLS-only managed PostgreSQL, exact `WEB_ORIGIN`, production secrets and TOTP provisioning, external rate limiting/WAF, least-privilege DB credentials, backup/restore and incident procedures, log monitoring, retention/deletion rules, and a reviewed privacy notice. Add audited multi-user roles if multiple staff will administer the store. A provider integration requires sandbox tests and signed webhook/idempotency handling before enabling payments, carrier status, or accounting synchronization. The current inquiry/order request is not a paid checkout and requires manual confirmation.
