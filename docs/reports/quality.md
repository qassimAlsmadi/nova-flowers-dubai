# Quality Report

## Automated suite

The repository-level `npm run check` command runs lint, web type checks, Node API/shared tests, and the web production build. The GitHub Actions workflow provisions a temporary PostgreSQL 17 service so API database integration cases run on pushes and pull requests.

PostgreSQL integration tests exercise health/catalog reads, CORS allowlisting, password+TOTP login and replay rejection, CSRF/session logout, public consent and inquiry storage, server-calculated order totals, product input validation, inventory ledger rollback, order-state transitions with stock reserve/restore, and dashboard/report queries. Shared tests verify demo catalog category consistency and AED formatting.

Run integration tests with `DATABASE_URL`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, and `ADMIN_TOTP_SECRET` set. Without the database URL, the integration suite is explicitly skipped; a regular check without it is not evidence that backend integration tests passed. CI provides its own disposable database.

## Browser coverage

Responsive layouts and storefront interactions are checked in the integrated browser during UI changes. Automated browser testing is not configured in this repository yet. API/PostgreSQL integration tests are not full browser end-to-end tests, and no payment, delivery, or accounting providers are included.

## Release rule

Run `npm run check` locally before pushing, with the PostgreSQL environment configured when verifying backend behavior. Netlify uses `npm run check && npm run configure:web-headers`; API and database hosting are independent.
