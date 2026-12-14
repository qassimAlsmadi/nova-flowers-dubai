# Project Structure

The repository uses npm workspaces to keep the web app, API, and shared definitions independently runnable while retaining one lockfile and one quality-check command.

| Path | Responsibility |
| --- | --- |
| `apps/web/src/storefront/` | React storefront components, hooks, API client, content, and styles |
| `apps/web/src/admin/` | Admin shell, section views, shared controls, hooks, API client, and styles |
| `apps/api/` | Node HTTP service; public inquiries/order requests and authenticated PostgreSQL-backed admin API |
| `apps/api/src/routes/` | Public and authenticated admin HTTP route handlers |
| `apps/api/src/lib/` | Shared validation, crypto, HTTP response, and database mapping helpers |
| `apps/api/src/domain/` | Order and inquiry states, transitions, and setting keys |
| `apps/api/src/config.mjs` | Environment configuration validation and runtime flags |
| `apps/api/src/db.mjs` | PostgreSQL pool, serialized schema initialization, and versioned migration runner |
| `apps/api/src/schema.sql` | Product, customer, inquiry, order, inventory-ledger, session tables, and query indexes |
| `apps/api/src/migrations/` | Versioned database changes, including legacy order-item backfill |
| `apps/api/Dockerfile` | Standalone non-root API container for a container hosting provider |
| `packages/shared/` | Catalog data, currency formatting, route constants, and shared declarations |
| `tests/` | PostgreSQL API integration, unit, and shared-data tests |
| `scripts/start-local.mjs` | One-command local launcher for PostgreSQL, API, and frontend |
| `security/` | Security baseline and remaining production requirements |
| `docs/reports/` | Maintained project reports for architecture, quality, security, and deployment |
| `.github/workflows/` | Automated checks triggered after pushes and on pull requests |

## Local workflow

Run `npm ci` once. Use `npm run dev` for the storefront and `npm run dev:api` in a second terminal for the API. The Vite proxy keeps local API calls same-origin.

Before sharing a change, run `npm run check`. The PostgreSQL integration suite runs when `DATABASE_URL` and admin test credentials are configured; CI creates a disposable PostgreSQL service and runs the complete suite. Netlify publishes only the static web application. Deploy the API container and managed database separately.

## Data ownership

The demonstration catalog and currency formatting live in `packages/shared/`. Live products, customer submissions, order requests, and normalized order lines are stored by the API in PostgreSQL. Dashboard revenue shares use non-cancelled order totals and Dubai calendar dates. Do not treat initial order requests as paid or scheduled deliveries.
