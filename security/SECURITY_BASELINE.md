# Security Baseline

## Application boundary

This is a non-production storefront concept. Its Node API exposes only read-only demo health and catalog routes. The contact form is a local interface state; the cart and favorites stay in browser storage. No customer information is sent to a server.

## Existing safeguards

- `apps/api` binds to `127.0.0.1` unless a host is explicitly configured.
- The API accepts only `GET` and `HEAD`; other methods return `405`.
- API responses set `Cache-Control: no-store`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, and a restrictive Content Security Policy.
- `apps/web/public/_headers` defines browser policies for Cloudflare Pages, including a same-origin content policy and disabled camera, microphone, and geolocation permissions.
- `.gitignore` excludes environment files, Wrangler local state, build output, and test artifacts.
- CI receives only read access to repository contents.

## Deployment notes

The static website is intended for Cloudflare Pages. The API is not deployed there and no secrets are needed for the static build. If the API later becomes public, review CORS, authentication, abuse protection, logging, and data retention before exposing it.

## Known gaps

No dependency scanning, dynamic security testing, authentication, persistence, real order processing, payment integration, or independent penetration test is configured. This document records a baseline; it is not a security certification.
