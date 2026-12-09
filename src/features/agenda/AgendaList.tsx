import { useLocale, useT } from "../../shared/i18n/locale-context";
import { formatDate } from "../../shared/lib/format-locale";
import { AgendaRow, STATUS_KEY } from "./AgendaRow";
import {
  groupAgenda,
  type AgendaGroupBy,
  type AgendaItem,
} from "./lib/agenda-model";
import { weekday } from "./lib/agenda-format";

/** Chronological list grouped by date, person or status; every item appears exactly once. */
export function AgendaList({
  items,
  groupBy,
}: {
  items: readonly AgendaItem[];
  groupBy: AgendaGroupBy;
}) {
  const t = useT();
  const locale = useLocale();
  const names = new Map(items.map((i) => [i.personId ?? "", i.personName]));
  const heading = (key: string): string => {
    if (groupBy === "date")
      return `${weekday(key, locale)}, ${formatDate(key, locale, key)}`;
    if (groupBy === "person") return names.get(key) ?? t("agenda.noPerson");
    return t(STATUS_KEY[key as AgendaItem["status"]]);
  };
  return (
    <div className="grid gap-4">
      {groupAgenda(items, groupBy).map((g) => (
        <section key={g.key} aria-label={heading(g.key)} className="grid gap-2">
          <h4 className="text-sm font-semibold text-[var(--color-muted)]">
            {heading(g.key)}
          </h4>
          <ul className="grid gap-2">
            {g.items.map((i) => (
              <AgendaRow key={i.id} item={i} showDay={groupBy !== "date"} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
