import { moduleAvailable } from "../../domain/availability";
import { useLocale, useT } from "../../shared/i18n/locale-context";
import type { MessageKey } from "../../shared/i18n/messages";
import { formatDate, formatMonthLong } from "../../shared/lib/format-locale";
import type { SnapshotView } from "../../shared/lib/snapshot-view";
import { CurrencyText } from "../../shared/ui/CurrencyText";
import {
  buildPersonHistory,
  type HistoryEntry,
  type HistoryEntryKind,
} from "./lib/person-history";
import type { PersonRow } from "./lib/people-model";

const KIND_KEY: Record<HistoryEntryKind, MessageKey> = {
  receipt: "people.history.receipt",
  payment: "people.history.payment",
  agreement: "people.history.agreement",
  record: "people.history.record",
};

function Entry({ e }: { e: HistoryEntry }) {
  const t = useT();
  const locale = useLocale();
  const when = e.date
    ? formatDate(e.date, locale, t("date.unknown"))
    : e.referenceMonth
      ? `${t("people.history.competenceOf")}: ${formatMonthLong(e.referenceMonth, locale, t("rec.noMonth"))}`
      : t("date.unknown");
  return (
    <li className="grid gap-0.5 rounded-lg border border-[var(--color-border-subtle)] p-3 text-sm">
      <span className="flex flex-wrap items-baseline justify-between gap-2">
        <strong>
          {t(KIND_KEY[e.kind])}
          {e.version !== null &&
            ` · ${t("people.history.version")} ${e.version}`}
          {e.label && ` · ${e.label}`}
        </strong>
        {e.kind === "receipt" || e.kind === "payment" ? (
          <strong className="tabular-nums">
            <CurrencyText cents={e.amountCents} locale={locale} />
          </strong>
        ) : null}
      </span>
      <span className="text-[var(--color-muted)]">{when}</span>
      {e.date && e.referenceMonth && (
        <span className="text-xs text-[var(--color-muted)]">
          {t("people.history.competenceOf")}:{" "}
          {formatMonthLong(e.referenceMonth, locale, t("rec.noMonth"))}
        </span>
      )}
      {e.title && <span className="break-words">{e.title}</span>}
      {e.recordedAt && !e.date && (
        <span className="text-xs text-[var(--color-muted)]">
          {t("people.history.recordedAt")}: {e.recordedAt.slice(0, 10)}
        </span>
      )}
    </li>
  );
}

/** Read-only individual history: real date, competence-only and undated stay in separate groups. */
export function PersonHistory({
  snapshot,
  row,
}: {
  snapshot: SnapshotView;
  row: PersonRow;
}) {
  const t = useT();
  const history = buildPersonHistory(snapshot, row);
  const degraded =
    !moduleAvailable(snapshot, "receivables") ||
    !moduleAvailable(snapshot, "payables");
  const groups: [string, HistoryEntry[]][] = [
    [t("people.history.dated"), history.dated],
    [t("people.history.competence"), history.competenceOnly],
    [t("people.history.undated"), history.undated],
  ];
  const empty = groups.every(([, list]) => list.length === 0);
  return (
    <div className="grid gap-4">
      <p className="m-0 text-sm text-[var(--color-muted)]">
        {t("people.history.note")}
      </p>
      {degraded && (
        <p role="alert" className="m-0 text-sm text-[var(--color-warning)]">
          {t("people.history.unavailable")}
        </p>
      )}
      {empty && !degraded && (
        <p className="m-0 text-sm">{t("people.history.empty")}</p>
      )}
      {groups.map(
        ([title, list]) =>
          list.length > 0 && (
            <section key={title} aria-label={title} className="grid gap-2">
              <h4 className="font-semibold">
                {title} ({list.length})
              </h4>
              <ul className="m-0 grid list-none gap-2 p-0">
                {list.map((e) => (
                  <Entry key={e.key} e={e} />
                ))}
              </ul>
            </section>
          ),
      )}
    </div>
  );
}
