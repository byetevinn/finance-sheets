# Security and privacy audit (free tier) — MVP

Factual report based on static inspection of the repository, Git history, dependencies, workflows, `dist/` build output, and automated tests (unit, integration, and E2E) with synthetic fixtures. No paid tools, real Google accounts, real spreadsheets, or external scanning services were used.

## 1. Secrets, IDs, and production data scan

- **Tooling**: official Gitleaks `v8.30.1` verified via SHA256 (`551f6fc83ea457d62a0d98237cbad105af8d557003051f41f3e7ca7b3f2470eb`), run with `--redact=100`.
- **Result**:
  - `gitleaks git --redact=100 --log-opts="--all"`: `65` commits scanned, **0** leaks found.
  - `gitleaks dir --redact=100` on `dist/`, `src/`, `public/`, `scripts/`, and `docs/`: **0** leaks found.
- **Runtime configuration**: `src/app/session-services.ts` and `src/features/settings/SettingsPage.tsx` accept `clientId` and `spreadsheetId` in memory during the user session; no real identifier is bundled.

## 2. Dependencies and lockfile (`pnpm audit`)

- Ran `pnpm audit --json` against `pnpm-lock.yaml` (cost: $0).
- **Before upgrade (PR #40)**: `5` advisories in `devDependencies` (`2` critical: `GHSA-5gmw-xhrv-c9v3`, `GHSA-85c8-ppgw-ccpr`; `3` moderate: `GHSA-82fw-gwwq-j7x9`, `GHSA-qxg6-89mg-rqv8`).
- **After upgrade (`vitest@4.1.12` exact, PR #40)**: **0** vulnerabilities (`0` critical, `0` high, `0` moderate, `0` low).

## 3. Web surface, XSS, storage, OAuth, privacy mode (#36/#38), and PWA

- **XSS and external URLs**: `0` uses of `dangerouslySetInnerHTML`, `innerHTML`, `outerHTML`, `eval(`, `new Function`, or `window.open` in `src/`. Data from Sheets is rendered as escaped React text.
- **Read-only OAuth**: `src/auth/google-auth.ts` requests only `https://www.googleapis.com/auth/spreadsheets.readonly`, keeps the `access_token` strictly in memory, schedules expiration, revokes via `oauth2.revoke` on `signOut()`, and clears state on `401`/`403`. No per-session second factor is promised (2SV is managed by Google).
- **Global privacy mode (`#36` / `#38`)**: validated in unit and E2E suites (`tests/e2e/critical-flows.spec.ts`), hiding DOM/chart amounts and persisting only the boolean `fs.hideFinancialValues` in `localStorage` (alongside `fs.theme` and `fs.locale`).
- **Service Worker (`public/sw.js`)**: caches only the same-origin public shell and excludes cross-origin requests (Google APIs/OAuth), `Authorization` headers, and `no-store`/`private` responses.

## 4. CSP and same-origin risk (GitHub Pages)

- **CSP in `index.html`**: `<meta http-equiv="Content-Security-Policy">` policy integrated and verified by `scripts/checks/csp-policy.ts` and `scripts/tests/csp-policy.test.ts`.
- **Same-origin risk and GitHub Pages limitation**: repositories under the same `<user>.github.io` account share an origin; therefore tokens and snapshots are never persisted in `localStorage`/`sessionStorage`/`indexedDB`/SW. Because Pages does not support custom HTTP headers, directives such as `frame-ancestors` remain unavailable in `<meta>` CSP.

## 5. Repository governance, workflows, and remote protections

- **Integrated workflows**: `ci.yml`, `pages.yml`, `security.yml` (incremental Gitleaks + full scan on `workflow_dispatch`), `codeql.yml` (`javascript-typescript`, `build-mode: none`, manual and `push` on relevant code paths to `main`), `browser-e2e.yml` (manual `workflow_dispatch`), and `.github/dependabot.yml` (`npm` and `github-actions`, weekly, max 3 PRs/ecosystem). All actions are pinned by full commit SHA with minimal permissions.
- **Remote protections (read-only checks)**: `secret_scanning` and `secret_scanning_push_protection` enabled; `main` branch protection, Dependabot UI alerts, and CodeQL UI await owner configuration once checks stabilize.

## 6. Pages deployment state and real-world pending items

- **Published deploy**: run `47943718223` published commit `618470b` (includes `#34` OAuth/Sheets and `#38` global privacy mode).
- **Pending for real release**: owner-controlled end-to-end validation with a real Google account, private spreadsheet, Apps Script authorization/trigger (`#6`), and final check against the published environment.
