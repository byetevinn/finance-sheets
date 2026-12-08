# Security and privacy audit (free tier) — MVP

Factual report for published candidate `532d4ab` on `main` (including `#67` mobile/`Mais` layout, `#68` `secrets.FINANCE_*`, `#69` name/chart privacy, `#70` owner checklist fix, `#71` `320px` chart fix, and `#72` aligned E2E). No paid tools, real Google accounts, real spreadsheets, or external scanning services were used.

## 1. Secrets, IDs, and production data scan

- **Tooling**: official Gitleaks `v8.30.1` verified via SHA256 (`551f6fc83ea457d62a0d98237cbad105af8d557003051f41f3e7ca7b3f2470eb`), run with `--redact=100`.
- **Result**: `Security` at SHA `532d4ab` (run `47964567083`, full history and `dist/`) completed with **`success`**, **0** leaks found.
- **Public identifiers and log masking (`#11` closed)**: PR `#68` migrated `.github/workflows/pages.yml` to `secrets.FINANCE_*` solely for log masking; in deployment `47964755149` (`532d4ab`, job `147135755617`), logs showed `clientMasked: 1`, `sheetMasked: 1`, `clientEnvUnmasked: 0`, `sheetEnvUnmasked: 0`. Both values remain public identifiers in the published JS bundle; historical logs are not rewritten and legacy `vars` remain temporarily for rollback.

## 2. Dependencies and lockfile (`pnpm audit` and Dependabot)

- **`pnpm audit --json`**: **0** vulnerabilities (`info: 0`, `low: 0`, `moderate: 0`, `high: 0`, `critical: 0`).
- **Dependabot policy (`#53`)**: `.github/dependabot.yml` ignores routine `version-update:semver-major` and groups `minor`/`patch` weekly (limit 3/ecosystem, no auto-merge). Major PRs `#43`–`#49` closed; PR `#54` integrated at `5b4a573`.

## 3. Web surface, XSS, storage, OAuth, privacy, and PWA

- **OAuth and scope**: `src/auth/google-auth.ts` uses `https://www.googleapis.com/auth/spreadsheets.readonly`, keeps `access_token` and financial snapshots strictly in memory, revokes on `signOut()`, and clears state on `401`/`403`.
- **Residual limitations**:
  - `spreadsheets.readonly` allows reading other spreadsheets accessible to the same Google account; the app queries only the configured spreadsheet.
  - Shared GitHub Pages origin (`<user>.github.io`) without per-route isolation; mitigated by keeping tokens and data strictly in memory.
  - `<meta http-equiv="Content-Security-Policy">` in `index.html` cannot enforce `frame-ancestors` or `report-uri` due to GitHub Pages limitations.
  - In-memory token requires signing in again on page reload (tracked in post-MVP `#60`).

## 4. Remote protections, checks, and owner validation

- **Branch protection on `main`**: read-only check returned `HTTP 404` (not configured). Minimal recommendation in [owner-acceptance-en.md](../quality/owner-acceptance-en.md): require PR before merging, require `verify` and `gitleaks` status checks, enforce for admins, and keep force pushes disabled.
- **Checks on `main` (`532d4ab`)**: `CI` (`47964552514`), `Security` (`47964567083`), `Pages` (`47964755149`), `Browser E2E` (`47964562126`, 54s), `CodeQL` (`47964552406`) all **`success`**.
- **Real-world acceptance**: owner confirmed real desktop sign-in and physical mobile PWA install; mobile layout/offline retest after UI fix, sign-out/re-login, unauthorized account, centavo reconciliation, four real privacy modes, and real backup (`#6`) remain pending.
