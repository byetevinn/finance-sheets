# Security and privacy audit (free tier) — MVP

Factual report for integrated commit `4080588` on `main` (including `#55` direct login, `#56` four privacy modes, `#57` aligned E2E, and `#58` masking of free categories/references). No paid tools, real Google accounts, real spreadsheets, or external scanning services were used.

## 1. Secrets, IDs, and production data scan

- **Tooling**: official Gitleaks `v8.30.1` verified via SHA256 (`551f6fc83ea457d62a0d98237cbad105af8d557003051f41f3e7ca7b3f2470eb`), run with `--redact=100`.
- **Result at SHA `4080588`**: remote `Security` workflow (run `47952093470`, full history and `dist/`) completed with **`success`**, **0** leaks found.
- **Public production identifiers**: per approved decision in PR `#52`, production builds receive two non-secret public variables (`VITE_GOOGLE_CLIENT_ID` and `VITE_SPREADSHEET_ID`) injected at Pages build time; no real values were queried, used, or stored in the repository or tests.

## 2. Dependencies and lockfile (`pnpm audit` and Dependabot)

- **`pnpm audit --json`** at SHA `4080588`: **0** vulnerabilities (`info: 0`, `low: 0`, `moderate: 0`, `high: 0`, `critical: 0`).
- **Dependabot policy (PR `#53`)**: `.github/dependabot.yml` configured to ignore routine `version-update:semver-major` (preserving security advisories) and group `minor`/`patch` weekly (limit 3/ecosystem, no auto-merge). Major PRs `#43`–`#49` closed per policy.
- **PR `#54` (`pnpm/action-setup` `v4.3.0`)**: verified as a compatible `minor` update for Node 24 and `pnpm 11.24.0` (`CI/verify` and `Security/gitleaks` `SUCCESS`); merge awaits owner because the local OAuth token lacks `workflow` scope (HTTP 403).

## 3. Web surface, XSS, storage, OAuth, privacy, and PWA

- **OAuth and scope**: `src/auth/google-auth.ts` uses `https://www.googleapis.com/auth/spreadsheets.readonly`, keeps `access_token` and the financial snapshot strictly in memory, revokes on `signOut()`, and clears state on `401`/`403`.
- **Explicit limitations**:
  - The `spreadsheets.readonly` scope allows reading other spreadsheets accessible to the same Google account; the app queries only the configured spreadsheet.
  - On GitHub Pages (`<user>.github.io`), repositories under the same account share an origin with no per-route isolation; therefore tokens and financial data are never persisted in `localStorage`, `sessionStorage`, `indexedDB`, or the Service Worker cache.
  - The `<meta http-equiv="Content-Security-Policy">` tag in `index.html` (verified by `scripts/checks/csp-policy.ts`) cannot enforce `frame-ancestors` or `report-uri` due to GitHub Pages limitations.
  - Real Google OAuth popups, account 2SV, private real spreadsheets, Apps Script backups (`#6`), and physical PWA installation cannot be verified by agents and remain the owner's responsibility.

## 4. Automated checks at SHA `4080588`

- **CI (`47952079620`)**: **`success`** (locally: Prettier, ESLint, `tsc --noEmit`, **34 files / 192 tests** in 1.92s, and `vite build`).
- **CodeQL (`47952079882`)**: **`success`** (`javascript-typescript`, `build-mode: none`).
- **Browser E2E**: **4/4** critical flows passed locally in **5.8s** and remotely in run `47952087515` (**`success`**, 1m29s) using synthetic placeholders.
