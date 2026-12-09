import { useLocale, useT } from "../../shared/i18n/locale-context";
import { formatMonthLong } from "../../shared/lib/format-locale";
import { CurrencyText } from "../../shared/ui/CurrencyText";
import { DueInfo, formatIsoDate } from "../../shared/ui/DueInfo";
import { ResponsiveTable } from "../../shared/ui/ResponsiveTable";
import { revealOnOpen } from "../../shared/ui/motion";
import { StatusBadge } from "../../shared/ui/StatusBadge";
import type { PayableRow } from "./lib/payables-model";

export function PayableCard({ row }: { row: PayableRow }) {
  const t = useT();
  const locale = useLocale();
  const money = (c: number | null) => (
    <CurrencyText cents={c} locale={locale} />
  );
  const p = row.payable;
  return (
    <details
      className="fs-card fs-card--interactive p-4"
      onToggle={revealOnOpen}
    >
      <summary className="flex flex-wrap items-center justify-between gap-3">
        <span className="grid gap-1">
          <span className="font-semibold">{p.description}</span>
          <span className="text-sm text-[var(--color-muted)]">
            {row.creditorName}
          </span>
        </span>
        <span className="flex flex-wrap items-center gap-2">
          {row.bucket === "late" && (
            <StatusBadge status="overdue" label={t("status.overdue")} />
          )}
          {row.bucket === "undated" && (
            <StatusBadge status="undated" label={t("status.undated")} />
          )}
          {row.bucket === "open" && (
            <StatusBadge status="pending" label={t("status.pending")} />
          )}
          {row.bucket === "paid" && (
            <StatusBadge status="paid" label={t("status.paid")} />
          )}
          <strong className="text-lg">{money(p.balanceCents)}</strong>
        </span>
      </summary>
      <div className="grid gap-4 pt-3 text-sm">
        <p className="m-0">
          <DueInfo
            date={p.dueDate}
            kind={row.kind}
            late={row.bucket === "late"}
          />
          {p.installmentNumber !== null && (
            <>
              {" "}
              · {t("rec.installments")} #{p.installmentNumber}
            </>
          )}
        </p>
        <dl className="detail-grid text-sm">
          {[
            [t("rec.original"), p.originalCents],
            [t("rec.adjustment"), p.adjustmentCents],
            [t("pay.paid"), p.paidCents],
            [t("rec.balance"), p.balanceCents],
          ].map(([label, cents]) => (
            <div key={String(label)}>
              <dt className="text-[var(--color-muted)]">{label}</dt>
              <dd className="m-0 font-semibold">{money(Number(cents))}</dd>
            </div>
          ))}
        </dl>
        {row.diverges && (
          <p
            role="alert"
            className="m-0 font-semibold text-[var(--color-warning)]"
          >
            {t("rec.diverges")}: {money(row.expectedBalanceCents)}
          </p>
        )}
        {row.overpaidCents > 0 && (
          <p
            role="alert"
            className="m-0 font-semibold text-[var(--color-warning)]"
          >
            {t("pay.overpaid")}: {money(row.overpaidCents)}
          </p>
        )}
        <section aria-label={t("pay.payments")} className="grid gap-2">
          <h4 className="font-semibold">{t("pay.payments")}</h4>
          <ResponsiveTable
            caption={t("pay.payments")}
            rows={row.payments}
            rowKey={(x) => x.id}
            columns={[
              {
                key: "d",
                header: t("hist.date"),
                render: (x) => formatIsoDate(x.date, locale, t("date.unknown")),
              },
              {
                key: "m",
                header: t("dash.col.month"),
                render: (x) =>
                  formatMonthLong(x.referenceMonth, locale, t("rec.noMonth")),
              },
              {
                key: "a",
                header: t("hist.amount"),
                align: "end",
                render: (x) => money(x.amountCents),
              },
            ]}
          />
        </section>
      </div>
    </details>
  );
}
