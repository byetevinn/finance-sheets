# Acceptance and release checklist

This checklist records the factual acceptance status using synthetic data only. Pending items remain unchecked until objectively verified.

- [x] Run `pnpm run ci` on the synced branch (`feat/fs-12-release` + `main`): formatting, lint, typecheck, unit/integration tests, and build.
- [x] Validate denied access (`403`), in-memory token, expiration/sign-out, and snapshot cleanup with mocked services (`tests/integration/auth-sheets.test.ts` and session/PWA suites).
- [x] Verify private data and tokens are neither persisted in `localStorage`/SW nor bundled in `dist/` (see [security audit](../security/audit-en.md)).
- [x] Reconcile amounts, reference months, reversals, event balances, and reference validations using synthetic fixtures (domain and data suites).
- [x] Simulate copy failure, `4/3/2/1` retention, critical snapshots, and selective recovery on synthetic copies (`scripts/tests/backup-script.test.ts`), keeping owner real-world validation separate.
- [x] Review bilingual installation, OAuth, Sheets, backup, Pages, and PWA guides and record limitations.
- [ ] Confirm integration and acceptance of issue `#36` (global privacy mode, charts/tooltips, and boolean-only storage).
- [ ] Validate critical flows in a real browser/E2E (public demo, hash routes, refresh, offline/PWA, and simulated login) — browser tooling unavailable in this environment.
- [ ] Update GitHub Pages deployment to include `#34` integration (current deploy at `04f9209` predates `d927498`) and perform owner-controlled real validation (OAuth/Sheets/Apps Script).

No test was performed with real Google Drive, Google Sheets, or a real Google account; Google authentication, account 2SV, and file permissions are the platform's and owner's responsibilities.
