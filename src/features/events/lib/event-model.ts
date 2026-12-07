import type {
  EventView,
  ExpenseView,
  ParticipantView,
  SettlementView,
  SnapshotView,
} from "../../../shared/lib/snapshot-view";
import {
  suggestSettlements,
  type SuggestedSettlement,
} from "./suggest-settlements";

export type EventScope = "all" | "mine";

export interface ParticipantRow {
  participant: ParticipantView;
  /** advanced - share + transferred - received; a mismatch is shown, never corrected. */
  expectedBalanceCents: number;
  diverges: boolean;
}

export interface ExpenseRow {
  expense: ExpenseView;
  payerName: string;
  splitTotalCents: number;
  splitMismatch: boolean;
  ownerShareCents: number | null;
}

export interface CategoryRow {
  category: string | null;
  totalCents: number;
  count: number;
}

export interface EventDetail {
  event: EventView;
  ownerName: string | null;
  participants: ParticipantRow[];
  expenses: ExpenseRow[];
  categories: CategoryRow[];
  payers: { personId: string; name: string; advancedCents: number }[];
  costCents: number;
  balanceSumCents: number;
  reconciles: boolean;
  /** Provisional: computed from remaining balances, never persisted or treated as a debt. */
  suggestions: SuggestedSettlement[];
  /** Definitive or partial records from the settlements collection. */
  formalized: SettlementView[];
  names: Map<string, string>;
}

const CLOSED = new Set(["settled", "cancelled"]);

export function eventsOf(s: SnapshotView): EventView[] {
  return [...s.events].sort((a, b) =>
    (b.startDate ?? "").localeCompare(a.startDate ?? ""),
  );
}

export function buildEventDetail(
  s: SnapshotView,
  eventId: string,
  scope: EventScope = "all",
): EventDetail | null {
  const event = s.events.find((e) => e.id === eventId);
  if (!event) return null;
  const names = new Map(s.people.map((p) => [p.id, p.name]));
  const owner = event.ownerId;
  const allParticipants = s.participants.filter((p) => p.eventId === eventId);
  const expensesAll = s.expenses.filter((x) => x.eventId === eventId);
  const splits = s.splits.filter((x) => x.eventId === eventId);

  const participantRows = allParticipants.map<ParticipantRow>((participant) => {
    const expected =
      participant.advancedCents -
      participant.shareCents +
      participant.transferredCents -
      participant.receivedCents;
    return {
      participant,
      expectedBalanceCents: expected,
      diverges: expected !== participant.balanceCents,
    };
  });
  const balanceSumCents = allParticipants.reduce(
    (a, p) => a + p.balanceCents,
    0,
  );
  const reconciles = balanceSumCents === 0;

  const expenseRows = expensesAll.map<ExpenseRow>((expense) => {
    const mine = splits.filter((x) => x.expenseId === expense.id);
    const splitTotalCents = mine.reduce((a, x) => a + x.shareCents, 0);
    return {
      expense,
      payerName: names.get(expense.payerId) ?? expense.payerId,
      splitTotalCents,
      splitMismatch: mine.length > 0 && splitTotalCents !== expense.amountCents,
      ownerShareCents: owner
        ? (mine.find((x) => x.personId === owner)?.shareCents ?? 0)
        : null,
    };
  });

  const catMap = new Map<string | null, CategoryRow>();
  for (const x of expensesAll) {
    const row = catMap.get(x.category) ?? {
      category: x.category,
      totalCents: 0,
      count: 0,
    };
    row.totalCents += x.amountCents; // refunds are negative and reduce the category
    row.count += 1;
    catMap.set(x.category, row);
  }

  const payerMap = new Map<string, number>();
  for (const x of expensesAll)
    payerMap.set(x.payerId, (payerMap.get(x.payerId) ?? 0) + x.amountCents);

  const open = !CLOSED.has(event.status);
  const suggestionsAll =
    open && reconciles
      ? suggestSettlements(
          allParticipants.map((p) => ({
            id: p.personId,
            balanceCents: p.balanceCents,
          })),
        )
      : [];
  const involves = (a: string, b: string) =>
    !!owner && (a === owner || b === owner);
  const formalizedAll = s.settlements.filter(
    (x) => x.eventId === eventId && x.status !== "suggested",
  );

  const mineOnly = scope === "mine";
  return {
    event,
    ownerName: owner ? (names.get(owner) ?? owner) : null,
    participants: mineOnly
      ? participantRows.filter((r) => r.participant.personId === owner)
      : participantRows,
    expenses: expenseRows,
    categories: [...catMap.values()].sort(
      (a, b) => b.totalCents - a.totalCents,
    ),
    payers: [...payerMap.entries()].map(([personId, advancedCents]) => ({
      personId,
      name: names.get(personId) ?? personId,
      advancedCents,
    })),
    costCents: expensesAll.reduce((a, x) => a + x.amountCents, 0),
    balanceSumCents,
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
