# Backup and recovery (Google Apps Script)

Official script: `scripts/backup/Code.gs` + `scripts/backup/Managed.gs` (same Apps Script project; V8, standalone, no web app deployment and never run from GitHub Actions). Real IDs remain **exclusively** in Apps Script Script Properties, never in the repository or Git.

## 1. Two separate environments (synthetic test before production)

Never mix test and production folders, spreadsheets, or triggers. Use **two separate Apps Script projects** and **two dedicated private folders**:

1. **Test environment**: private test folder in Drive + synthetic 17-sheet test spreadsheet + `Finance Sheets Backup (Test)` Apps Script project (`BACKUP_ENV=test`).
2. **Production environment** (only after validating test): dedicated private production folder + real private spreadsheet + new `Finance Sheets Backup` Apps Script project (`BACKUP_ENV=production`).

> `DriveApp` does not enforce privacy by itself: before enabling any trigger, manually verify in Google Drive that both the spreadsheet and backup folder are restricted to your account (no unwanted inherited sharing). If privacy cannot be verified, do not enable backups.

## 2. Apps Script installation (manual default or optional local `clasp`)

- **Default path (lowest friction)**: open `script.google.com` with the owner account, create a standalone project, paste `scripts/backup/Code.gs` into `Code.gs`, add a second script file `Managed.gs` with the contents of `scripts/backup/Managed.gs` (both are required), and set project timezone to `America/Sao_Paulo` (the script also enforces `America/Sao_Paulo` for period boundaries).
- **Optional alternative (local `clasp`)**: only if you prefer local CLI (`npx @google/clasp`), without global installation and never from Actions. Never commit `.clasprc.json` or `.clasp.json` with real IDs to Git and never create a web deployment.

Under **Project Settings → Script Properties**, set:

- `SOURCE_FILE_ID`: source spreadsheet ID (synthetic in test; real in production).
- `BACKUP_FOLDER_ID`: dedicated private backup folder ID for that environment.
- `BACKUP_ENV` (**required**): exactly `test` in the test environment or `production` in production. Missing, `default` or any other value stops the run and the trigger is not installed. It is only a label separating managed copies: it does **not prove** the data is fictitious. Legacy markers (no `env`, or `default`) are not listed, counted or rotated automatically (clean them manually if desired). If the folder holds valid copies of the same source from the other environment (`test` vs `production`), the run fails before creating or trashing anything.

## 3. Authorization, controlled runs, and single trigger

1. Select `backupHourly` and click **Run**. On the Google consent screen, verify the account and review the broad Drive/Sheets scopes requested. Approve only if you accept account-level access.
2. **First run in an empty folder**: creates up to `4` copies (`recent`, `daily`, `weekly`, `monthly`; the week is ISO-8601, computed by the script from the local `America/Sao_Paulo` date, independent of the project locale), marked with `finance-sheets-backup-v1:` and warning-protected (`setWarningOnly(true)`).
3. **Idempotency**: run `backupHourly` again without editing the spreadsheet — `created` must be `0` (`recent` creates a new copy in a subsequent hour only if the revision changed). To test a new `recent` copy, edit the synthetic spreadsheet after the hour rolls over (do not expect a new `recent` within the same hour).
4. **Critical snapshot and recovery**: run `createCriticalSnapshot` (no automatic rotation). To recover, create a **new copy** from the target backup, inspect all 17 sheets, formulas, and values, and never overwrite the source directly without a prior snapshot.
5. **Hourly trigger**: run `installHourlyTrigger` once (`installed: true, total: 1`). The script first validates the configuration and `BACKUP_ENV`. If multiple `backupHourly` triggers already exist, or one for that handler is not time-driven, it throws explicitly without deleting anything so you can fix it manually under **Triggers**. The API does not expose the interval: confirm manually that the trigger is hourly.
6. **Test → production transition**: after observing the first automatic test run under **Executions**, **delete/disable the test project trigger** before enabling the production trigger.

