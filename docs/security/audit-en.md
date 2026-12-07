# Security and privacy audit (free tier) — MVP

Factual report based on static inspection of the repository, Git history, dependencies, workflows, `dist/` build output, and automated tests with synthetic fixtures. No paid tools, real Google accounts, real spreadsheets, or external scanning services were used.

## 1. Secrets, IDs, and production data scan

- **Tooling**: `gitleaks` is not installed in this environment; pattern-based scanning was run across source files, Git history (`git log --all -S`), and the `dist/` build artifact.
- **Result**: `0` occurrences of API keys (`AIza`), client secrets (`GOCSPX`), OAuth tokens (`ya29.`), private keys (`BEGIN PRIVATE KEY` / `BEGIN RSA PRIVATE KEY`), or hardcoded `clientId` / `spreadsheetId` values.
- **Runtime configuration**: `src/app/session-services.ts` and `src/features/settings/SettingsPage.tsx` accept `clientId` and `spreadsheetId` in memory during the user session; no real identifier is bundled.

## 2. Dependencies and lockfile (`pnpm audit`)

- Ran `pnpm audit --json` against `pnpm-lock.yaml` (cost: $0).
- **Result**: `0` vulnerabilities in production `dependencies`.
- **Findings in `devDependencies`** (`5` advisories total: `3` moderate, `2` critical, limited to local/CI test execution via `vitest` `3.2.7`):
  - `vitest` / `@vitest/mocker` `3.2.7` (`GHSA-82fw-gwwq-j7x9`, `GHSA-qxg6-89mg-rqv8` — moderate, patched in `>=4.1.11` / `>=4.1.12`).
  - `tinypool` `1.1.1` via `vitest` (`GHSA-5gmw-xhrv-c9v3`, `GHSA-85c8-ppgw-ccpr` — critical prototype pollution in worker options, patched in `>=2.1.1` / `>=2.1.2`).
- **Recommendation**: schedule a coordinated `vitest` upgrade to `>=4.1.12` in a dedicated dependency PR (kept out of this PR to avoid uncoordinated `package.json`/lockfile changes).

## 3. Web surface, XSS, storage, OAuth, and PWA

- **XSS and external URLs**: `0` uses of `dangerouslySetInnerHTML`, `innerHTML`, `outerHTML`, `eval(`, `new Function`, or `window.open` in `src/`. The only `href=` in `src/` is the internal skip link `href="#main"` in `src/shared/ui/AppShell.tsx`. Data from Sheets is rendered as escaped React text.
- **Read-only OAuth**: `src/auth/google-auth.ts` requests only `https://www.googleapis.com/auth/spreadsheets.readonly`, stores the `access_token` strictly in memory, schedules expiration, revokes via `oauth2.revoke` on `signOut()`, and clears state on `401`/`403` via `invalidate()`. No per-session second factor is promised (2SV is managed by Google).
- **GIS loading**: `src/app/gis-loader.ts` loads `https://accounts.google.com/gsi/client` on demand with a timeout and without service worker caching.
- **Browser storage and Service Worker**: `src/app/use-preferences.ts` persists only `theme` and `locale` in `localStorage`. `public/sw.js` caches only the same-origin public shell (`./`, `manifest.webmanifest`, `offline.html`, icons) and explicitly skips cross-origin requests (Google APIs/OAuth), `Authorization` headers, and `no-store`/`private` responses.

## 4. Viable CSP and same-origin risk (GitHub Pages)

- **Same-origin risk**: on GitHub Pages (`<user>.github.io/<repo>/`), all repositories under the same account share the same origin (`https://<user>.github.io`). Because tokens and financial snapshots live strictly in JavaScript memory (never in `localStorage`, `sessionStorage`, `indexedDB`, or SW cache), other sites under the same origin cannot read tokens or financial data from persistent storage.
- **GitHub Pages limitation**: custom HTTP response headers (`Content-Security-Policy`, `X-Frame-Options`) are not supported. CSP must use `<meta http-equiv="Content-Security-Policy">` in `index.html` (noting that `frame-ancestors` and `report-uri` are ignored in `<meta>` tags).
- **Frontend recommendation (Claude)**: if adding a `<meta>` CSP to `index.html`, test against live GIS sign-in using `default-src 'self'`, `script-src 'self' https://accounts.google.com/gsi/client`, `connect-src 'self' https://sheets.googleapis.com https://accounts.google.com/gsi/ https://oauth2.googleapis.com`, `frame-src https://accounts.google.com/gsi/`, `img-src 'self' data:`, `style-src 'self' 'unsafe-inline' https://accounts.google.com/gsi/style`, `object-src 'none'`, `base-uri 'self'`. Do not enable CSP without verifying GIS popups/styles and `offline.html`.

## 5. Repository governance, workflows, and remote protections

- **Workflows (`.github/workflows/ci.yml` and `pages.yml`)**: all actions are pinned to full commit SHAs (`actions/checkout`, `pnpm/action-setup`, `actions/setup-node`, `actions/upload-pages-artifact`, `actions/deploy-pages`), with `permissions: contents: read` at workflow level and `pages: write` / `id-token: write` scoped to the `deploy` job on `main` (`workflow_dispatch`).
- **Read-only GitHub API checks**:
  - `secret_scanning`: `enabled`.
  - `secret_scanning_push_protection`: `enabled`.
  - `dependabot_security_updates`: `disabled` (`/dependabot/alerts` returned HTTP 403 — disabled on repository).
  - `code-scanning` (CodeQL): no analysis configured (HTTP 404).
  - Branch protection on `main`: not configured (HTTP 404).
- **Limitation**: enabling branch protection, Dependabot, and CodeQL requires repository owner action; the agent does not alter remote settings.

## 6. Pages deployment state and open items

- **Published deploy**: the latest recorded `pages.yml` run (`47940284360`) built commit `04f9209` (prior to the `#34` OAuth/Sheets integration in `d927498` and current `main`). Thus, the currently published site does not yet include the integrated login flow.
- **Headless browser**: `playwright`, `chromium`, `google-chrome`, and `firefox` are not installed in this environment; real-browser E2E validation and acceptance of issue `#36` (still open and not yet integrated) remain pending.

## Production shell CSP

Applied through a `<meta http-equiv="Content-Security-Policy">` injected at build time (`scripts/checks/csp-policy.ts`) before any resource. It allows only the same origin, the Google Identity Services script, `sheets.googleapis.com`, `oauth2.googleapis.com` and the GIS frame/style. Documented exception: `style-src 'unsafe-inline'` because React/Recharts emit `style` attributes; scripts allow neither `unsafe-inline` nor `unsafe-eval`. Limits: `<meta>` supports neither `frame-ancestors` nor report-only and does not isolate projects served from the same origin. Source: <https://developers.google.com/identity/oauth2/web/guides/get-google-api-clientid>. Browser E2E validation pending.
