import { useLocale, useT } from "../../shared/i18n/locale-context";
import { CurrencyText } from "../../shared/ui/CurrencyText";
import { revealOnOpen } from "../../shared/ui/motion";
import { StatusBadge } from "../../shared/ui/StatusBadge";
import { DebtDetails } from "./DebtDetails";
import { debtBuckets, type DebtRow } from "./lib/receivables-model";

export function DebtCard({ row }: { row: DebtRow }) {
  const t = useT();
  const locale = useLocale();
  const buckets = debtBuckets(row.debt);
  return (
    <details
      className="fs-card fs-card--interactive p-4"
      onToggle={revealOnOpen}
    >
      <summary className="flex flex-wrap items-center justify-between gap-3">
        <span className="grid gap-1">
          <span className="font-semibold">{row.debt.description}</span>
          <span className="text-sm text-[var(--color-muted)]">
            {row.personName}
          </span>
        </span>
        <span className="flex flex-wrap items-center gap-2">
          {buckets.includes("overdue") && (
            <StatusBadge status="overdue" label={t("status.overdue")} />
          )}
          {buckets.includes("undated") && (
            <StatusBadge status="undated" label={t("status.undated")} />
          )}
          {buckets.includes("scheduled") && (
            <StatusBadge status="pending" label={t("dash.scheduled")} />
          )}
          {buckets.includes("paid") && (
            <StatusBadge status="paid" label={t("status.paid")} />
          )}
          <strong className="text-lg">
            <CurrencyText cents={row.debt.balanceCents} locale={locale} />
          </strong>
        </span>
      </summary>
      <DebtDetails row={row} />
    </details>
  );
}
