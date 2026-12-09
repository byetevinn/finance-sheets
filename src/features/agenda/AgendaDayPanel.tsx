import { useLocale, useT } from "../../shared/i18n/locale-context";
import { formatDate } from "../../shared/lib/format-locale";
import { AgendaRow } from "./AgendaRow";
import { weekday } from "./lib/agenda-format";
import type { AgendaItem } from "./lib/agenda-model";

/** Only the selected day's entries (never the whole month again). Empty days say so. */
export function AgendaDayPanel({
  day,
  items,
}: {
  day: string | null;
  items: readonly AgendaItem[];
}) {
  const t = useT();
  const locale = useLocale();
  return (
    <section
      aria-label={t("agenda.dayPanel")}
      className="grid min-w-0 content-start gap-2 lg:sticky lg:top-4"
    >
      <h4 className="text-sm font-semibold">
        {day
          ? `${weekday(day, locale)}, ${formatDate(day, locale, day)}`
          : t("agenda.dayPanel")}
      </h4>
      {!day ? (
        <p className="text-sm text-[var(--color-muted)]">
          {t("agenda.selectDay")}
        </p>
      ) : items.length === 0 ? (
        <p role="status" className="text-sm text-[var(--color-muted)]">
          {t("agenda.dayEmpty")}
        </p>
      ) : (
        <ul
          tabIndex={0}
          aria-label={t("agenda.dayPanel")}
          className="m-0 grid max-h-[26rem] list-none grid-cols-[minmax(0,1fr)] gap-2 overflow-y-auto p-0 pr-1"
        >
          {items.map((i) => (
            <AgendaRow key={i.id} item={i} showDay={false} />
          ))}
        </ul>
      )}
    </section>
  );
}
