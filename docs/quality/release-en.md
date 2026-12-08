# Acceptance and release checklist

Factual checklist for final Pages deployment `532d4ab` (run `47964755149`). Only owner-exclusive real-world checks remain open.

- [x] Run `pnpm run ci`: formatting, lint, typecheck, **37 files / 202 tests** (2.20s), and `vite build` (`CI` `47964552514`: `success`).
- [x] Run `pnpm audit --json`: **0** vulnerabilities; Dependabot policy (`#53`) and PR `#54` integrated.
- [x] Run Gitleaks `v8.30.1` (`--redact=100`, `Security` `47964567083`: `success`, **0** leaks) and CodeQL (`47964552406`: `success`).
- [x] Run `pnpm test:e2e` (Chromium, 1 worker, no retry): **4/4** flows passed locally in **5.9s** and remotely (`47964562126`, `success`, 54s), including `320px`/`390px` zero horizontal overflow, `Mais` menu, `Mês` selector, dark theme, and 4 privacy modes.
- [x] Simulate copy failure, `4/3/2/1` retention, critical snapshots, and selective recovery (`scripts/tests/backup-script.test.ts`, 8/8 tests).
- [x] Close `#11`: PR `#68` integrated, single Pages deployment `47964755149` (`532d4ab`) `success`, `VITE_*` logs masked (`0` exposures), and public HTTP 200 / Chromium validation passed.
- [ ] Complete owner checklist in [owner-acceptance-en.md](owner-acceptance-en.md) (`#4` sign-out/re-login and unauthorized account, `#7`–`#9` centavo reconciliation, `#10` physical mobile/offline retest, `#36` four real modes, `#6` real Apps Script, and `#12` `main` branch protection).
