import { useId, useState } from "react";
import { useLocale, useT } from "../../shared/i18n/locale-context";
import type { EventView } from "../../shared/lib/snapshot-view";
import { formatIsoDate } from "../../shared/ui/DueInfo";
import { CalendarDays, Plane } from "../../shared/ui/icons";
import { statusLabelKey } from "./EventList";

/** Event heading: status, dates (unknown ones stay "unknown"), route and the itinerary on demand. */
export function EventHeader({ event }: { event: EventView }) {
  const t = useT();
  const locale = useLocale();
  const [open, setOpen] = useState(false);
  const id = useId();
  const key = statusLabelKey(event.status);
  const date = (d: string | null) =>
    formatIsoDate(d, locale, t("date.unknown"));
  return (
    <div className="grid gap-1 text-sm">
      <p className="m-0 flex flex-wrap items-center gap-2 font-semibold">
        <Plane size={16} aria-hidden="true" />
        {event.name ?? "—"} ·{" "}
        <span className="rounded-full bg-[var(--color-surface-2)] px-2 py-0.5 text-xs">
          {key ? t(key) : (event.status ?? "—")}
        </span>
        {event.kind && (
          <span className="text-xs text-[var(--color-muted)]">
            {event.kind}
          </span>
        )}
      </p>
      <p className="m-0 inline-flex flex-wrap items-center gap-2 text-[var(--color-muted)]">
        <CalendarDays size={16} aria-hidden="true" /> {date(event.startDate)} –{" "}
        {date(event.endDate)}
        {(event.origin || event.destination) && (
          <>
            <Plane size={16} aria-hidden="true" /> {event.origin ?? "—"} →{" "}
            {event.destination ?? "—"}
          </>
        )}
      </p>
      {event.itinerary && (
        <div className="grid gap-1">
          <button
            type="button"
            aria-expanded={open}
            aria-controls={id}
            onClick={() => setOpen((v) => !v)}
            className="fs-hover min-h-11 w-fit cursor-pointer rounded-lg px-2 text-left text-sm font-semibold text-[var(--color-primary)]"
          >
            {t(open ? "evx.itinerary.hide" : "evx.itinerary.show")}
          </button>
          <p id={id} hidden={!open} className="m-0 whitespace-pre-line">
            {event.itinerary}
          </p>
        </div>
      )}
    </div>
  );
}
