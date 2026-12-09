import { useT } from "../../shared/i18n/locale-context";
import { AgendaRow } from "./AgendaRow";
import type { AgendaItem } from "./lib/agenda-model";

/** Obligations that do not belong to a calendar day: no deadline, and doubtful plans. Never dropped. */
export function AgendaBlocks({
  undated,
  uncertain,
}: {
  undated: readonly AgendaItem[];
  uncertain: readonly AgendaItem[];
}) {
  const t = useT();
  return (
    <>
      {undated.length > 0 && (
        <section aria-labelledby="agenda-undated" className="grid gap-2">
          <h4
            id="agenda-undated"
            className="text-sm font-semibold text-[var(--color-muted)]"
          >
            {t("agenda.undated")}
          </h4>
          <p className="text-xs text-[var(--color-muted)]">
            {t("agenda.undatedNote")}
          </p>
          <ul className="m-0 grid list-none grid-cols-[minmax(0,1fr)] gap-2 p-0">
            {undated.map((i) => (
              <AgendaRow key={i.id} item={i} showDay={false} />
            ))}
          </ul>
        </section>
      )}
      {uncertain.length > 0 && (
        <section aria-labelledby="agenda-uncertain" className="grid gap-2">
          <h4
            id="agenda-uncertain"
            className="text-sm font-semibold text-[var(--color-warning)]"
          >
            {t("agenda.uncertain")} ({uncertain.length})
          </h4>
          <p className="text-xs text-[var(--color-muted)]">
            {t("agenda.uncertainNote")}
          </p>
          <ul className="m-0 grid list-none grid-cols-[minmax(0,1fr)] gap-2 p-0">
            {uncertain.map((i) => (
              <AgendaRow key={i.id} item={i} showDay />
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