## 4. Observability, quotas, safe stop, and limits

- **Observability**: each run logs only a sanitized JSON summary via `Logger.log` (`action`, `status`, `created`, `trashed`, `tiers`, `durationMs`), with zero IDs, names, or values. Failures are still rethrown (native trigger failure notifications keep working) but **sanitized**: only the script's own messages (allowlist) reach the log and the exception; native Google exceptions, which may contain IDs, names or values, become `Unexpected backup error`, with no cause or original stack (including the copy-cleanup failure path).
- **Monitoring**: periodically check **Executions** and **Triggers** in Apps Script and enable failure notifications on the trigger.
- **Stop and rollback**: to stop immediately, delete the `backupHourly` trigger under **Triggers**. To roll back data, restore from a verified copy over a prior `createCriticalSnapshot`.
- **Quotas and limits**: monitor free Apps Script quotas and Drive storage (actual duration can only be measured in real Google execution). `setWarningOnly(true)` does not prevent edits/deletion by the owner; backups in the same Google account do not protect against account compromise; rotation runs on every execution, also without new copies, to finish an interrupted rotation; it always keeps the newest valid copies and only considers valid markers (version, source, environment, tier, matching period, numeric `revision`, finite `createdAt`), which are labels, not a cryptographic signature (anyone who can edit a file description can forge them); visual formatting, permissions, and volatile formulas are not compared during validation.

## 5. Responsibility split

- **Owner**: create private folders, set Apps Script properties, review Google permissions, run synthetic tests, remove the test trigger, enable the single production trigger, and perform real recovery testing.
- **Orchestrator / agent**: maintain `scripts/backup/Code.gs` and `Managed.gs`, synthetic tests (`scripts/tests/backup-script.test.ts` and `backup-review.test.ts`), and documentation without accessing real data or accounts.

## 6. Validation evidence (2026-12-08) and open items

Sanitized evidence, no real IDs, names or values.

**Synthetic sample (test):** the first manual run created 4 tiers; a repeat without changes created `0`; critical snapshot `1`; recovery into a separate copy with 17 sheets and 34 formulas verified, no errors (272 cells compared, 6 private copies); duplicate trigger avoided; two temporary 1-minute automatic runs completed (~1.5 s); a synthetic change was detected automatically (~36 s), a new `recent` copy created and the previous version preserved. Automated backup tests: **46** passing (verified locally).

**Production:** first manual run on 2026-12-08 completed in 263968 ms (`created=4 trashed=0`, 4 tiers); Drive confirmed 4 private files, 17 sheets and dimensions equivalent to the source, `pt_BR` locale and `America/Sao_Paulo` time zone. **There was no cell-by-cell read of production.** Installed trigger: exactly 1, `backupHourly`, time-driven, every 1 h, daily notification.

**Open (not declared approved):** first automatic production run; confirmation that the temporary test trigger was removed; production restore into a separate copy. **Deferred by the owner to post-MVP:** excess rotation, controlled failures and edit protection in a real environment — that behavior is covered by synthetic tests only.

## 7. Maintenance, recovery and risks

- **Routine:** check **Executions** and failure notifications; confirm there is exactly 1 `backupHourly` trigger. Do not edit the descriptions (markers) of backup files: they drive rotation and are not signed.
- **Recovery:** make a **new copy** of the desired backup, inspect sheets, formulas and values, and only then use the copy; run `createCriticalSnapshot` before any replacement.
- **Quotas:** the first production run took 4 min 24 s (263968 ms), close to the Apps Script execution limit; larger spreadsheets may exceed it. Monitor free quotas and Drive storage; later runs without changes are much shorter.
- **Same account:** backups live in the same Google account as the spreadsheet and do **not** protect against account compromise or deletion by the owner; `setWarningOnly(true)` only warns. Consider periodically exporting a copy outside the account (manual, outside MVP scope).
- **Excess rotation:** only tested in simulation; until validated for real, keep an eye on the number of copies in the folder.
