import type { ReactNode } from "react";
import { usePersonalPrivacy } from "../../shared/privacy/privacy-context";
import { useLocale, useT } from "../../shared/i18n/locale-context";
import { CurrencyText } from "../../shared/ui/CurrencyText";
import { formatIsoDate } from "../../shared/ui/DueInfo";
import { ResponsiveTable } from "../../shared/ui/ResponsiveTable";
import { CategoryIcon, categoryLabelKey } from "./category-icon";
import type { EventDetail, EventScope } from "./lib/event-model";
import {
  installmentDetail,
  type InstallmentDetail,
} from "./lib/installment-detail";

function InstallmentNote({
  detail,
  money,
}: {
  detail: InstallmentDetail;
  money: (c: number | null) => ReactNode;
}) {
  const t = useT();
  if (detail.kind === "none") return null;
  return (
    <span className="text-xs text-[var(--color-muted)]">
      {detail.count}×{" "}
      {detail.kind === "known"
        ? money(detail.cents)
        : t("ev.installmentUnknown")}
    </span>
  );
}

export function EventExpenses({
  detail,
  scope,
}: {
  detail: EventDetail;
  scope: EventScope;
}) {
  const t = useT();
  const locale = useLocale();
  const money = (c: number | null) => (
    <CurrencyText cents={c} locale={locale} />
  );
  const { hidden: personalHidden } = usePersonalPrivacy();
  const label = (cat: string | null) => {
    const key = categoryLabelKey(cat);
    if (key) return t(key);
    if (cat === null) return t("ev.noCategory");
    // Free-text category: never printed while identification is hidden.
    return personalHidden ? t("ev.catOther") : cat;
  };
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6">
      <section aria-labelledby="ev-exp" className="grid gap-2">
        <h3 id="ev-exp" className="font-semibold">
          {t("ev.expenses")}
        </h3>
        <ResponsiveTable
          caption={t("ev.expenses")}
          rows={detail.expenses}
          rowKey={(r) => r.expense.id}
          columns={[
            {
              key: "d",
              header: t("hist.date"),
              render: (r) =>
                formatIsoDate(r.expense.date, locale, t("date.unknown")),
            },
            {
              key: "n",
              header: t("ev.expense"),
              render: (r) => (
                <span className="inline-flex flex-wrap items-center gap-2">
                  <CategoryIcon category={r.expense.category} />
                  {r.expense.description}
                  {r.expense.kind === "refund" && (
                    <em className="text-xs">({t("ev.refund")})</em>
                  )}
                  <InstallmentNote
                    detail={installmentDetail(
                      r.expense.installmentCount,
                      r.expense.installmentCents,
                    )}
                    money={money}
                  />
                </span>
              ),
            },
            { key: "p", header: t("ev.payer"), render: (r) => r.payerName },
            {
              key: "a",
              header: t("hist.amount"),
              align: "end",
              render: (r) => money(r.expense.amountCents),
            },
            ...(scope === "mine"
              ? [
                  {
                    key: "m",
                    header: t("ev.yourShare"),
                    align: "end" as const,
                    render: (r: (typeof detail.expenses)[number]) =>
                      money(r.ownerShareCents),
                  },
                ]
              : []),
          ]}
        />
      </section>
      <section aria-labelledby="ev-cat" className="grid gap-2">
        <h3 id="ev-cat" className="font-semibold">
          {t("ev.categories")}
        </h3>
        <ul className="m-0 grid list-none gap-2 p-0 sm:grid-cols-2">
          {detail.categories.map((c) => (
            <li
              key={c.category ?? "none"}
              className="flex items-center justify-between rounded-lg border border-[var(--color-border-subtle)] p-3 text-sm"
            >
              <span className="inline-flex items-center gap-2">
                <CategoryIcon category={c.category} />
                {label(c.category)} ({c.count})
              </span>
              <strong>{money(c.totalCents)}</strong>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
