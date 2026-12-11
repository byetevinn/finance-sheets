import { useLocale, useT } from "../../shared/i18n/locale-context";
import { formatMonthLong } from "../../shared/lib/format-locale";
import { CurrencyText } from "../../shared/ui/CurrencyText";
import { DueInfo, formatIsoDate } from "../../shared/ui/DueInfo";
import { ResponsiveTable } from "../../shared/ui/ResponsiveTable";
import type { SnapshotView } from "../../shared/lib/snapshot-view";
import { EventOriginLink } from "../events/EventOriginLink";
import type { PayableRow } from "./lib/payables-model";

export function PayableDetails({
  row,
  snapshot,
}: {
  row: PayableRow;
  snapshot: SnapshotView;
}) {
  const t = useT();
  const locale = useLocale();
  const money = (c: number | null) => (
    <CurrencyText cents={c} locale={locale} />
  );
  const p = row.payable;
  return (
    <div className="grid gap-4 text-sm">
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
      {row.uncertain && (
        <p
          role="note"
          className="m-0 font-semibold text-[var(--color-warning)]"
        >
          {t("agenda.uncertain.coverage")}
        </p>
      )}
      <EventOriginLink snapshot={snapshot} payableId={p.id} />
      <dl className="detail-grid text-sm">
        {(
          [
            [t("rec.balance"), p.balanceCents],
            [t("rec.original"), p.originalCents],
            [t("pay.paid"), p.paidCents],
            ...(p.adjustmentCents
              ? [[t("rec.adjustment"), p.adjustmentCents]]
              : []),
          ] as [string, number | null][]
        ).map(([label, cents]) => (
          <div key={label}>
            <dt className="text-[var(--color-muted)]">{label}</dt>
            <dd className="m-0 font-semibold">{money(cents)}</dd>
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
  );
}
