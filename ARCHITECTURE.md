# Architecture

The project is an npm-workspaces monorepo. The browser storefront, read-only demo API, shared contracts, tests, and security notes have separate ownership.

```text
apps/web  ─────┐
               ├── packages/shared
apps/api ──────┘
tests ─────────── exercise API and shared behavior
security/ ─────── deployment and application controls
```

## Workspaces

- `apps/web`: React 19, TypeScript, Vite, RTL product and service experience.
- `apps/api`: Node.js HTTP service exposing only `GET /api/v1/health` and `GET /api/v1/catalog`.
- `packages/shared`: demo catalog, AED formatter, API route constants, and TypeScript declarations consumed by both applications.
- `tests`: Node's built-in test runner; tests start the API on an ephemeral loopback port.

The API deliberately has no write routes. The storefront remains static and does not send its cart or contact form to the API. During development, Vite proxies `/api` requests to `127.0.0.1:3001`; production Pages hosting serves the web application only.

## Extension boundaries

Real inventory, orders, customer details, payments, and accounting require approved business rules, storage, authentication, validation, and operational ownership. Add these as separate API modules only after those requirements are confirmed. Keep provider credentials in the hosting platform's secret store, never in the browser bundle or repository.

See [docs/PROJECT_STRUCTURE.md](docs/PROJECT_STRUCTURE.md) for directory-level responsibilities.
