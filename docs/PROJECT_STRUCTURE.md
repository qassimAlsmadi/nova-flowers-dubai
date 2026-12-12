# Project Structure

The repository uses npm workspaces to keep the web app, API, and shared definitions independently runnable while retaining one lockfile and one quality-check command.

| Path | Responsibility |
| --- | --- |
| `apps/web/` | React storefront, API-connected administration, Vite configuration, static assets, and Netlify response headers |
| `apps/api/` | Node HTTP service; public inquiries/order requests and authenticated PostgreSQL-backed admin API |
| `apps/api/src/schema.sql` | Relational product, customer, inquiry, order, inventory-ledger, TOTP, and session tables |
| `apps/api/Dockerfile` | Standalone non-root API container for a container hosting provider |
| `packages/shared/` | Catalog data, currency formatting, route constants, and shared declarations |
| `tests/` | PostgreSQL API integration tests and shared-data checks |
| `security/` | Security baseline and remaining production requirements |
| `docs/reports/` | Maintained project reports for architecture, quality, security, and deployment |
| `.github/workflows/` | Automated checks triggered after pushes and on pull requests |

## Local workflow

Run `npm ci` once. Use `npm run dev` for the storefront and `npm run dev:api` in a second terminal for the API. The Vite proxy keeps local API calls same-origin.

Before sharing a change, run `npm run check`. The PostgreSQL integration suite runs when `DATABASE_URL` and admin test credentials are configured; CI creates a disposable PostgreSQL service and runs the complete suite. Netlify publishes only the static web application. Deploy the API container and managed database separately.

## Data ownership

The demonstration catalog and currency formatting live in `packages/shared/`. Live products, customer submissions, and order requests are stored by the API in PostgreSQL. Do not treat initial order requests as paid or scheduled deliveries.
