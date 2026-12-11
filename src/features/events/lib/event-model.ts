import {
  indicatorsKnown,
  moduleCoverage,
  requireModule,
} from "../../../domain/availability";
import {
  suggestSettlements,
  type SuggestedSettlement,
} from "../../../domain/settlement";
import {
  sumKnown,
  type EventView,
  type ExpenseView,
  type ParticipantView,
  type SettlementView,
  type SnapshotView,
} from "../../../shared/lib/snapshot-view";

export type EventScope = "all" | "mine";

export interface ParticipantRow {
  participant: ParticipantView;
  /** advanced - share + transferred - received; null when any component is unknown. */
  expectedBalanceCents: number | null;
  diverges: boolean;
}

export interface ExpenseRow {
  expense: ExpenseView;
  payerName: string | null;
  splitTotalCents: number | null;
  splitMismatch: boolean;
  ownerShareCents: number | null;
  /** Split composition per person, only as registered (never inferred from weights or the owner). */
  split: SplitRow[];
}

export interface SplitRow {
  personId: string | null;
  name: string | null;
  mode: string | null;
  shareCents: number | null;
}

export interface CategoryRow {
  category: string | null;
  totalCents: number | null;
  count: number;
}

export interface EventDetail {
  event: EventView;
  ownerName: string | null;
  participants: ParticipantRow[];
  expenses: ExpenseRow[];
  categories: CategoryRow[];
  payers: {
    personId: string;
    name: string | null;
    advancedCents: number | null;
  }[];
  costCents: number | null;
  /** The owner's own share, as the participants table registers it (null when unknown/absent). */
  ownerShareCents: number | null;
  /** All sources feeding sums are valid: false makes every total/conciliation unknown. */
  complete: boolean;
  balanceSumCents: number | null;
  /** Participantes/despesas/rateios incompletos: somas, conciliação e sugestões ficam indisponíveis. */
  partial: boolean;
  /** Registered participants of the event (whole event, whatever the Todos/Meus cut). */
  participantTotal: number;
  /** Participants sheet complete: the count is the event's total, not just the valid rows. */
  participantsProven: boolean;
  /** Settlements sheet complete: the formalized count is the event's total. */
  settlementsProven: boolean;
  /** Suggestions computed from proven balances (a closed event has none, and that is known). */
  suggestionsKnown: boolean;
  scope: EventScope;
  /** True only when every balance is known and they sum to exactly zero. */
  reconciles: boolean;
  /** Provisional (domain rule): computed from remaining balances, never persisted or treated as a debt. */
  suggestions: SuggestedSettlement[];
  /** Definitive or partial records from the settlements collection. */
  formalized: SettlementView[];
  names: Map<string, string | null>;
}

const CLOSED = new Set(["settled", "cancelled"]);

/** Total cost of one event (sum of its expenses): unknown when any amount or source is unknown. */
export function eventCostCents(
  s: SnapshotView,
  eventId: string,
): number | null {
  if (!indicatorsKnown(s, "participants", "expenses", "splits")) return null;
  return sumKnown(
    s.expenses.filter((x) => x.eventId === eventId).map((x) => x.amountCents),
  );
}

export function eventsOf(s: SnapshotView): EventView[] {
  requireModule(s, "events");
  return [...s.events].sort((a, b) =>
    (b.startDate ?? "").localeCompare(a.startDate ?? ""),
  );
}

/** Events awaiting settlement, optionally only those where the person is owner or participant. */
export function settlementEvents(
  s: SnapshotView,
  personId: string | null = null,
): EventView[] {
  return eventsOf(s).filter(
    (e) =>
      e.status === "awaiting-settlement" &&
      (!personId ||
        e.ownerId === personId ||
        s.participants.some(
          (p) => p.eventId === e.id && p.personId === personId,
        )),
  );
}

function expected(p: ParticipantView): number | null {
  const {
    advancedCents: a,
    shareCents: sh,
    transferredCents: t,
    receivedCents: r,
  } = p;
  return a === null || sh === null || t === null || r === null
    ? null
    : a - sh + t - r;
}

