import { useEffect, useMemo, useState } from "react";
import { useT } from "../../shared/i18n/locale-context";
import type { SnapshotView } from "../../shared/lib/snapshot-view";
import { CutBar } from "../../shared/lists/CutBar";
import { Button } from "../../shared/ui/Button";
import { EmptyState } from "../../shared/ui/EmptyState";
import { Check } from "../../shared/ui/icons";
import { SectionHeader } from "../../shared/ui/SectionHeader";
import { SectionTabs } from "../../shared/ui/SectionTabs";
import {
  peekSearchIntent,
  useClearSearchIntent,
} from "../search/search-intent";
import type { SearchTarget } from "../search/search-index";
import { EventExpenses } from "./EventExpenses";
import { EventHeader } from "./EventHeader";
import { EventList } from "./EventList";
import { EventParticipants } from "./EventParticipants";
import { EventSettlements } from "./EventSettlements";
import { EventSummary } from "./EventSummary";
import { clearEventsReturn, peekEventsReturn } from "./events-return";
import { buildEventList, NO_EVENT_FILTERS } from "./lib/event-list";
import { settlementLink } from "./lib/event-links";
import {
  buildEventDetail,
  eventsOf,
  settlementEvents,
  type EventScope,
} from "./lib/event-model";

export const EVENT_TABS = [
  "summary",
  "expenses",
  "participants",
  "settlements",
] as const;
export type EventTab = (typeof EVENT_TABS)[number];
const isTab = (v: unknown): v is EventTab => EVENT_TABS.includes(v as EventTab);

export interface EventLeave {
  eventId: string;
  tab: EventTab;
  scope: EventScope;
}

/**
 * Events hub: searchable/filterable list, then the chosen event in four sections (Summary,
 * Expenses, Participants, Settlements) with an explicit All/Mine scope. The opened event comes from
 * component memory or an in-memory hand-off, never from the URL; an invalid choice is explicit and
 * never replaced by another event.
 */
export function EventsView({
  snapshot,
  initialEventId = null,
  context = "",
  onLeave,
}: {
  snapshot: SnapshotView;
  initialEventId?: string | null;
  /** Session + privacy scope: a Back return recorded in another one is ignored. */
  context?: string;
  /** Leaves to People/an obligation; the parent navigates and records the return point. */
  onLeave?: (target: SearchTarget, from: EventLeave) => void;
}) {
  const t = useT();
  useClearSearchIntent("events");
  const start = useMemo(() => {
    const intent = peekSearchIntent("events");
    const back = peekEventsReturn(context);
    return {
      // Dashboard drill-down: initial removable cut (settlements by status and person).
      cut:
        intent?.status === "awaiting-settlement"
          ? { personId: intent.personId ?? "" }
          : null,
      id: initialEventId ?? intent?.eventId ?? back?.eventId ?? null,
      tab: isTab(intent?.tab)
        ? intent.tab
        : isTab(back?.tab)
          ? back.tab
          : ("summary" as EventTab),
      scope: back?.scope ?? ("all" as EventScope),
    };
    // One-shot read at mount.
  }, []);
  useEffect(() => clearEventsReturn(), []);
  const [cut, setCut] = useState(start.cut);
  const [filters, setFilters] = useState(NO_EVENT_FILTERS);
  const [selectedId, setSelectedId] = useState<string | null>(start.id);
  const [tab, setTab] = useState<EventTab>(start.tab);
  const [scope, setScope] = useState<EventScope>(start.scope);

  const all = useMemo(() => eventsOf(snapshot), [snapshot]);
  const base = useMemo(
    () => (cut ? settlementEvents(snapshot, cut.personId || null) : all),
    [snapshot, cut, all],
  );
  const list = useMemo(
    () => buildEventList(snapshot, filters, base),
    [snapshot, filters, base],
  );
  const detail =
    selectedId !== null ? buildEventDetail(snapshot, selectedId, scope) : null;
  const missing = selectedId !== null && detail === null;
  const leave = (target: SearchTarget) =>
    onLeave?.(target, { eventId: selectedId ?? "", tab, scope });

  const cutBar = cut && (
    <CutBar
      chips={[
        t("cut.events"),
        ...(cut.personId
          ? [
              `${t("cut.person")}: ${snapshot.people.find((p) => p.id === cut.personId)?.name ?? cut.personId}`,
            ]
          : []),
      ]}
      count={`${base.length} ${t("cut.count")}`}
      onClear={() => setCut(null)}
    />
  );

  if (all.length === 0 && !cut)
    return (
      <EmptyState
        title={t("state.emptyTitle")}
        description={t("state.emptyBody")}
      />
    );

  if (detail) {
    return (
      <div className="grid grid-cols-[minmax(0,1fr)] gap-6">
        <SectionHeader
          title={t("nav.events")}
          actions={
            <div className="flex flex-wrap items-center gap-3">
              <Button variant="secondary" onClick={() => setSelectedId(null)}>
                {t("evx.back")}
              </Button>
              <div
                role="group"
                aria-label={t("ev.scope")}
                className="inline-flex rounded-[var(--radius-md)] bg-[var(--color-surface-2)] p-0.5"
              >
                {(["all", "mine"] as const).map((s) => (
                  <button
                    key={s}
                    type="button"
                    aria-pressed={scope === s}
                    onClick={() => setScope(s)}
                    className={`fs-hover inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-lg px-3 text-sm font-semibold ${scope === s ? "fs-selected shadow-[var(--shadow-card)]" : ""}`}
                  >
                    {scope === s && <Check size={14} aria-hidden="true" />}
                    {t(s === "all" ? "ev.scopeAll" : "ev.scopeMine")}
                  </button>
                ))}
              </div>
            </div>
          }
        />
        <EventHeader event={detail.event} />
        <p role="status" className="m-0 text-xs text-[var(--color-muted)]">
          {t(scope === "all" ? "evx.scopeNow.all" : "evx.scopeNow.mine")}
        </p>
        <SectionTabs
          label={t("evx.tabs")}
          tabs={EVENT_TABS.map((id) => ({ id, label: t(`evx.tab.${id}`) }))}
          active={tab}
          onChange={setTab}
        >
          {tab === "summary" && <EventSummary detail={detail} />}
          {tab === "expenses" && (
            <EventExpenses detail={detail} scope={scope} />
          )}
          {tab === "participants" && (
            <EventParticipants
              detail={detail}
              onLink={onLeave ? leave : undefined}
            />
          )}
          {tab === "settlements" && (
            <EventSettlements
              detail={detail}
              linkOf={(x) => settlementLink(snapshot, x)}
              onLink={onLeave ? leave : undefined}
            />
          )}
        </SectionTabs>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6">
      <SectionHeader title={t("nav.events")} />
      {cutBar}
      {missing && (
        <div role="alert" className="fs-card grid gap-2 p-4">
          <p className="m-0 font-semibold">{t("evx.notFound")}</p>
          <p className="m-0 text-sm text-[var(--color-muted)]">
            {t("evx.notFoundBody")}
          </p>
          <div>
            <Button variant="secondary" onClick={() => setSelectedId(null)}>
              {t("evx.back")}
            </Button>
          </div>
        </div>
      )}
      {base.length === 0 ? (
        <EmptyState title={t("cut.empty")} />
      ) : (
        <EventList
          list={list}
          filters={filters}
          onFilters={setFilters}
          onOpen={(id) => {
            setSelectedId(id);
            setTab("summary");
          }}
        />
      )}
    </div>
  );
}
