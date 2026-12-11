import { useLocale, useT } from "../../shared/i18n/locale-context";
import type { MessageKey } from "../../shared/i18n/messages";
import { formatMonth } from "../../shared/lib/month";
import { CurrencyText } from "../../shared/ui/CurrencyText";
import { formatIsoDate } from "../../shared/ui/DueInfo";
import { EmptyState } from "../../shared/ui/EmptyState";
import { Button } from "../../shared/ui/Button";
import { CalendarDays, Plane, Search, Users } from "../../shared/ui/icons";
import { SelectField } from "../../shared/ui/SelectField";
import {
  NO_EVENT_FILTERS,
  NO_START,
  type EventFilters,
  type EventList as EventListModel,
} from "./lib/event-list";

const STATUS_KEYS = new Set<string>([
  "planning",
  "in-progress",
  "review",
  "defined",
  "awaiting-settlement",
  "settled",
  "cancelled",
]);
export const statusLabelKey = (s: string | null): MessageKey | null =>
  s !== null && STATUS_KEYS.has(s) ? (`ev.status.${s}` as MessageKey) : null;

/** Searchable, filterable event cards (name/status/type/period); read-only, opens one event. */
export function EventList({
  list,
  filters,
  onFilters,
  onOpen,
}: {
  list: EventListModel;
  filters: EventFilters;
  onFilters: (f: EventFilters) => void;
  onOpen: (id: string) => void;
}) {
  const t = useT();
  const locale = useLocale();
  const set = (patch: Partial<EventFilters>) =>
    onFilters({ ...filters, ...patch });
  const status = (s: string | null) => {
    const key = statusLabelKey(s);
    return key ? t(key) : (s ?? "—");
  };
  const filtered = JSON.stringify(filters) !== JSON.stringify(NO_EVENT_FILTERS);
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-end gap-3">
        <label className="grid min-w-[12rem] flex-1 gap-1 text-sm font-medium text-[var(--color-muted)] sm:max-w-[400px]">
          {t("list.search")}
          <span className="relative">
            <Search
              size={16}
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2"
            />
            <input
              type="search"
              value={filters.query}
              onChange={(e) => set({ query: e.target.value })}
              placeholder={t("evx.search")}
              className="fs-control min-h-11 w-full rounded-[var(--radius-md)] border pl-9 pr-3 text-[var(--color-fg)]"
            />
          </span>
        </label>
        <SelectField
          label={t("evx.status")}
          allLabel={t("filter.all")}
          value={filters.status}
          onChange={(v) => set({ status: v })}
          options={list.statuses.map((s) => ({ value: s, label: status(s) }))}
        />
        {list.kinds.length > 0 && (
          <SelectField
            label={t("evx.kind")}
            allLabel={t("filter.all")}
            value={filters.kind}
            onChange={(v) => set({ kind: v })}
            options={list.kinds.map((k) => ({ value: k, label: k }))}
          />
        )}
        <SelectField
          label={t("evx.period")}
          allLabel={t("filter.allMonths")}
          value={filters.period}
          onChange={(v) => set({ period: v })}
          options={[
            ...list.months.map((m) => ({
              value: m,
              label: formatMonth(m, locale),
            })),
            ...(list.hasUndated
              ? [{ value: NO_START, label: t("evx.noStart") }]
              : []),
          ]}
        />
      </div>
      {filtered && (
        <p role="status" className="m-0 text-sm text-[var(--color-muted)]">
          {t("list.showing")} {list.rows.length} {t("list.of")} {list.total}
        </p>
      )}
      {list.rows.length === 0 ? (
        <EmptyState
          title={t("filter.emptyFiltered")}
          action={
            <Button
              variant="secondary"
              onClick={() => onFilters(NO_EVENT_FILTERS)}
            >
              {t("filter.clear")}
            </Button>
          }
        />
      ) : (
        <ul
          aria-label={t("evx.list")}
          className="m-0 grid list-none gap-3 p-0 sm:grid-cols-2 xl:grid-cols-3"
        >
          {list.rows.map(
            ({
              event,
              participantCount,
              participantsProven,
              costCents,
              costDiverges,
            }) => (
              <li key={event.id} className="min-w-0">
                <button
                  type="button"
                  onClick={() => onOpen(event.id)}
                  className="fs-card fs-card--interactive grid w-full cursor-pointer gap-2 p-4 text-left"
                >
                  <span className="flex items-start justify-between gap-2">
                    <strong className="min-w-0 break-words">
                      {event.name ?? "—"}
                    </strong>
                    <span className="shrink-0 rounded-full bg-[var(--color-surface-2)] px-2 py-0.5 text-xs font-semibold">
                      {status(event.status)}
                    </span>
                  </span>
                  <span className="inline-flex flex-wrap items-center gap-2 text-sm text-[var(--color-muted)]">
                    <CalendarDays size={14} aria-hidden="true" />
                    {formatIsoDate(
                      event.startDate,
                      locale,
                      t("date.unknown"),
                    )}{" "}
                    – {formatIsoDate(event.endDate, locale, t("date.unknown"))}
                  </span>
                  {(event.origin || event.destination) && (
                    <span className="inline-flex flex-wrap items-center gap-2 text-sm text-[var(--color-muted)]">
                      <Plane size={14} aria-hidden="true" />
                      {event.origin ?? "—"} → {event.destination ?? "—"}
                    </span>
                  )}
                  <span className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
                    <span className="inline-flex items-center gap-1 text-[var(--color-muted)]">
                      <Users size={14} aria-hidden="true" />
                      {participantsProven
                        ? `${participantCount} ${t("evx.participantsCount")}`
                        : `${participantCount} ${t("evx.participantsCount")} · ${t("evx.countPartial")}`}
                    </span>
                    <span>
                      <span className="text-[var(--color-muted)]">
                        {t("evx.total")}{" "}
                      </span>
                      <strong className="tabular-nums">
                        <CurrencyText cents={costCents} locale={locale} />
                      </strong>
                      {costDiverges && (
                        <span className="block text-xs text-[var(--color-warning)]">
                          {t("evx.costDiverges")}
                        </span>
                      )}
                    </span>
                  </span>
                </button>
              </li>
            ),
          )}
        </ul>
      )}
    </div>
  );
}
