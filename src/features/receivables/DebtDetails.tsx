import { useLocale, useT } from "../../shared/i18n/locale-context";
import { dueKind } from "../../shared/lib/due-kind";
import { usePrivacy } from "../../shared/privacy/privacy-context";
import { formatMonthLong } from "../../shared/lib/format-locale";
import { CurrencyText } from "../../shared/ui/CurrencyText";
import { DueInfo, formatIsoDate } from "../../shared/ui/DueInfo";
import { ResponsiveTable } from "../../shared/ui/ResponsiveTable";
import type { DebtRow } from "./lib/receivables-model";

export function DebtDetails({ row }: { row: DebtRow }) {
  const t = useT();
  const locale = useLocale();
  const { hidden } = usePrivacy();
  // Free text may embed amounts: shown only while values are visible.
  const sensitive = (text: string) =>
    hidden ? t("privacy.historyHidden") : text;
  const money = (c: number | null) => (
    <CurrencyText cents={c} locale={locale} />
  );
  const date = (d: string | null) =>
    formatIsoDate(d, locale, t("date.unknown"));
  return (
    <div className="grid gap-5 pt-3">
      {row.group && (
        <p className="m-0 text-sm text-[var(--color-muted)]">
          <strong>{row.group.name}</strong> · {t("rec.groupNote")}:{" "}
          {money(row.group.balanceCents)}
        </p>
      )}
      <dl className="detail-grid text-sm">
        {[
          [t("rec.original"), row.debt.originalCents],
          [t("rec.adjustment"), row.debt.adjustmentCents],
          [t("dash.received"), row.debt.receivedCents],
          [t("rec.balance"), row.debt.balanceCents],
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
          className="text-sm font-semibold text-[var(--color-warning)]"
        >
          {t("rec.diverges")}: {money(row.expectedBalanceCents)}
        </p>
      )}
      {row.overpaidCents > 0 && (
        <p
          role="alert"
          className="text-sm font-semibold text-[var(--color-warning)]"
        >
          {t("rec.overpaid")}: {money(row.overpaidCents)}
        </p>
      )}

      <section aria-label={t("rec.installments")} className="grid gap-2">
        <h4 className="font-semibold">{t("rec.installments")}</h4>
        <ResponsiveTable
          caption={t("rec.installments")}
          rows={row.installments}
          rowKey={(i) => i.id}
          columns={[
            {
              key: "v",
              header: t("rec.version"),
              render: (i) => `v${i.version} · #${i.number}`,
            },
            {
              key: "d",
              header: t("rec.due"),
              render: (i) => (
                <DueInfo
                  date={i.dueDate}
                  kind={dueKind(
                    i.dueDate,
                    i.forecastKind === "flexible"
                      ? "flexible"
                      : (i.datePrecision ?? i.forecastKind),
                  )}
                />
              ),
            },
            {
              key: "e",
              header: t("rec.expected"),
              align: "end",
              render: (i) => money(i.expectedCents),
            },
            {
              key: "r",
              header: t("dash.received"),
              align: "end",
              render: (i) => money(i.receivedCents),
            },
            {
              key: "b",
              header: t("rec.balance"),
              align: "end",
              render: (i) => money(i.balanceCents),
            },
          ]}
        />
      </section>

      <section aria-label={t("rec.receipts")} className="grid gap-2">
        <h4 className="font-semibold">{t("rec.receipts")}</h4>
        <ResponsiveTable
          caption={t("rec.receipts")}
          rows={row.receipts}
          rowKey={(r) => r.id}
          columns={[
            { key: "d", header: t("hist.date"), render: (r) => date(r.date) },
            {
              key: "m",
              header: t("dash.col.month"),
              render: (r) =>
                formatMonthLong(r.referenceMonth, locale, t("rec.noMonth")),
            },
            {
              key: "a",
              header: t("hist.amount"),
              align: "end",
              render: (r) => money(r.amountCents),
            },
          ]}
        />
      </section>

      {row.agreements.length > 0 && (
        <section aria-label={t("rec.agreements")} className="grid gap-2">
          <h4 className="font-semibold">{t("rec.agreements")}</h4>
          <ul className="m-0 grid list-none gap-2 p-0 text-sm">
            {row.agreements.map((a) => (
              <li
                key={a.id}
                className="rounded-lg border border-[var(--color-border-subtle)] p-3"
              >
                <strong>v{a.version}</strong> · {a.modality ?? "—"} ·{" "}
                {a.status ?? "—"}
                {a.monthlyMinimumCents !== null && (
                  <>
                    {" "}
                    · {t("rec.minimum")}: {money(a.monthlyMinimumCents)}
                  </>
                )}
                {a.notes && (
                  <p className="m-0 mt-1 text-[var(--color-muted)]">
                    {sensitive(a.notes)}
                  </p>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {row.history.length > 0 && (
        <section aria-label={t("hist.title")} className="grid gap-2">
          <h4 className="font-semibold">{t("hist.title")}</h4>
          <ol className="m-0 grid list-none gap-2 p-0 text-sm">
            {row.history.map((h) => (
              <li
                key={h.id}
                className="rounded-lg border border-[var(--color-border-subtle)] p-3"
              >
                {date(h.effectiveDate)} · {h.kind ?? "—"}
                {(h.before || h.after) && (
                  <>
                    {" "}
                    ·{" "}
                    {hidden
                      ? t("privacy.historyHidden")
                      : `${h.before ?? "—"} → ${h.after ?? "—"}`}
                  </>
                )}
                {h.notes && (
                  <p className="m-0 mt-1 text-[var(--color-muted)]">
                    {sensitive(h.notes)}
                  </p>
                )}
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}
