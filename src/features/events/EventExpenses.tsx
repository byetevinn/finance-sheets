import { useMemo, useState, type ReactNode } from "react";
import { usePersonalPrivacy } from "../../shared/privacy/privacy-context";
import { useLocale, useT } from "../../shared/i18n/locale-context";
import { CurrencyText } from "../../shared/ui/CurrencyText";
import { formatIsoDate } from "../../shared/ui/DueInfo";
import { ResponsiveTable } from "../../shared/ui/ResponsiveTable";
import { CategoryIcon, categoryLabelKey } from "./CategoryIcon";
import { ExpenseFilterBar } from "./ExpenseFilterBar";
import type { EventDetail, EventScope, SplitRow } from "./lib/event-model";
import {
  NO_EXPENSE_FILTERS,
  expenseOptions,
  filterExpenses,
  filteredTotal,
  hasExpenseFilters,
  type ExpenseFilters,
} from "./lib/expense-filter";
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

function SplitComposition({
  rows,
  totalCents,
  amountCents,
  mismatch,
  money,
}: {
  rows: SplitRow[];
  totalCents: number | null;
  amountCents: number | null;
  mismatch: boolean;
  money: (c: number | null) => ReactNode;
}) {
  const t = useT();
  const { hidden: personalHidden } = usePersonalPrivacy();
  return (
    <details className="text-xs">
      <summary className="cursor-pointer font-semibold text-[var(--color-primary)]">
        {t("evx.split.show")}
      </summary>
      {rows.length === 0 ? (
        <p className="m-0 mt-1 text-[var(--color-muted)]">
          {t("evx.split.none")}
        </p>
      ) : (
        <div className="mt-1 grid gap-1">
          <p className="m-0 font-semibold">{t("evx.split.title")}</p>
          <ul className="m-0 grid list-none gap-0.5 p-0">
            {rows.map((r, i) => (
              <li
                key={`${r.personId}-${i}`}
                className="flex justify-between gap-3"
              >
                <span>
                  {r.name ?? t("ev.unknownPerson")}
                  {r.mode && !personalHidden ? ` · ${r.mode}` : ""}
                </span>
                <strong className="tabular-nums">{money(r.shareCents)}</strong>
              </li>
            ))}
          </ul>
          <p className="m-0 flex justify-between gap-3 border-t border-[var(--color-border-subtle)] pt-0.5">
            <span>{t("ev.share")}</span>
            <strong className="tabular-nums">{money(totalCents)}</strong>
          </p>
          {mismatch && (
            <p role="alert" className="m-0 text-[var(--color-warning)]">
              {t("evx.split.mismatch")} ({money(amountCents)})
            </p>
          )}
        </div>
      )}
    </details>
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
  const [filters, setFilters] = useState<ExpenseFilters>(NO_EXPENSE_FILTERS);
  const options = useMemo(() => expenseOptions(detail), [detail]);
  const shown = useMemo(
    () => filterExpenses(detail.expenses, filters),
    [detail.expenses, filters],
  );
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
        <ExpenseFilterBar
          options={options}
          filters={filters}
          onFilters={setFilters}
          categoryLabel={label}
        />
        {hasExpenseFilters(filters) && (
          <p role="status" className="m-0 text-sm text-[var(--color-muted)]">
            {t("evx.showing")} {shown.length} {t("evx.of")}{" "}
            {detail.expenses.length} · {t("evx.filteredTotal")}:{" "}
            {money(filteredTotal(detail, shown))}
          </p>
        )}
        {shown.length === 0 && (
          <p className="m-0 text-sm">{t("evx.filter.empty")}</p>
        )}
        <ResponsiveTable
          caption={t("ev.expenses")}
          rows={shown}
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
                  <SplitComposition
                    rows={r.split}
                    totalCents={r.splitTotalCents}
                    amountCents={r.expense.amountCents}
                    mismatch={r.splitMismatch}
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
