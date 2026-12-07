# Backup and recovery

The standalone script in `scripts/backup/Code.gs` still requires end-to-end validation by the owner in a synthetic environment before use with real data. IDs remain only in Apps Script project properties, never in the repository.

## 1. Apps Script installation (synthetic spreadsheet first)

1. Create a private Google Drive folder dedicated to backup copies and copy its ID.
2. Create or open a **synthetic test spreadsheet** (for example, from the synthetic template) and copy its ID.
3. Open Google Apps Script (`script.google.com`) with the owner account and create a standalone project.
4. Replace `Code.gs` with the contents of `scripts/backup/Code.gs`.
5. In **Project Settings**:
   - Check the project timezone (`America/Sao_Paulo`, or your desired timezone for daily/weekly/monthly boundaries).
   - Under **Script Properties**, add:
     - `SOURCE_FILE_ID`: ID of the **synthetic** test spreadsheet.
     - `BACKUP_FOLDER_ID`: ID of the private backup folder.

## 2. Initial authorization and test run

1. Select `backupHourly` in the editor and click **Run** for the first time.
2. On the Google authorization prompt:
   - Verify the selected account and review requested permissions (Google Drive and Google Sheets access to read the source, create copies in the configured folder, apply warning protection, and trash excess managed backups).
   - Approve only if the requested scopes match expectations.
3. Confirm that created copies in the folder have the `finance-sheets-backup-v1:` marker in their description and warning protection on their sheets.
4. Run `backupHourly` again without editing the test spreadsheet and confirm idempotency (no new `recent` copy created when the revision has not changed).
5. Only after validating with the synthetic spreadsheet, run `installHourlyTrigger` once to create the hourly trigger (it avoids duplicating existing `backupHourly` triggers).
6. To test manual critical snapshots before structural changes, run `createCriticalSnapshot` (creates a separate copy without automatic rotation).

## 3. Retention policy and limits

- **Managed retention**: up to `4` recent copies (hourly, only when changed), `3` daily, `2` weekly, and `1` monthly (10 normal copies maximum), plus `critical` snapshots without automatic rotation.
- **Safe order**: a copy is validated (Google Sheets MIME type, sheet count and names, formulas and non-formula values, and a check that the source did not change during copying), warning-protected, and marked before any rotation occurs. Files without the `finance-sheets-backup-v1:` marker or with a different `sourceId` are ignored.
- **Immutability limitation**: warning protection (`setWarningOnly(true)`) reduces accidental edits, but is **not immutable** — the owner can still edit or delete any backup.
- **Quotas and costs**: check Apps Script quotas and available Google Drive storage before enabling the trigger; stop immediately on unexpected errors or costs. Permissions, visual formatting, and volatile results are not compared during validation.

## 4. Controlled recovery on a test copy

1. Locate the target backup copy (recent, daily, weekly, monthly, or critical) in the backup folder.
2. Make a **new copy** of that backup (do not work directly on the backup file or the original spreadsheet).
3. On the new recovery copy:
   - Inspect all 17 sheets, formulas, and expected values.
   - For **selective recovery**, copy only verified records or sheets into a working copy, validating IDs and totals before any permanent change.
4. Before applying any change to another spreadsheet, create a `createCriticalSnapshot` of the current source. Never restore directly over the original without explicit confirmation and a prior snapshot.

## 5. Simulated vs. real validation boundary

- **Simulated validation (completed by the agent)**: 8 automated tests in `scripts/tests/backup-script.test.ts` with in-memory mocks covering 4/3/2/1 retention, critical snapshot preservation, non-rotation of source or unmanaged files, lock/idempotency, and rotation abort on copy, structure, value, or concurrent source-change failures.
- **Real validation (pending by the owner)**: Apps Script project setup, authorization prompt review, execution against a synthetic spreadsheet in Drive, quota/hourly-trigger verification, and real controlled recovery exercise on a test copy.
