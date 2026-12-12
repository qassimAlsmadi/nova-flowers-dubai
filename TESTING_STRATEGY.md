# Testing Strategy

## Automated checks

Run `npm run check` before proposing or publishing a change. It runs:

1. Oxlint over application, shared, and test source.
2. TypeScript project checks for the web application.
3. Node's built-in test runner for API behavior and shared catalog rules.
4. A production Vite build.

PostgreSQL API tests cover health and catalog reads, origin allowlisting, password+TOTP login and replay rejection, session/CSRF/logout behavior, inquiry consent and storage, server-calculated order totals, product validation, inventory ledger rollback, order-state transitions with stock reserve/restore, and dashboard/report queries. They bind the API to an ephemeral `127.0.0.1` port and use a PostgreSQL test database; no external provider is called. Without `DATABASE_URL`, the integration suite is visibly skipped rather than reported as passing.

## Browser checks

For layout or interaction changes, verify the page at 320px, 390px, tablet, and desktop widths. Check product filters, search, favorites, quick view, cart, admin login, inventory adjustments, order status transitions, and inquiry submission.

## CI behavior

GitHub Actions starts a temporary PostgreSQL 17 service and runs `npm run check` on pushes and pull requests. Netlify builds only the static website; it does not host this API or database. No external payment, shipping, or accounting integration tests run until those providers are configured.
