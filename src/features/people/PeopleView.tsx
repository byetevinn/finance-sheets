import { useEffect, useMemo, useState } from "react";
import { useT } from "../../shared/i18n/locale-context";
import type { SnapshotView } from "../../shared/lib/snapshot-view";
import { usePrivacy } from "../../shared/privacy/privacy-context";
import { DetailPanel } from "../../shared/lists/DetailPanel";
import { Button } from "../../shared/ui/Button";
import { EmptyState } from "../../shared/ui/EmptyState";
import { SectionHeader } from "../../shared/ui/SectionHeader";
import { SelectField } from "../../shared/ui/SelectField";
import { Search } from "../../shared/ui/icons";
import { localToday } from "../receivables/copy/CopySummaryDialog";
import {
  peekSearchIntent,
  useClearSearchIntent,
} from "../search/search-intent";
import {
  filterPeople,
  PEOPLE_SORTS,
  sortPeople,
  VALUE_SORTS,
  type PeopleSort,
} from "./lib/people-organize";
import { buildPeople } from "./lib/people-model";
import { isPersonTab, PersonDetail, type PersonTab } from "./PersonDetail";
import type { PersonLink } from "./PersonSummary";
import { PersonRows } from "./PersonRows";
import { clearPeopleReturn, peekPeopleReturn } from "./people-return";

export interface PersonReturn {
  personId: string;
  tab: PersonTab;
  query: string;
}

/**
 * Central de Pessoas: searchable/sortable bilateral list plus the detail of the opened person.
 * State (query, sort, opened person and tab) is component memory only; the opened person comes from
 * an in-memory hand-off, never from the URL.
 */
export function PeopleView({
  snapshot,
  stale = false,
  today = localToday(),
  initialSelectedId = null,
  scope = "",
  onLeave,
}: {
  snapshot: SnapshotView;
  stale?: boolean;
  today?: string;
  initialSelectedId?: string | null;
  /** Session + privacy scope: a Back return recorded in another one is ignored. */
  scope?: string;
  /** Leaves to a source record screen; the parent navigates and records the return point. */
  onLeave: (link: PersonLink, from: PersonReturn) => void;
}) {
  const t = useT();
  useClearSearchIntent("people");
  const { hidden } = usePrivacy();
  const start = useMemo(() => {
    const intent = peekSearchIntent("people");
    const back = peekPeopleReturn(scope);
    return {
      id: initialSelectedId ?? intent?.personId ?? back?.personId ?? null,
      tab: isPersonTab(intent?.tab)
        ? intent.tab
        : isPersonTab(back?.tab)
          ? back.tab
          : ("summary" as PersonTab),
      query: back?.query ?? "",
      dialog: intent?.dialog === "bilateral" && !initialSelectedId,
    };
    // One-shot read at mount.
  }, []);
  useEffect(() => {
    clearPeopleReturn();
  }, []);
  const [query, setQuery] = useState(start.query);
  const [rawSort, setSort] = useState<PeopleSort>("name");
  const [selectedId, setSelectedId] = useState<string | null>(start.id);
  const [tab, setTab] = useState<PersonTab>(start.tab);
  // Amount-derived orders would leak hidden values: neutral while hidden, and the choice is dropped.
  const sort: PeopleSort =
    hidden && VALUE_SORTS.includes(rawSort) ? "name" : rawSort;
  useEffect(() => {
    if (hidden) setSort((s) => (VALUE_SORTS.includes(s) ? "name" : s));
  }, [hidden]);

  const model = useMemo(() => buildPeople(snapshot, today), [snapshot, today]);
  const rows = useMemo(
    () => sortPeople(filterPeople(model.rows, query), sort),
    [model.rows, query, sort],
  );
  const selected = model.rows.find((r) => r.person.id === selectedId) ?? null;
  const missing = selectedId !== null && selected === null;
  const filtered = query.trim() !== "";
  const unlinked = model.unlinked.receivables + model.unlinked.payables;

  const list =
    model.allCount === 0 ? (
      <EmptyState
        title={t("people.empty.none")}
        description={t("people.empty.noneBody")}
      />
    ) : rows.length === 0 ? (
      <EmptyState
        title={t("filter.emptyFiltered")}
        action={
          <Button variant="secondary" onClick={() => setQuery("")}>
            {t("filter.clear")}
          </Button>
        }
      />
    ) : (
      <PersonRows
        rows={rows}
        selectedId={selectedId}
        onSelect={(id) => {
          setSelectedId(id);
          setTab("summary");
        }}
      />
    );

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6">
      <SectionHeader title={t("people.title")} />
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
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("people.searchPlaceholder")}
              className="fs-control min-h-11 w-full rounded-[var(--radius-md)] border pl-9 pr-3 text-[var(--color-fg)]"
            />
          </span>
        </label>
        <SelectField
          label={t("list.sort")}
          value={sort}
          onChange={(v) => setSort(v as PeopleSort)}
          options={PEOPLE_SORTS.filter(
            (s) => !(hidden && VALUE_SORTS.includes(s)),
          ).map((s) => ({ value: s, label: t(`people.sort.${s}`) }))}
        />
      </div>
      <p className="m-0 text-xs text-[var(--color-muted)]">
        {t("people.cutNote")}
      </p>
      {unlinked > 0 && (
        <p role="status" className="m-0 text-sm text-[var(--color-warning)]">
          {unlinked} {t("people.unlinked")}
        </p>
      )}
      {filtered && model.allCount > 0 && (
        <p role="status" className="m-0 text-sm text-[var(--color-muted)]">
          {t("list.showing")} {rows.length} {t("list.of")} {model.allCount}
        </p>
      )}
      {missing && (
        <div role="alert" className="fs-card grid gap-2 p-4">
          <p className="m-0 font-semibold">{t("people.notFound")}</p>
          <p className="m-0 text-sm text-[var(--color-muted)]">
            {t("people.notFoundBody")}
          </p>
          <div>
            <Button variant="secondary" onClick={() => setSelectedId(null)}>
              {t("people.back")}
            </Button>
          </div>
        </div>
      )}
      <div
        className={
          selected
            ? "grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(360px,440px)]"
            : "grid"
        }
      >
        <div className="min-w-0">{list}</div>
        {selected && (
          <DetailPanel
            title={selected.person.name ?? "—"}
            onClose={() => setSelectedId(null)}
          >
            <PersonDetail
              snapshot={snapshot}
              row={selected}
              tab={tab}
              onTab={setTab}
              today={today}
              stale={stale}
              openCopy={start.dialog && selected.person.id === start.id}
              onNavigate={(link) =>
                onLeave(link, { personId: selected.person.id, tab, query })
              }
            />
          </DetailPanel>
        )}
      </div>
    </div>
  );
}
