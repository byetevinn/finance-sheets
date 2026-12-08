# Owner real-world acceptance checklist — MVP v1.0

This checklist consolidates only the checks that depend on the owner in a real environment after deployment. **Do not repeat** the real desktop sign-in or physical mobile PWA installation already approved at `5b4a573`, except retesting mobile layout and offline reload after the UI fix lands. Never record real IDs, tokens, or financial values on GitHub.

## 1. Session, authorization, and privacy (#4, #36)

1. **Sign-out and re-login**: in the published app, click `Sign out and clear data`, confirm visual clearing and reload the page to verify no data remains displayed (internal token/memory clearing is covered by automated tests); then sign in again without typing IDs.
2. **Unauthorized account**: in a private window, test with another Google account of yours that has **no** spreadsheet access; confirm fail-closed (`Access denied`) and zero displayed data.
3. **Four privacy modes**: toggle both independent controls (`Hide amounts` and `Hide personal details`), navigate across `Dashboard`, `Receivables`, `Payables`, and `Events`, use the month selector (`Month`) and person filter, reload, and open a second tab to confirm boolean-only persistence and absence of hidden values/names/free categories/references.

## 2. Centavo-by-centavo reconciliation (#7, #8, #9)

Compare displayed totals against the real read-only spreadsheet without double-counting `Grupos de dívidas` with individual `Dívidas`:

- **Receivable (`Dashboard`)**: sum of `Dívidas!K` (`Saldo aberto (auto)`) for rows with an ID.
- **Payable (`Dashboard`)**: sum of `Contas a pagar!L` (`Saldo (auto)`).
- **Net balance**: `Receivable - Payable` (event provisional balances stay separate).
- **Overdue / Undated / Scheduled**: compare against `Dívidas!N` (`Atrasado (auto)`), `Dívidas!M` (`Sem prazo (auto)`), and `Dívidas!L` (`Saldo programado (auto)`).
- **Received in month (`Monthly result`)**: sum of `Recebimentos!F` (`Valor recebido`) whose competence (`Recebimentos!E` effective date first; otherwise linked installment due date `Parcelas!F`) falls in the selected month; unreferenced receipts count only in lifetime total.
- **Installments and Agreements (`Receivables`)**: check `Parcelas!S` vs `Parcelas!J` and active agreements (`Grupos de dívidas!N`, `Acordos!E`).
- **Events (`Events`)**: compare against the literal tab **`Eventos e viagens`** — `O` (`Total despesas (auto)`), `Q` (`Saldo titular (auto)`), and `S`/`T` (`Receber provisório (auto)` / `Pagar provisório (auto)` separate from main totals); `Participantes!J` (`Saldo líquido (auto) = F - G + H - I`) summing to zero; `Rateios!G` (`Parte BRL (auto)`) summing to the expense; negative reversals in `Despesas compartilhadas!J` (`Valor líquido BRL (auto)`, with reversal link in `Despesas compartilhadas!Q` `ID despesa estornada`); and `Acertos financeiros` (`F`, `G`, `J`, `K`, child transfers with `P` not double-counted).

## 3. Short post-deploy check: mobile and offline (#10)

1. After final deployment: open on a real phone (`320–430px`), verify zero horizontal overflow, bottom navigation with `More` menu, safe-area padding, dark theme, month selector, and touch tooltips.
2. Enable airplane/offline mode and reload: confirm the public shell opens with zero cached private data or Google APIs.

## 4. Rotating backups in Apps Script — only after deployment (#6)

1. Follow [backup-en.md](../guides/backup-en.md) on a **synthetic spreadsheet first**: paste `scripts/backup/Code.gs` and `scripts/backup/Managed.gs` (both required) into a standalone project at `script.google.com`, set `SOURCE_FILE_ID`, `BACKUP_FOLDER_ID` and `BACKUP_ENV` (`test`/`production`, required) in script properties, review permissions, and run `backupHourly`.
2. After verifying idempotency, warning protection, `4/3/2/1` retention, and `createCriticalSnapshot`, run `installHourlyTrigger` once and confirm only 1 trigger exists for `backupHourly`.
3. Test recovery by making a **new copy** from a backup (never overwrite the original directly; rollback uses a prior critical snapshot).

4. **Status on 2026-12-08:** installation, authorization, idempotence, critical snapshot, synthetic restore, automatic synthetic execution and change detection verified; first manual production run completed (`created=4`) and a single hourly trigger installed. Post-MVP operational follow-up (#77), non-blocking by owner decision: first automatic production run not yet observed; confirmation of temporary test trigger removal; separate-copy production restore; real excess rotation, controlled failures and warning-only protection. None of these checks is declared passed.

## 5. Minimal `main` branch protection (#12)

Status: **in effect** (ruleset `29024731`). Reference for what was configured:

Under **Settings → Rules → Rulesets** (active ruleset targeting `main`):

- Enable **Require status checks to pass before merging** and select `verify` (`CI`) and `gitleaks` (`Security`).
- Require a pull request, block force pushes and deletions, leave the bypass list empty, and require zero approvals.
