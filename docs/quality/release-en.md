# Acceptance and release checklist

Factual checklist for base `5b4a573` (code validated at `4080588` + PR `#54`). Real-environment gates and the ongoing mobile UI fix remain unchecked until objectively verified.

- [x] Run `pnpm run ci`: formatting, lint, typecheck, **34 files / 192 tests**, and `vite build` (`CI` `47954065494`: `success`).
- [x] Run `pnpm audit --json`: **0** vulnerabilities; Dependabot policy (`#53`) and PR `#54` integrated.
- [x] Run Gitleaks `v8.30.1` (`--redact=100`, `Security` `47952093470` / `47954065543`: `success`, **0** leaks) and CodeQL (`47952079882`: `success`).
- [x] Run `pnpm test:e2e` (Chromium, 1 worker, no retry): **4/4** flows passed locally in **5.8s** and remotely (`47952087515`, `success`, 1m29s).
- [x] Simulate copy failure, `4/3/2/1` retention, critical snapshots, and selective recovery (`scripts/tests/backup-script.test.ts`, 8/8 tests).
- [x] Confirm Pages deployment `5b4a573` (`47954212719`), real desktop sign-in, and physical mobile PWA install by the owner.
- [ ] Resolve `vars.FINANCE_*` exposure in the build step `env:` log header (`#11`: switch to `secrets.*` or approve documented exception) and merge PR `#65`.
- [ ] Integrate mobile layout/contrast/tooltip fix (Claude) and re-run E2E + single Pages deployment.
- [ ] Complete owner checklist in [owner-acceptance-en.md](owner-acceptance-en.md) (`#4` sign-out/re-login and unauthorized account, `#7`–`#9` centavo reconciliation, `#10` physical mobile/offline, `#36` four real modes, `#6` real Apps Script, and `#12` `main` branch protection).
