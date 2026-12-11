# Security Baseline Report

## Implemented for this prototype

- The API binds to loopback by default and has no write routes.
- API responses use `no-store`, `nosniff`, a restrictive content policy, and deny framing.
- Cloudflare Pages receives a separate set of browser security headers from `apps/web/public/_headers`.
- Environment files, local Wrangler state, build output, and test output are ignored by Git.
- CI has read-only repository permissions and runs without deployment credentials.
- The form and cart do not transmit or persist personal data on a server.

## Not included

There is no authentication, database, rate limiting, payment connection, order endpoint, customer-data retention, or production API deployment. The current controls have not been independently penetration-tested.

## Before handling real orders

Confirm data ownership and retention; add server-side input validation, abuse controls, authentication/authorization where needed, structured operational logging without sensitive values, secure secret management, dependency monitoring, backup and incident procedures, and a reviewed payment/accounting integration. Update the privacy notice and security tests before launch.
