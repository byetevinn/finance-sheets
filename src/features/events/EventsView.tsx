import { useState } from "react";
import { useLocale, useT } from "../../shared/i18n/locale-context";
import type { MessageKey } from "../../shared/i18n/messages";
import type { SnapshotView } from "../../shared/lib/snapshot-view";
import { CurrencyText } from "../../shared/ui/CurrencyText";
import { EmptyState } from "../../shared/ui/EmptyState";
import { formatIsoDate } from "../../shared/ui/DueInfo";
import {
  CalendarDays,
  Check,
  Plane,
  Users,
  Wallet,
} from "../../shared/ui/icons";
import { MetricCard } from "../../shared/ui/MetricCard";
import { SelectField } from "../../shared/ui/SelectField";
import { SectionHeader } from "../../shared/ui/SectionHeader";
import {
  peekSearchIntent,
  useClearSearchIntent,
} from "../search/search-intent";
import { EventExpenses } from "./EventExpenses";
import { EventParticipants } from "./EventParticipants";
import { EventSettlements } from "./EventSettlements";
import { CutBar } from "../../shared/lists/CutBar";
import {
  buildEventDetail,
  eventsOf,
  settlementEvents,
  type EventScope,
} from "./lib/event-model";

const STATUS_KEYS = new Set<MessageKey>([
  "ev.status.planning",
  "ev.status.in-progress",
  "ev.status.review",
  "ev.status.defined",
  "ev.status.awaiting-settlement",
  "ev.status.settled",
  "ev.status.cancelled",
]);

export function EventsView({ snapshot }: { snapshot: SnapshotView }) {
  const t = useT();
  const locale = useLocale();
  const allEvents = eventsOf(snapshot);
  useClearSearchIntent("events");
  // Dashboard drill-down: initial removable cut (settlements by status and person), never persisted.
  const [cut, setCut] = useState<{ personId: string } | null>(() => {
    const i = peekSearchIntent("events");
    return i?.status === "awaiting-settlement"
      ? { personId: i.personId ?? "" }
      : null;
  });
  const events = cut
    ? settlementEvents(snapshot, cut.personId || null)
    : allEvents;
  const [chosen, setChosen] = useState<string>(
    () => peekSearchIntent("events")?.eventId ?? "",
  );
  const [scope, setScope] = useState<EventScope>("all");
  if (events.length === 0) {
    return cut ? (
      <div className="grid gap-4">
        <CutBar
          chips={[t("cut.events")]}
          count={`0 ${t("cut.count")}`}
          onClear={() => setCut(null)}
        />
        <EmptyState title={t("cut.empty")} />
      </div>
    ) : (
      <EmptyState
        title={t("state.emptyTitle")}
        description={t("state.emptyBody")}
      />
    );
  }
  const id = events.some((e) => e.id === chosen) ? chosen : events[0].id;
  const detail = buildEventDetail(snapshot, id, scope);
  const money = (c: number | null) => (
    <CurrencyText cents={c} locale={locale} />
  );
  const date = (d: string | null) =>
    formatIsoDate(d, locale, t("date.unknown"));
  const status = (s: string | null) => {
    if (s === null) return "—";
    const key = `ev.status.${s}` as MessageKey;
    return STATUS_KEYS.has(key) ? t(key) : s;
  };

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6">
      <SectionHeader
        title={t("nav.events")}
        actions={
          <div className="flex flex-wrap items-end gap-3">
            <SelectField
              label={t("ev.select")}
              value={id}
              onChange={setChosen}
              className="w-full sm:w-64"
              options={events.map((e) => ({
                value: e.id,
                label: e.name ?? e.id,
              }))}
            />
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
                  className={`fs-hover inline-flex min-h-11 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold ${scope === s ? "fs-selected shadow-[var(--shadow-card)]" : ""}`}
                >
                  {scope === s && <Check size={14} aria-hidden="true" />}
                  {t(s === "all" ? "ev.scopeAll" : "ev.scopeMine")}
                </button>
              ))}
            </div>
          </div>
        }
      />
      {cut && (
        <CutBar
          chips={[
            t("cut.events"),
            ...(cut.personId
              ? [
                  `${t("cut.person")}: ${snapshot.people.find((p) => p.id === cut.personId)?.name ?? cut.personId}`,
                ]
              : []),
          ]}
          count={`${events.length} ${t("cut.count")}`}
          onClear={() => setCut(null)}
        />
      )}
      {detail && (
        <>
          <div className="grid gap-1 text-sm">
            <p className="m-0 font-semibold">
              {detail.event.name} · {status(detail.event.status)}
            </p>
            <p className="m-0 inline-flex flex-wrap items-center gap-2 text-[var(--color-muted)]">
              <CalendarDays size={16} /> {date(detail.event.startDate)} –{" "}
              {date(detail.event.endDate)}
              {(detail.event.origin || detail.event.destination) && (
                <>
                  <Plane size={16} /> {detail.event.origin ?? "—"} →{" "}
                  {detail.event.destination ?? "—"}
                </>
              )}
            </p>
            {detail.event.itinerary && (
              <p className="m-0">{detail.event.itinerary}</p>
            )}
          </div>
          <div className="metric-grid">
            <MetricCard
              icon={Wallet}
              label={t("ev.cost")}
              value={money(detail.costCents)}
            />
            <MetricCard
              icon={Users}
              label={t("ev.participants")}
              value={detail.participants.length}
            />
            <MetricCard
              icon={Wallet}
              tone="income"
              label={t("ev.ownerBalance")}
              value={money(detail.event.ownerBalanceCents)}
              hint={detail.ownerName ?? undefined}
            />
          </div>
          <EventParticipants detail={detail} />
          <EventExpenses detail={detail} scope={scope} />
          <EventSettlements detail={detail} />
        </>
      )}
    </div>
  );
}
