# Backup and recovery

The standalone script in `scripts/backup/Code.gs` still requires end-to-end validation in a synthetic environment before use. The agent did not install it. In your own Apps Script project, set `SOURCE_FILE_ID` and `BACKUP_FOLDER_ID` as script properties, choose a private folder and check the project timezone. IDs remain in your project's properties, never in the repository. Review requested Google permissions before authorization.

Only after validating with a synthetic spreadsheet, the owner may run `installHourlyTrigger` to create an hourly trigger. Existing triggers are not duplicated. `backupHourly` uses a lock and keeps up to four recent copies when changed, three daily, two weekly and one monthly. `createCriticalSnapshot` creates a separate copy without automatic rotation. Excess managed normal copies go to trash only after a copy has been validated; unmarked files are ignored.

Copied sheets receive warning protections to reduce accidental edits. This is not immutability: the owner can alter or delete any backup. The script compares type, sheet names, formulas and non-formula values and checks whether the source changed during copying; permissions, formatting and volatile results are not validated. Check your account's quotas and storage before enabling the trigger; stop on errors or unexpected costs.

To test recovery, make a new copy of a backup, inspect its sheets, formulas and synthetic values, and test queries against it. For selective recovery, work on that copy and verify the data before changing another file. Never restore directly over the original without confirmation and an appropriate snapshot. The agent has not performed a real recovery.
