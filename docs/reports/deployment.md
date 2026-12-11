# Hosting and Release Report

## Intended public preview

Use Cloudflare Pages for the static web app while keeping the GitHub source repository private. Connect the repository through the Cloudflare dashboard; do not put account tokens in the source tree.

| Setting | Value |
| --- | --- |
| Framework preset | Vite |
| Root directory | `/` |
| Build command | `npm run check` |
| Build output directory | `apps/web/dist` |
| Node.js version | `24` |
| Production branch | `main` |

After connecting the repository, Cloudflare supplies the public `pages.dev` preview URL and creates a deployment for successful builds. `apps/web/public/_headers` carries the static response header policy into the published output.

## Source and CI

GitHub Actions uses `npm ci` and `npm run check`. The workflow runs after commits are pushed; it does not prevent a push. Cloudflare's build command should remain `npm run check`, so failed checks do not replace the last successful deployment.

## Current status

The project is prepared for this connection, but a Cloudflare project and public URL do not exist yet. They require authorization in the owner's Cloudflare account. The API is not deployed by Pages.

The private GitHub repository is connected and pushes to `main` succeed. GitHub Actions currently cannot start jobs because GitHub reports a billing or spending-limit issue on the account; the project checks pass locally with `npm run check`. Resolve the account notice under GitHub Billing & plans before expecting CI checks to run.
