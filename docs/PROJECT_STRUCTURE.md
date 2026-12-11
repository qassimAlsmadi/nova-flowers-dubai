# Project Structure

The repository uses npm workspaces to keep the web app, API, and shared definitions independently runnable while retaining one lockfile and one quality-check command.

| Path | Responsibility |
| --- | --- |
| `apps/web/` | React storefront, Vite configuration, static assets, and Cloudflare response headers |
| `apps/api/` | Node HTTP service; demo health and catalog routes only |
| `packages/shared/` | Catalog data, currency formatting, route constants, and shared declarations |
| `tests/` | API integration tests and shared-data checks |
| `security/` | Security baseline and remaining production requirements |
| `docs/reports/` | Maintained project reports for architecture, quality, security, and deployment |
| `.github/workflows/` | Automated checks triggered after pushes and on pull requests |

## Local workflow

Run `npm ci` once. Use `npm run dev` for the storefront and `npm run dev:api` in a second terminal for the API. The Vite proxy keeps local API calls same-origin.

Before sharing a change, run `npm run check`. This reports failures in GitHub Actions but does not block uploading commits. Cloudflare Pages can independently use the same command and publish only when it succeeds.

## Data ownership

The demo catalog and API contracts live in `packages/shared/`. The web UI and API both import that package rather than maintaining separate copies. Customer submissions and cart contents are not sent to the API.
