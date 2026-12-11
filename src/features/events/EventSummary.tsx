import { useLocale, useT } from "../../shared/i18n/locale-context";
import { usePersonalPrivacy } from "../../shared/privacy/privacy-context";
import { formatPercent } from "../../shared/lib/format-locale";
import { CurrencyText } from "../../shared/ui/CurrencyText";
import { StatusBadge } from "../../shared/ui/StatusBadge";
import { Users, Wallet } from "../../shared/ui/icons";
import { MetricCard } from "../../shared/ui/MetricCard";
import { CategoryIcon, categoryLabelKey } from "./CategoryIcon";
import type { EventDetail } from "./lib/event-model";

/**
 * Summary section: cost, my share and my balance by the event's own rules, categories with
 * amounts and proportions that reconcile with the cost, and the recorded-vs-provisional split of
 * the settlements. Unknown amounts stay "—"; nothing here is a new calculation.
 */
export function EventSummary({ detail }: { detail: EventDetail }) {
  const t = useT();
  const locale = useLocale();
  const { hidden: personalHidden } = usePersonalPrivacy();
  const money = (c: number | null) => (
    <CurrencyText cents={c} locale={locale} />
  );
  const label = (cat: string | null) => {
    const key = categoryLabelKey(cat);
    if (key) return t(key);
    if (cat === null) return t("ev.noCategory");
    return personalHidden ? t("ev.catOther") : cat;
  };
  const cost = detail.costCents;
  const proportional =
    detail.complete &&
    cost !== null &&
    cost > 0 &&
    detail.categories.every((c) => c.totalCents !== null);
  return (
    <div className="grid gap-5">
      {detail.partial && (
        <p role="alert" className="m-0 text-sm text-[var(--color-warning)]">
          {t("evx.partial")}
        </p>
      )}
      <div className="metric-grid">
        <MetricCard icon={Wallet} label={t("ev.cost")} value={money(cost)} />
        <MetricCard
          icon={Wallet}
          label={t("evx.myShare")}
          value={money(detail.ownerShareCents)}
          hint={detail.ownerName ?? undefined}
        />
        <MetricCard
          icon={Wallet}
          tone="income"
          label={t("ev.ownerBalance")}
          value={money(detail.event.ownerBalanceCents)}
          hint={detail.ownerName ?? undefined}
        />
        <MetricCard
          icon={Users}
          label={t("ev.participants")}
          value={detail.participantTotal}
          hint={detail.participantsProven ? undefined : t("evx.countPartial")}
        />
      </div>
      {cost !== null &&
        detail.event.totalCents !== null &&
        detail.event.totalCents !== cost && (
          <p role="alert" className="m-0 text-sm text-[var(--color-warning)]">
            {t("evx.costDiverges")}: {money(detail.event.totalCents)}
          </p>
        )}
      <p className="m-0 text-xs text-[var(--color-muted)]">
        {t("evx.shareNote")}
      </p>
      <section aria-labelledby="ev-cat-sum" className="grid gap-2">
        <h3 id="ev-cat-sum" className="font-semibold">
          {t("ev.categories")}
        </h3>
        <ul className="m-0 grid list-none gap-2 p-0 sm:grid-cols-2">
          {detail.categories.map((c) => (
            <li
              key={c.category ?? "none"}
              className="grid gap-1 rounded-lg border border-[var(--color-border-subtle)] p-3 text-sm"
            >
              <span className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2">
                  <CategoryIcon category={c.category} />
                  {label(c.category)} ({c.count})
                </span>
                <strong className="tabular-nums">{money(c.totalCents)}</strong>
              </span>
              {proportional && c.totalCents !== null && cost !== null && (
                <span className="text-xs text-[var(--color-muted)]">
                  {formatPercent(c.totalCents / cost, locale, 1)}
                </span>
              )}
            </li>
          ))}
        </ul>
        <p className="m-0 text-xs text-[var(--color-muted)]">
          {t(proportional ? "evx.catNote" : "evx.catUnknown")}
        </p>
      </section>
      <section
        aria-label={t("evx.tab.settlements")}
        className="grid gap-1 text-sm"
      >
        <p className="m-0 flex flex-wrap items-center gap-2">
          <strong>{detail.formalized.length}</strong>{" "}
          {t("evx.settlementsRegistered")}
          {detail.scope === "mine" && ` (${t("evx.scopeMineShort")})`}
          {!detail.settlementsProven && ` · ${t("evx.countPartial")}`}
        </p>
        <p className="m-0 flex flex-wrap items-center gap-2">
          <strong>
            {detail.suggestionsKnown ? detail.suggestions.length : "—"}
          </strong>{" "}
          {t("evx.settlementsSuggested")}
          {detail.scope === "mine" && ` (${t("evx.scopeMineShort")})`}
          <StatusBadge status="provisional" label={t("status.provisional")} />
        </p>
      </section>
    </div>
  );
}
