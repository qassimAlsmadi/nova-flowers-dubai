# Quality Report

## Automated suite

The repository-level `npm run check` command runs lint, web type checks, Node API/shared tests, and the web production build. The GitHub Actions workflow runs the same command on pushes and pull requests.

The test suite checks the API's health response and security headers, verifies the API returns the shared demo catalog, rejects write methods, returns a generic not-found response, and checks the shared catalog categories and AED formatter.

The latest local `npm run check` completed successfully: lint, TypeScript checks, all 6 tests, and the production build passed. `npm audit --omit=dev` reported no production dependency vulnerabilities.

## Browser coverage

Responsive layouts and storefront interactions are checked in the integrated browser during UI changes. Automated browser testing is not configured in this repository yet; do not describe the manual checks as an automated end-to-end suite.

## Release rule

Run `npm run check` locally before pushing. The workflow reports failures but does not block the Git push. Configure Cloudflare Pages to run `npm run check` before publishing.
