# Backup and recovery (Google Apps Script)

Official script: `scripts/backup/Code.gs` (V8, standalone, no web app deployment and never run from GitHub Actions). Real IDs remain **exclusively** in Apps Script Script Properties, never in the repository or Git.

## 1. Two separate environments (synthetic test before production)

Never mix test and production folders, spreadsheets, or triggers. Use **two separate Apps Script projects** and **two dedicated private folders**:

1. **Test environment**: private test folder in Drive + synthetic 17-sheet test spreadsheet + `Finance Sheets Backup (Test)` Apps Script project (`BACKUP_ENV=test`).
2. **Production environment** (only after validating test): dedicated private production folder + real private spreadsheet + new `Finance Sheets Backup` Apps Script project (`BACKUP_ENV=production`).

> `DriveApp` does not enforce privacy by itself: before enabling any trigger, manually verify in Google Drive that both the spreadsheet and backup folder are restricted to your account (no unwanted inherited sharing). If privacy cannot be verified, do not enable backups.

## 2. Apps Script installation (manual default or optional local `clasp`)

- **Default path (lowest friction)**: open `script.google.com` with the owner account, create a standalone project, paste `scripts/backup/Code.gs` into `Code.gs`, and set project timezone to `America/Sao_Paulo` (the script also enforces `America/Sao_Paulo` for period boundaries).
- **Optional alternative (local `clasp`)**: only if you prefer local CLI (`npx @google/clasp`), without global installation and never from Actions. Never commit `.clasprc.json` or `.clasp.json` with real IDs to Git and never create a web deployment.

Under **Project Settings → Script Properties**, set:

- `SOURCE_FILE_ID`: source spreadsheet ID (synthetic in test; real in production).
- `BACKUP_FOLDER_ID`: dedicated private backup folder ID for that environment.
- `BACKUP_ENV` (optional): `test` in test and `production` in production.

## 3. Authorization, controlled runs, and single trigger

1. Select `backupHourly` and click **Run**. On the Google consent screen, verify the account and review the broad Drive/Sheets scopes requested. Approve only if you accept account-level access.
2. **First run in an empty folder**: creates up to `4` copies (`recent`, `daily`, `weekly`, `monthly`), marked with `finance-sheets-backup-v1:` and warning-protected (`setWarningOnly(true)`).
3. **Idempotency**: run `backupHourly` again without editing the spreadsheet — `created` must be `0` (`recent` creates a new copy in a subsequent hour only if the revision changed). To test a new `recent` copy, edit the synthetic spreadsheet after the hour rolls over (do not expect a new `recent` within the same hour).
4. **Critical snapshot and recovery**: run `createCriticalSnapshot` (no automatic rotation). To recover, create a **new copy** from the target backup, inspect all 17 sheets, formulas, and values, and never overwrite the source directly without a prior snapshot.
5. **Hourly trigger**: run `installHourlyTrigger` once (`installed: true, total: 1`). If multiple `backupHourly` triggers already exist, the script throws explicitly without deleting other triggers so you can clean them manually under **Triggers**.
6. **Test → production transition**: after observing the first automatic test run under **Executions**, **delete/disable the test project trigger** before enabling the production trigger.

## 4. Observability, quotas, safe stop, and limits

- **Observability**: each run logs only a sanitized JSON summary via `Logger.log` (`action`, `status`, `created`, `trashed`, `tiers`, `durationMs`), with zero IDs, names, or values. Exceptions are never swallowed so Apps Script native trigger failure notifications keep working.
- **Monitoring**: periodically check **Executions** and **Triggers** in Apps Script and enable failure notifications on the trigger.
- **Stop and rollback**: to stop immediately, delete the `backupHourly` trigger under **Triggers**. To roll back data, restore from a verified copy over a prior `createCriticalSnapshot`.
- **Quotas and limits**: monitor free Apps Script quotas and Drive storage (actual duration can only be measured in real Google execution). `setWarningOnly(true)` does not prevent edits/deletion by the owner; backups in the same Google account do not protect against account compromise; visual formatting, permissions, and volatile formulas are not compared during validation.

## 5. Responsibility split

- **Owner**: create private folders, set Apps Script properties, review Google permissions, run synthetic tests, remove the test trigger, enable the single production trigger, and perform real recovery testing.
- **Orchestrator / agent**: maintain `scripts/backup/Code.gs`, synthetic tests (`scripts/tests/backup-script.test.ts`, 11/11 passing), and documentation without accessing real data or accounts.
