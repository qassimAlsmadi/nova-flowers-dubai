# Architecture Report

## Current arrangement

The project is an npm-workspaces monorepo with distinct web, API, shared, test, and security areas. The browser application is in `apps/web`; the independent Node service is in `apps/api`; shared catalog data and API contracts are in `packages/shared`.

The API uses PostgreSQL to serve the live catalog, store initial order requests and customer inquiries, and support authenticated admin operations for products, inventory, order workflow, CRM, and operational reports. Payment processing, carrier booking/tracking, accounting integration, notification delivery, and cost-based profit/loss reporting are still unconnected and require provider accounts and approved business rules.

## Change boundaries

Web presentation belongs in `apps/web`. HTTP behavior belongs in `apps/api`. Types and values that must stay consistent across both belong in `packages/shared`. Automated checks belong in `tests`; operational controls and threat notes belong in `security/`.

## Hosting boundary

Cloudflare Pages publishes only the compiled static web application. The API remains a local scaffold and is not included in the public deployment. A future API deployment needs a separate runtime and a reviewed data-handling design.
