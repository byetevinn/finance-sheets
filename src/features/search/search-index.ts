import { moduleAvailable } from "../../domain/availability";
import { normalizeText } from "../../shared/lib/normalize-text";
import type { Section } from "../../shared/ui/AppShell";
import type { SnapshotView } from "../../shared/lib/snapshot-view";

export type SearchKind = "person" | "debt" | "payable" | "event";

/** What a result opens. Ids stay in memory (never in URLs, logs or storage). */
export interface SearchTarget {
  section: Section;
  personId?: string;
  creditorId?: string;
  eventId?: string;
  /** Dashboard drill-down: initial status filter of the target list (validated by the page). */
  bucket?: string;
  /** Dashboard drill-down (agenda): inclusive yyyy-mm-dd interval of open receivables/payables. */
  window?: { from: string; to: string };
  /** Dashboard drill-down (events): lifecycle status of the events to list (validated by the page). */
  status?: string;
  /** People hub: section to reopen (validated by the page). */
  tab?: string;
  /** People hub: dialog to open on arrival (validated by the page). */
  dialog?: "bilateral";
}

export interface SearchEntry {
  key: string;
  kind: SearchKind;
  /** Already privacy-projected text: pseudonyms while identification is hidden. */
  label: string;
  target: SearchTarget;
}

export const MAX_RESULTS = 20;

/**
 * Index over the privacy-projected snapshot only (the same data the screens render), restricted to
 * modules whose source tables are valid. Names and descriptions are indexed; amounts, notes and
 * dropped free text are not, so a hidden term can neither be searched nor inferred.
 */
export function buildSearchIndex(snapshot: SnapshotView): SearchEntry[] {
  const out: SearchEntry[] = [];
  const add = (
    key: string,
    kind: SearchKind,
    label: string | null,
    target: SearchTarget,
  ) => {
    if (label && label.trim()) out.push({ key, kind, label, target });
  };
  if (moduleAvailable(snapshot, "receivables")) {
    const debtors = new Set(
      [...snapshot.debts, ...snapshot.debtGroups].map((x) => x.personId),
    );
    for (const p of snapshot.people)
      if (debtors.has(p.id))
        add(`person-r-${p.id}`, "person", p.name, {
          section: "receivables",
          personId: p.id,
        });
    for (const g of snapshot.debtGroups)
      add(`group-${g.id}`, "debt", g.name, {
        section: "receivables",
        personId: g.personId ?? undefined,
      });
    for (const d of snapshot.debts)
      if (!d.groupId)
        add(`debt-${d.id}`, "debt", d.description, {
          section: "receivables",
          personId: d.personId ?? undefined,
        });
  }
  if (moduleAvailable(snapshot, "payables")) {
    const creditors = new Set(snapshot.payables.map((x) => x.creditorId));
    for (const p of snapshot.people)
      if (creditors.has(p.id))
        add(`person-p-${p.id}`, "person", p.name, {
          section: "payables",
          creditorId: p.id,
        });
    for (const x of snapshot.payables)
      add(`payable-${x.id}`, "payable", x.description, {
        section: "payables",
        creditorId: x.creditorId ?? undefined,
      });
  }
  if (moduleAvailable(snapshot, "events"))
    for (const e of snapshot.events)
      add(`event-${e.id}`, "event", e.name, {
        section: "events",
        eventId: e.id,
      });
  return out;
}

export function searchEntries(
  entries: readonly SearchEntry[],
  query: string,
): SearchEntry[] {
  const terms = normalizeText(query).split(/\s+/).filter(Boolean);
  if (terms.length === 0) return [];
  const hits: SearchEntry[] = [];
  for (const e of entries) {
    const text = normalizeText(e.label);
    if (terms.every((t) => text.includes(t))) hits.push(e);
    if (hits.length === MAX_RESULTS) break;
  }
  return hits;
}
