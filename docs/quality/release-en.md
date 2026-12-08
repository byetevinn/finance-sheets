# Acceptance and release checklist

Factual checklist for final Pages deployment `532d4ab` (run `47964755149`). Only owner-exclusive real-world checks remain open.

- [x] Run `pnpm run ci`: formatting, lint, typecheck, **37 files / 202 tests** (2.20s), and `vite build` (`CI` `47964552514`: `success`).
- [x] Run `pnpm audit --json`: **0** vulnerabilities; Dependabot policy (`#53`) and PR `#54` integrated.
- [x] Run Gitleaks `v8.30.1` (`--redact=100`, `Security` `47964567083`: `success`, **0** leaks) and CodeQL (`47964552406`: `success`).
- [x] Run `pnpm test:e2e` (Chromium, 1 worker, no retry): **4/4** flows passed locally in **5.9s** and remotely (`47964562126`, `success`, 54s), including `320px`/`390px` zero horizontal overflow, `Mais` menu, `Mês` selector, dark theme, and 4 privacy modes.
- [x] Simulate copy failure, `4/3/2/1` retention, critical snapshots, recovery, sanitized errors, `BACKUP_ENV`, idempotent rotation and invalid markers (`scripts/tests/backup-script.test.ts` and `backup-review.test.ts`: **46** tests, verified locally on 2026-12-08).
- [x] Backup validated on the synthetic sample (2026-12-08): 4 tiers, repeat run `0`, critical snapshot, recovery into a separate copy (17 sheets, 34 formulas, 272 cells, no errors), duplicate trigger avoided, automatic runs (~1.5 s) and a change detected (~36 s) with the previous version preserved.
- [x] First manual production backup run (2026-12-08): `created=4 trashed=0`, 263968 ms, 4 private files, 17 sheets and equivalent dimensions, `pt_BR`, `America/Sao_Paulo`; single hourly trigger installed (no cell-by-cell read of production).
- [x] `main` protection in effect (ruleset `29024731`: PR required, `verify` and `gitleaks` required, no bypass, force push and deletion blocked; branch not required to be up to date).
- [x] Close `#11`: PR `#68` integrated, single Pages deployment `47964755149` (`532d4ab`) `success`, `VITE_*` logs masked (`0` exposures), and public HTTP 200 / Chromium validation passed.
- [ ] First **automatic** production backup run and confirmation that the temporary test trigger was removed.
- [ ] Post-MVP (owner decision, **not approved**): excess rotation, controlled failures and edit protection in a real environment.
- [ ] Complete owner checklist in [owner-acceptance-en.md](owner-acceptance-en.md) (`#4` sign-out/re-login and unauthorized account, `#7`–`#9` centavo reconciliation, `#10` physical mobile/offline retest, `#36` four real modes, `#6` real Apps Script, and `#12` final acceptance).
