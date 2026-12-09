import { useLocale, useT } from "../../shared/i18n/locale-context";
import {
  usePersonalPrivacy,
  usePrivacy,
} from "../../shared/privacy/privacy-context";
import { CurrencyText } from "../../shared/ui/CurrencyText";
import { StatusBadge } from "../../shared/ui/StatusBadge";
import type { EventDetail } from "./lib/event-model";

export function EventSettlements({ detail }: { detail: EventDetail }) {
  const t = useT();
  const locale = useLocale();
  const money = (c: number | null) => (
    <CurrencyText cents={c} locale={locale} />
  );
  const { hidden: personalHidden } = usePersonalPrivacy();
  const { hidden: valuesHidden } = usePrivacy();
  // Unknown people never fall back to the raw ID while identification is hidden.
  const name = (id: string | null) =>
    (id && detail.names.get(id)) ||
    (id ? (personalHidden ? t("ev.unknownPerson") : id) : "—");
  // The obligation reference is free/polymorphic text: it may carry names or amounts.
  const hideRef = personalHidden || valuesHidden;
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6">
      <section
        aria-labelledby="ev-sug"
        className="grid gap-2 rounded-xl border border-dashed border-[var(--color-warning)] p-4"
      >
        <h3
          id="ev-sug"
          className="flex flex-wrap items-center gap-2 font-semibold"
        >
          {t("ev.suggestions")}{" "}
          <StatusBadge status="provisional" label={t("status.provisional")} />
        </h3>
        <p className="m-0 text-sm text-[var(--color-muted)]">
          {t("ev.suggestionsNote")}
        </p>
        {detail.suggestions.length === 0 ? (
          <p className="m-0 text-sm">{t("ev.noSuggestions")}</p>
        ) : (
          <ul className="m-0 grid list-none gap-2 p-0 text-sm">
            {detail.suggestions.map((s) => (
              <li key={`${s.debtorId}-${s.creditorId}`}>
                {name(s.debtorId)} → {name(s.creditorId)}:{" "}
                <strong>{money(s.amountCents)}</strong>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section aria-labelledby="ev-fin" className="grid gap-2">
        <h3 id="ev-fin" className="font-semibold">
          {t("ev.formalized")}
        </h3>
        {detail.formalized.length === 0 ? (
          <p className="m-0 text-sm">{t("ev.noFormalized")}</p>
        ) : (
          <ul className="m-0 grid list-none gap-2 p-0 text-sm">
            {detail.formalized.map((x) => (
              <li
                key={x.id}
                className="rounded-lg border border-[var(--color-border-subtle)] p-3"
              >
                {name(x.debtorId)} → {name(x.creditorId)}:{" "}
                <strong>{money(x.amountCents)}</strong> · {t("pay.paid")}:{" "}
                {money(x.paidCents)} · {t("rec.balance")}:{" "}
                {money(x.balanceCents)}
                {x.obligationId && (
                  <>
                    {" "}
                    ·{" "}
                    {hideRef
                      ? t("ev.linkedHidden")
                      : `${t("ev.linked")}: ${x.obligationId}`}
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
