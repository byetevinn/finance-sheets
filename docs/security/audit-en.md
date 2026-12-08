# Security and privacy audit (free tier) — MVP

Factual report for integrated base `5b4a573` on `main` (including `#54` `pnpm/action-setup` `v4.3.0`, `#55` direct login, `#56`/`#58` four privacy modes, and `#57` aligned E2E). No paid tools, real Google accounts, real spreadsheets, or external scanning services were used.

## 1. Secrets, IDs, and production data scan

- **Tooling**: official Gitleaks `v8.30.1` verified via SHA256 (`551f6fc83ea457d62a0d98237cbad105af8d557003051f41f3e7ca7b3f2470eb`), run with `--redact=100`.
- **Result**: `Security` at SHA `4080588` (run `47952093470`, full history and `dist/`) and SHA `5b4a573` (run `47954065543`) completed with **`success`**, **0** leaks found.
- **Public identifiers and log exposure (`#11`)**: in deployment `47954212719` (`5b4a573`), the build step `env:` header displayed `VITE_GOOGLE_CLIENT_ID` because `vars.FINANCE_*` are expanded by the runner before any step command (`::add-mask::`) runs. Both values are non-secret public identifiers shipped in the JS bundle, yet strict "no values in logs" compliance requires an owner decision to move `FINANCE_*` to `secrets.*` or record a formal exception in `#11`. PR `#65` also adds `if: github.ref == 'refs/heads/main'` to the `build` job in `.github/workflows/pages.yml`.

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
- **Checks on `main`**: `CI` (`47954065494`), `Security` (`47954065543`), `Pages` (`47954212719`), `Browser E2E` (`47952087515`), `CodeQL` (`47952079882`) all **`success`**.
- **Real-world acceptance**: owner confirmed real desktop sign-in and physical mobile PWA install; mobile layout/offline retest after UI fix, sign-out/re-login, unauthorized account, centavo reconciliation, four real privacy modes, and real backup (`#6`) remain pending.
