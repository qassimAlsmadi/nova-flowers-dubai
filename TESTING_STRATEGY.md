# Testing Strategy

## Automated checks

Run `npm run check` before proposing or publishing a change. It runs:

1. Oxlint over application, shared, and test source.
2. TypeScript project checks for the web application.
3. Node's built-in test runner for API behavior and shared catalog rules.
4. A production Vite build.

API tests cover health status, catalog consistency, unsupported write methods, generic 404 responses, and response security headers. They bind only to an ephemeral `127.0.0.1` port and do not call external services.

## Browser checks

For layout or interaction changes, verify the page at 320px, 390px, tablet, and desktop widths. Check that the product filters, search, favorites, quick view, cart, occasion links, and local-only inquiry form retain their behavior.

## CI behavior

GitHub Actions runs `npm run check` on pushes and pull requests. A failing check reports a failed workflow but does not prevent a push. Cloudflare Pages should use `npm run check` as its build command so a failing revision is not published.
