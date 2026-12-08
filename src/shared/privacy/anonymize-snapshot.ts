import type { FinancialSnapshot } from "../../domain/financial-snapshot";
import { isStandardEventCategory } from "../lib/event-categories";
import {
  recognizedAgreementState,
  recognizedHistoryKind,
  recognizedModality,
} from "./vocabulary";

/** Single neutral bucket for non-standard (free text) categories; sums per event are unchanged. */
export const OTHER_CATEGORY = "other";

export type AliasKind =
  "person" | "event" | "group" | "debt" | "payable" | "expense" | "participant";

/**
 * Presentation projection: returns a copy of the snapshot where identifying text is replaced by
 * stable pseudonyms ("Pessoa 01") and free text is dropped. Money, dates, statuses, IDs-as-keys and
 * every reference are untouched, so totals and navigation do not change. The pseudonym map lives
 * only in this call (memory); nothing is persisted. IDs are never used as labels.
 */
export function anonymizeSnapshot(
  snapshot: FinancialSnapshot,
  label: (kind: AliasKind, n: number) => string,
  /**
   * `names: false` keeps person, participant, group and event names (hidden-values projection):
   * only free text that could embed amounts is neutralized.
   */
  { names: keepNames = true }: { names?: boolean } = {},
): FinancialSnapshot {
  const alias = <T extends { id: string }>(items: T[], kind: AliasKind) =>
    new Map(items.map((x, i) => [x.id, label(kind, i + 1)]));
  const people = alias(snapshot.people, "person");
  const participantAlias = (
    p: FinancialSnapshot["participants"][number],
    i: number,
  ) =>
    (p.personId ? people.get(p.personId) : undefined) ??
    label("participant", i + 1);
  const of = (map: Map<string, string>, id: string) => map.get(id) ?? null;
  const events = alias(snapshot.events, "event");
  const groups = alias(snapshot.debtGroups, "group");
  const debts = alias(snapshot.debts, "debt");
  const payables = alias(snapshot.payables, "payable");
  const expenses = alias(snapshot.expenses, "expense");
  return {
    ...snapshot,
    people: snapshot.people.map((x) => ({
      ...x,
      name: keepNames ? of(people, x.id) : x.name,
      nickname: null,
      notes: null,
    })),
    debts: snapshot.debts.map((x) => ({
      ...x,
      description: of(debts, x.id),
      category: null,
    })),
    debtGroups: snapshot.debtGroups.map((x) => ({
      ...x,
      name: of(groups, x.id),
    })),
    agreements: snapshot.agreements.map((x) => ({
      ...x,
      notes: null,
      modality: recognizedModality(x.modality),
      status: recognizedAgreementState(x.status),
    })),
    payables: snapshot.payables.map((x) => ({
      ...x,
      description: of(payables, x.id),
    })),
    events: snapshot.events.map((x) => ({
      ...x,
      name: keepNames ? of(events, x.id) : x.name,
      origin: null,
      destination: null,
      itinerary: null,
      notes: null,
    })),
    participants: snapshot.participants.map((x, i) => ({
      ...x,
      name: keepNames ? participantAlias(x, i) : x.name,
    })),
    expenses: snapshot.expenses.map((x) => ({
      ...x,
      description: of(expenses, x.id),
      category:
        x.category === null || isStandardEventCategory(x.category)
          ? x.category
          : OTHER_CATEGORY,
    })),
    history: snapshot.history.map((x) => ({
      ...x,
      kind: recognizedHistoryKind(x.kind),
      before: null,
      after: null,
      notes: null,
    })),
  };
}

export const padAlias = (n: number): string => String(n).padStart(2, "0");
