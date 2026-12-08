# Acceptance and release checklist

Factual checklist for integrated SHA `4080588` using synthetic data only. Real-environment gates remain open for the owner and orchestrator.

- [x] Run `pnpm run ci` at SHA `4080588`: formatting, lint, typecheck, **34 files / 192 tests** (1.92s), and `vite build` (remote check `47952079620`: `success`).
- [x] Run `pnpm audit --json`: **0** vulnerabilities; Dependabot policy (`#53`) integrated and major PRs `#43`–`#49` closed.
- [x] Run Gitleaks `v8.30.1` (`--redact=100`) across full history and `dist/` (run `47952093470`: `success`, **0** leaks) and CodeQL (`47952079882`: `success`).
- [x] Run `pnpm test:e2e` (Chromium, 1 worker, no retry) with synthetic placeholders: **4/4** critical flows passed locally in **5.8s** and remotely in run `47952087515` (`success`, 1m29s).
- [x] Validate 4-mode privacy (`#56`/`#58`), direct login without form (`#55`), `403` denial, sign-out/relogin, active SW, and offline shell reload without private data.
- [x] Reconcile amounts, reference months, reversals, event balances, and reference validations using synthetic fixtures.
- [x] Simulate copy failure, `4/3/2/1` retention, critical snapshots, and selective recovery on synthetic copies (`scripts/tests/backup-script.test.ts`, 8/8 tests).
- [x] Review bilingual installation, OAuth, Sheets, backup, Pages, privacy, and PWA guides and record limitations.
- [ ] Trigger single Pages deployment with real public variables by the orchestrator/owner (`#11`).
- [ ] Perform owner-controlled real validation (real Google OAuth, private real spreadsheet `#4`, Apps Script `#6`, physical PWA install, and `main` branch protection `#12`).

No test was performed with real Google Drive, Google Sheets, or a real Google account; Google authentication, account 2SV, and file permissions are the platform's and owner's responsibilities.
