import { useT } from "../../shared/i18n/locale-context";
import { Button } from "../../shared/ui/Button";
import { EmptyState } from "../../shared/ui/EmptyState";
import { AgendaRow } from "../agenda/AgendaRow";
import type { AgendaItem } from "../agenda/lib/agenda-model";
import type { SearchTarget } from "../search/search-index";

/** Next due dates (agenda entries, no double counting) with a link to the full agenda. */
export function UpcomingSection({
  items,
  agendaTarget,
  onDrill,
}: {
  items: AgendaItem[];
  /** Same cut as the attention entry, so the agenda lists exactly the population shown here. */
  agendaTarget?: SearchTarget;
  onDrill?: (target: SearchTarget) => void;
}) {
  const t = useT();
  const sorted = [...items].sort((a, b) =>
    (a.date ?? "").localeCompare(b.date ?? ""),
  );
  return (
    <section aria-labelledby="dash-upcoming" className="grid gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id="dash-upcoming" className="font-semibold">
          {t("dash.upcoming")}
        </h3>
        {onDrill && (
          <Button
            variant="ghost"
            onClick={() => onDrill(agendaTarget ?? { section: "agenda" })}
          >
            {t("dash.upcoming.seeAgenda")}
          </Button>
        )}
      </div>
      {sorted.length === 0 ? (
        <EmptyState title={t("dash.upcoming.empty")} />
      ) : (
        <ul className="m-0 grid list-none grid-cols-[minmax(0,1fr)] gap-2 p-0 lg:grid-cols-2">
          {sorted.slice(0, 6).map((i) => (
            <AgendaRow key={i.id} item={i} />
          ))}
        </ul>
      )}
    </section>
  );
}
