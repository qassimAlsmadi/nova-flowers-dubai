# Architecture Report

## Current arrangement

The project is an npm-workspaces monorepo with distinct web, API, shared, test, and security areas. The browser application is in `apps/web`; the independent Node service is in `apps/api`; shared catalog data and API contracts are in `packages/shared`.

The API currently serves a health response and the demo catalog. It has no database, customer records, order creation, authentication, payment processing, or accounting integration. This is intentional while business requirements are still being confirmed.

## Change boundaries

Web presentation belongs in `apps/web`. HTTP behavior belongs in `apps/api`. Types and values that must stay consistent across both belong in `packages/shared`. Automated checks belong in `tests`; operational controls and threat notes belong in `security/`.

## Hosting boundary

Cloudflare Pages publishes only the compiled static web application. The API remains a local scaffold and is not included in the public deployment. A future API deployment needs a separate runtime and a reviewed data-handling design.
