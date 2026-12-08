# Owner real-world acceptance checklist — MVP v1.0

This checklist consolidates only the checks that depend on the owner in a real environment. **Do not repeat** the real desktop sign-in or physical mobile PWA installation already approved at `5b4a573`, except retesting mobile layout and offline reload after the UI fix lands. Never record real IDs, tokens, or financial values on GitHub.

## 1. Session, authorization, and privacy (#4, #36)

1. **Sign-out and re-login**: in the published app, click `Sign out and clear data`, confirm the screen clears, reload the page, and sign in again without typing IDs.
2. **Unauthorized account**: in a private window, test with another Google account of yours that has **no** spreadsheet access; confirm fail-closed (`Access denied`) and zero leaked data.
3. **Four privacy modes**: toggle both independent controls (`Hide amounts` and `Hide personal details`), navigate across `Dashboard`, `Receivables`, `Payables`, and `Events`, reload, and open a second tab to confirm boolean-only persistence and absence of hidden values/names/free categories.

## 2. Centavo-by-centavo reconciliation (#7, #8, #9)

Compare displayed totals against the real read-only spreadsheet without double-counting groups with individual debts:

- **Receivable (`Dashboard`)**: sum of `Dívidas!K (Saldo aberto)` for rows with an ID.
- **Payable (`Dashboard`)**: sum of `Contas a pagar!L (Saldo)`.
- **Net balance**: `Receivable - Payable` (excludes provisional event balances).
- **Overdue / Undated / Scheduled**: compare against `Dívidas!N`, `Dívidas!M`, and `Dívidas!L`.
- **Received in month (`Monthly result`)**: sum of `Recebimentos!F` whose competence (`Recebimentos!E` effective date first; otherwise linked installment due date `Parcelas!F`) falls in the selected month; unreferenced receipts count only in lifetime total.
- **Installments and Agreements (`Receivables`)**: check `Parcelas!S` vs `Parcelas!J` and active agreements (`Grupos de dívidas!N`, `Acordos!E`).
- **Events (`Events`)**: check `Eventos!O`, `Eventos!S/T` (provisional totals separated), `Participantes!J` summing to zero, `Rateios!G` summing to the expense, negative reversals (`Despesas!Q`), and `Acertos financeiros` (child transfers with `P` not double-counted).

## 3. Mobile and offline PWA after fix (#10)

1. After the mobile fix is merged and published: open on a real phone (`320–430px`), verify zero horizontal overflow, bottom navigation, safe-area padding, dark theme, calendar, and touch tooltips.
2. Enable airplane/offline mode and reload: confirm the public shell opens with zero cached private data or Google APIs.

## 4. Rotating backups in Apps Script (#6)

1. Follow [backup-en.md](../guides/backup-en.md) on a **synthetic spreadsheet first**: paste `scripts/backup/Code.gs` into a standalone project at `script.google.com`, set `SOURCE_FILE_ID` and `BACKUP_FOLDER_ID` in script properties, review permissions, and run `backupHourly`.
2. After verifying idempotency, warning protection, `4/3/2/1` retention, and `createCriticalSnapshot`, run `installHourlyTrigger` once and confirm only 1 trigger exists for `backupHourly`.
3. Test recovery by making a **new copy** from a backup (never overwrite the original directly; rollback uses a prior critical snapshot).

## 5. Minimal `main` branch protection (#12)

Under **Settings → Branches → Add branch protection rule** (`main`):

- Enable **Require a pull request before merging**.
- Enable **Require status checks to pass before merging** and select `verify` (`CI`) and `gitleaks` (`Security`).
- Enable **Do not allow bypassing the above settings** and keep force pushes/deletions disabled.
