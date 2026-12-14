# Architecture

The project is an npm-workspaces monorepo. The browser storefront, operational Node API, shared catalog contract, PostgreSQL schema, tests, and security notes have separate ownership.

```text
apps/web  ─────┐
               ├── packages/shared
apps/api ──────┤
PostgreSQL ────┘
tests ─────────── exercise API, database transactions, and shared behavior
security/ ─────── deployment and application controls
```

## Workspaces

- `apps/web`: React 19, TypeScript, Vite, RTL product and service experience.
- `apps/api`: Node.js HTTP service for public inquiries/order requests and authenticated admin operations.
- `apps/api/src/schema.sql`: PostgreSQL tables, reporting indexes, and migration-version tracking.
- `apps/api/src/migrations/`: versioned SQL migrations; order lines are stored relationally and legacy JSON order items are backfilled once.
- `packages/shared`: demo catalog, AED formatter, API route constants, and TypeScript declarations consumed by both applications.
- `tests`: Node's built-in test runner; PostgreSQL integration tests start the API on an ephemeral loopback port.

The API persists public inquiries, consent records, initial order requests, product updates, stock adjustments, and order status changes in PostgreSQL. Order lines use `order_items`; old `orders.items` JSON snapshots are migrated once and new orders no longer duplicate them. Order requests are not paid orders; inventory is deducted transactionally when an administrator begins preparation and returned to stock if a reserved order is cancelled. The public catalog and the admin dashboard read the database. Sales reports use Dubai calendar days, include zero-sales dates, and return daily and product revenue shares. During development, Vite proxies `/api` requests to `127.0.0.1:3001`.

## Extension boundaries

Payment processing, carrier bookings/tracking, accounting synchronization, product-cost profit reporting, MFA enrollment/recovery, multi-user roles, audit history, and notification delivery are not connected. Do not mark the system production-ready until hosting, backups, privacy/retention, alerting, MFA secret provisioning, and third-party accounts have been configured and tested. Keep provider credentials in the hosting platform's secret store, never in the browser bundle or repository.

See [docs/PROJECT_STRUCTURE.md](docs/PROJECT_STRUCTURE.md) for directory-level responsibilities.
