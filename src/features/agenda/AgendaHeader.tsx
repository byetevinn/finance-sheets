import { useId, useState } from "react";
import { useLocale, useT } from "../../shared/i18n/locale-context";
import { Button } from "../../shared/ui/Button";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ListFilter,
} from "../../shared/ui/icons";
import { SelectField } from "../../shared/ui/SelectField";
import { HelpTip } from "../../shared/ui/Tooltip";
import { formatMonth } from "../dashboard/lib/month";
import type {
  AgendaFilters,
  AgendaGroupBy,
  AgendaType,
} from "./lib/agenda-model";

export type AgendaViewMode = "calendar" | "list";
const btn =
  "fs-control inline-flex min-h-11 items-center justify-center gap-2 rounded-[var(--radius-md)] border px-3 text-sm font-semibold";

/** Compact header: month, previous/today/next, view switch and on-demand filters. */
export function AgendaHeader({
  month,
  onPrev,
  onNext,
  onToday,
  view,
  onView,
  filters,
  onFilters,
  groupBy,
  onGroupBy,
  people,
  showGroup,
}: {
  month: string;
  onPrev: () => void;
  onNext: () => void;
  onToday: () => void;
  view: AgendaViewMode;
  onView: (v: AgendaViewMode) => void;
  filters: AgendaFilters;
  onFilters: (f: AgendaFilters) => void;
  groupBy: AgendaGroupBy;
  onGroupBy: (g: AgendaGroupBy) => void;
  people: { id: string; name: string | null }[];
  showGroup: boolean;
}) {
  const t = useT();
  const locale = useLocale();
  const panelId = useId();
  const active = [filters.personId, filters.type].filter(Boolean).length;
  const [open, setOpen] = useState(active > 0);
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="mr-2 text-lg font-bold" aria-live="polite">
          {formatMonth(month, locale)}
        </h3>
        <button
          type="button"
          aria-label={t("agenda.prev")}
          onClick={onPrev}
          className={`${btn} w-11 px-0`}
        >
          <ChevronLeft size={18} aria-hidden="true" />
        </button>
        <button type="button" onClick={onToday} className={btn}>
          {t("agenda.today")}
        </button>
        <button
          type="button"
          aria-label={t("agenda.next")}
          onClick={onNext}
          className={`${btn} w-11 px-0`}
        >
          <ChevronRight size={18} aria-hidden="true" />
        </button>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <div
            role="radiogroup"
            aria-label={t("agenda.view")}
            className="flex gap-1"
          >
            {(["calendar", "list"] as const).map((v) => (
              <button
                key={v}
                type="button"
                role="radio"
                aria-checked={view === v}
                onClick={() => onView(v)}
                className={`${btn} ${view === v ? "fs-selected" : ""}`}
              >
                {t(
                  v === "calendar"
                    ? "agenda.view.calendar"
                    : "agenda.view.agenda",
                )}
              </button>
            ))}
          </div>
          <button
            type="button"
            aria-expanded={open}
            aria-controls={panelId}
            onClick={() => setOpen((o) => !o)}
            className={btn}
          >
            <ListFilter size={16} aria-hidden="true" />
            {t("agenda.filters")}
            {active > 0 && <span> ({active})</span>}
            <ChevronDown
              size={16}
              aria-hidden="true"
              className={open ? "rotate-180" : ""}
            />
          </button>
          {view === "calendar" && (
            <HelpTip
              label={t("agenda.gridHelpLabel")}
              text={t("agenda.gridHelp")}
            />
          )}
        </div>
      </div>
      <div
        id={panelId}
        hidden={!open}
        className="flex flex-wrap items-end gap-3 rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] p-3"
      >
        <SelectField
          label={t("agenda.person")}
          allLabel={t("dash.allPeople")}
          value={filters.personId}
          onChange={(personId) => onFilters({ ...filters, personId })}
          options={people.map((p) => ({ value: p.id, label: p.name ?? p.id }))}
        />
        <SelectField
          label={t("agenda.type")}
          allLabel={t("agenda.type.all")}
          value={filters.type}
          onChange={(type) =>
            onFilters({ ...filters, type: type as AgendaType })
          }
          options={(["receive", "pay", "event"] as const).map((v) => ({
            value: v,
            label: t(`agenda.type.${v}`),
          }))}
        />
        {showGroup && (
          <SelectField
            label={t("agenda.groupBy")}
            value={groupBy}
            onChange={(v) => onGroupBy(v as AgendaGroupBy)}
            options={(["date", "person", "status"] as const).map((v) => ({
              value: v,
              label: t(`agenda.group.${v}`),
            }))}
          />
        )}
        {active > 0 && (
          <Button
            variant="ghost"
            onClick={() => onFilters({ type: "", personId: "" })}
          >
            {t("filter.clear")}
          </Button>
        )}
      </div>
    </div>
  );
}
