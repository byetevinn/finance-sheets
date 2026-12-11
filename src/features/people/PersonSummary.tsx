import { useState } from "react";
import { useLocale, useT } from "../../shared/i18n/locale-context";
import type { SnapshotView } from "../../shared/lib/snapshot-view";
import { Button } from "../../shared/ui/Button";
import { CurrencyText } from "../../shared/ui/CurrencyText";
import { DueInfo } from "../../shared/ui/DueInfo";
import type { PersonRow } from "./lib/people-model";
import { eventLinksOf } from "./lib/person-links";
import { upcomingOf } from "./lib/person-upcoming";
import { PositionValues } from "./PositionValues";

export type PersonLink =
  | { to: "receivables" | "payables" | "agenda" }
  | { to: "events"; eventId: string };

/** Position, proven upcoming due dates and (on demand) the links to the source records. */
export function PersonSummary({
  snapshot,
  row,
  today,
  onNavigate,
}: {
  snapshot: SnapshotView;
  row: PersonRow;
  today: string;
  onNavigate: (link: PersonLink) => void;
}) {
  const t = useT();
  const locale = useLocale();
  const [showLinks, setShowLinks] = useState(false);
  const upcoming = upcomingOf(snapshot, row.person.id, today);
  const events = showLinks ? eventLinksOf(snapshot, row.person.id) : null;
  return (
    <div className="grid gap-5 text-sm">
      <section aria-label={t("people.position")} className="grid gap-2">
        <h4 className="font-semibold">{t("people.position")}</h4>
        <PositionValues row={row} />
        {row.receivable.state === "unavailable" && (
          <p role="alert" className="m-0 text-[var(--color-warning)]">
            {t("people.recUnavailable")}
          </p>
        )}
        {row.payable.state === "unavailable" && (
          <p role="alert" className="m-0 text-[var(--color-warning)]">
            {t("people.payUnavailable")}
          </p>
        )}
        <p className="m-0 text-xs text-[var(--color-muted)]">
          {t("people.netHelp")} {t("people.cutNote")}
        </p>
      </section>

      <section aria-label={t("people.upcoming")} className="grid gap-2">
        <h4 className="font-semibold">{t("people.upcoming")}</h4>
        {upcoming.state === "unavailable" ? (
          <p role="alert" className="m-0 text-[var(--color-warning)]">
            {t("people.upcoming.unavailable")}
          </p>
        ) : (
          <>
            {upcoming.items.length === 0 ? (
              <p className="m-0 text-[var(--color-muted)]">
                {t("people.upcoming.none")}
              </p>
            ) : (
              <ul className="m-0 grid list-none gap-2 p-0">
                {upcoming.items.map((i) => (
                  <li
                    key={i.id}
                    className="grid gap-0.5 rounded-lg border border-[var(--color-border-subtle)] p-3"
                  >
                    <span className="flex flex-wrap items-baseline justify-between gap-2">
                      <strong className="min-w-0 break-words">
                        {i.title ?? "—"}
                      </strong>
                      <strong className="tabular-nums">
                        <CurrencyText cents={i.amountCents} locale={locale} />
                      </strong>
                    </span>
                    <span className="flex flex-wrap gap-x-3">
                      <span className="text-[var(--color-muted)]">
                        {t(
                          i.kind === "receivable"
                            ? "people.upcoming.receive"
                            : "people.upcoming.pay",
                        )}
                      </span>
                      <DueInfo date={i.date} kind={i.dueKind} />
                      {i.uncertain && (
                        <span className="text-[var(--color-warning)]">
                          {t("people.upcoming.uncertain")}
                        </span>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {upcoming.undatedCount > 0 && (
              <p className="m-0 text-[var(--color-muted)]">
                {upcoming.undatedCount} {t("people.upcoming.undated")}
              </p>
            )}
          </>
        )}
      </section>

      <section aria-label={t("people.links")} className="grid gap-2">
        <h4 className="font-semibold">{t("people.links")}</h4>
        <div>
          <Button
            variant="secondary"
            aria-expanded={showLinks}
            onClick={() => setShowLinks((v) => !v)}
          >
            {t(showLinks ? "people.links.hide" : "people.links.show")}
          </Button>
        </div>
        {showLinks && (
          <div className="grid gap-3">
            <div className="flex flex-wrap gap-2">
              {row.debts.length > 0 && (
                <Button
                  variant="secondary"
                  onClick={() => onNavigate({ to: "receivables" })}
                >
                  {t("people.links.openReceivables")}
                </Button>
              )}
              {row.payables.length > 0 && (
                <Button
                  variant="secondary"
                  onClick={() => onNavigate({ to: "payables" })}
                >
                  {t("people.links.openPayables")}
                </Button>
              )}
              {upcoming.state === "ready" && (
                <Button
                  variant="secondary"
                  onClick={() => onNavigate({ to: "agenda" })}
                >
                  {t("people.links.openAgenda")}
                </Button>
              )}
            </div>
            <h5 className="m-0 font-semibold">{t("people.links.events")}</h5>
            {events?.state === "unavailable" ? (
              <p className="m-0 text-[var(--color-warning)]">
                {t("people.links.eventsUnavailable")}
              </p>
            ) : events && events.events.length === 0 ? (
              <p className="m-0 text-[var(--color-muted)]">
                {t("people.links.noEvents")}
              </p>
            ) : (
              <ul className="m-0 grid list-none gap-2 p-0">
                {events?.events.map((e) => (
                  <li
                    key={e.id}
                    className="flex flex-wrap items-center justify-between gap-2"
                  >
                    <span className="min-w-0 break-words">{e.name ?? "—"}</span>
                    <Button
                      variant="secondary"
                      onClick={() =>
                        onNavigate({ to: "events", eventId: e.id })
                      }
                    >
                      {t("people.links.openEvent")}
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