export function buildEventDetail(
  s: SnapshotView,
  eventId: string,
  scope: EventScope = "all",
): EventDetail | null {
  requireModule(s, "events");
  const event = s.events.find((e) => e.id === eventId);
  if (!event) return null;
  const names = new Map(s.people.map((p) => [p.id, p.name]));
  const owner = event.ownerId;
  const allParticipants = s.participants.filter((p) => p.eventId === eventId);
  const expensesAll = s.expenses.filter((x) => x.eventId === eventId);
  const splits = s.splits.filter((x) => x.eventId === eventId);

  const participantRows = allParticipants.map<ParticipantRow>((participant) => {
    const exp = expected(participant);
    return {
      participant,
      expectedBalanceCents: exp,
      diverges:
        exp !== null &&
        participant.balanceCents !== null &&
        exp !== participant.balanceCents,
    };
  });
  // Fonte incompleta: sem soma parcial, sem "não confere" fabricado e sem sugestão de acerto.
  const complete = indicatorsKnown(s, "participants", "expenses", "splits");
  const sum = (values: (number | null)[]) =>
    complete ? sumKnown(values) : null;
  const balanceSumCents = sum(allParticipants.map((p) => p.balanceCents));
  const reconciles = balanceSumCents === 0;

  const expenseRows = expensesAll.map<ExpenseRow>((expense) => {
    const mine = splits.filter((x) => x.expenseId === expense.id);
    const splitTotalCents = sum(mine.map((x) => x.shareCents));
    return {
      expense,
      payerName: (expense.payerId && names.get(expense.payerId)) || null,
      splitTotalCents,
      splitMismatch:
        mine.length > 0 &&
        splitTotalCents !== null &&
        expense.amountCents !== null &&
        splitTotalCents !== expense.amountCents,
      ownerShareCents: owner
        ? (mine.find((x) => x.personId === owner)?.shareCents ?? null)
        : null,
      split: mine.map((x) => ({
        personId: x.personId,
        name: (x.personId && names.get(x.personId)) || null,
        mode: x.mode,
        shareCents: x.shareCents,
      })),
    };
  });

  const byCategory = new Map<string | null, ExpenseView[]>();
  for (const x of expensesAll)
    byCategory.set(x.category, [...(byCategory.get(x.category) ?? []), x]);
  const categories = [...byCategory.entries()]
    .map<CategoryRow>(([category, xs]) => ({
      category,
      totalCents: sum(xs.map((x) => x.amountCents)), // refunds are negative and reduce the total
      count: xs.length,
    }))
    .sort((a, b) => (b.totalCents ?? 0) - (a.totalCents ?? 0));

  const byPayer = new Map<string, ExpenseView[]>();
  for (const x of expensesAll) {
    if (x.payerId)
      byPayer.set(x.payerId, [...(byPayer.get(x.payerId) ?? []), x]);
  }

  const open = !CLOSED.has(event.status ?? "");
  const ids = allParticipants.map((p) => ({
    id: p.personId,
    balanceCents: p.balanceCents,
  }));
  const canSuggest =
    open &&
    complete &&
    indicatorsKnown(s, "settlements") &&
    reconciles &&
    ids.every(
      (p): p is { id: string; balanceCents: number } =>
        p.id !== null && p.balanceCents !== null,
    );
  let suggestionsAll: SuggestedSettlement[] = [];
  if (canSuggest) {
    try {
      suggestionsAll = suggestSettlements(
        ids as { id: string; balanceCents: number }[],
      );
    } catch {
      suggestionsAll = []; // invalid participant data (e.g. duplicate IDs): no suggestion, data shown as is
    }
  }
  const involves = (a: string | null, b: string | null) =>
    !!owner && (a === owner || b === owner);
  const formalizedAll = s.settlements.filter(
    (x) => x.eventId === eventId && x.status !== "suggested",
  );

  const mineOnly = scope === "mine";
  return {
    event,
    ownerName: owner ? (names.get(owner) ?? null) : null,
    participants: mineOnly
      ? participantRows.filter((r) => r.participant.personId === owner)
      : participantRows,
    expenses: expenseRows,
    categories,
    payers: [...byPayer.entries()].map(([personId, xs]) => ({
      personId,
      name: names.get(personId) ?? null,
      advancedCents: sum(xs.map((x) => x.amountCents)),
    })),
    costCents: eventCostCents(s, eventId),
    ownerShareCents:
      allParticipants.find((p) => owner !== null && p.personId === owner)
        ?.shareCents ?? null,
    participantTotal: allParticipants.length,
    participantsProven: !s.availability?.incomplete?.includes("participants"),
    settlementsProven: !s.availability?.incomplete?.includes("settlements"),
    suggestionsKnown: !open || (complete && indicatorsKnown(s, "settlements")),
    scope,
    complete,
    balanceSumCents,
    partial: moduleCoverage(s, "events") !== "available",
    reconciles,
    suggestions: mineOnly
      ? suggestionsAll.filter((x) => involves(x.debtorId, x.creditorId))
      : suggestionsAll,
    formalized: mineOnly
      ? formalizedAll.filter((x) => involves(x.debtorId, x.creditorId))
      : formalizedAll,
    names,
  };
}
