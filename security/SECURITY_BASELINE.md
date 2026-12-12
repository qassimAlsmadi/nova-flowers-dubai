# Security Baseline

## Application boundary

The static site and API are separate deployments. PostgreSQL stores live products, order requests, customers, inquiries, inventory movements, TOTP replay steps, and admin sessions. Payment, carrier, and accounting providers are not integrated.

## Implemented safeguards

- The API validates JSON content type, request body size, field lengths, integer ranges, consent, phone format, UUIDs, order-state transitions, and inventory quantities.
- Order price totals are recalculated from database product records; the browser cannot set a unit price.
- Inventory reservation/restoration and customer/order or inquiry creation use PostgreSQL transactions.
- Admin routes use a scrypt password hash, TOTP with a limited time window and replay protection, hashed opaque session tokens, HttpOnly cookies, CSRF validation for writes, and exact Origin allowlisting.
- Login attempts are limited per process and IP; this is not a distributed limit and should be supplemented by the hosting provider's WAF/rate limiter.
- API responses disable caching and set `nosniff`, frame denial, restrictive CSP, and related response headers. Netlify build-time configuration adds only the configured API origin to the browser CSP.
- The API container runs as the non-root Node user. Database TLS certificate validation is enabled in production.
- CI exercises API logic against a temporary PostgreSQL 17 database.

## Remaining before production

No hosted API/database, MFA enrollment/recovery workflow, multiple staff roles, admin audit trail, data retention/deletion workflow, external abuse protection, backup/restore verification, production monitoring, or independent penetration test exists. The TOTP secret is provisioned out-of-band from the server secret store and authenticator app. Never commit passwords, database URLs, or MFA secrets.

Public API orders are initial requests, not paid checkouts. Do not promise payment or delivery until provider integrations and signed webhook/idempotency handling are implemented and tested. Confirm privacy notice, consent wording, data owner, retention duration, and operational incident response before accepting real customers.
