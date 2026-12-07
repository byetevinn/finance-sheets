# Acceptance and release checklist

This checklist records the factual acceptance status using synthetic data only. Pending items remain unchecked until objectively verified by the owner.

- [x] Run `pnpm run ci` on the synced branch: formatting, lint, typecheck, **30 files / 164 tests** (Vitest 4.1.12), and `vite build`.
- [x] Run `pnpm audit --json` after Vitest upgrade: **0** vulnerabilities.
- [x] Run Gitleaks `v8.30.1` (`--redact=100`) across full history (`65` commits) and `dist/`: **0** leaks; `security.yml`, `codeql.yml`, and `dependabot.yml` workflows integrated.
- [x] Run `pnpm test:e2e` (Chromium, 1 worker, no retry): **4/4** critical flows passed in **5.2s** (demo/routes/refresh/i18n/theme, global privacy `#36`/`#38` with boolean-only storage, simulated OAuth 403/200/logout, and mobile/keyboard/PWA offline).
- [x] Validate denied access (`403`), in-memory token, expiration/sign-out, and snapshot cleanup with mocked services.
- [x] Reconcile amounts, reference months, reversals, event balances, and reference validations using synthetic fixtures.
- [x] Simulate copy failure, `4/3/2/1` retention, critical snapshots, and selective recovery on synthetic copies (`scripts/tests/backup-script.test.ts`, 8/8 tests).
- [x] Review bilingual installation, OAuth, Sheets, backup, Pages, and PWA guides and record limitations.
- [x] Confirm updated Pages deployment (`47943718223` at commit `618470b`, including `#34` and `#38`).
- [ ] Perform owner-controlled real validation (Google OAuth, private real spreadsheet, Apps Script `#6` setup/trigger/recovery, and branch protection setup).

No test was performed with real Google Drive, Google Sheets, or a real Google account; Google authentication, account 2SV, and file permissions are the platform's and owner's responsibilities.
