import {
  indicatorCoverage,
  moduleAvailable,
  type SheetKey,
} from "../../../domain/availability";
import { sumKnown } from "../../../shared/lib/snapshot-view";
import type {
  PersonView,
  SnapshotView,
} from "../../../shared/lib/snapshot-view";
import { normalizeText } from "../../../shared/lib/normalize-text";
import {
  buildReceivables,
  type DebtRow,
} from "../../receivables/lib/receivables-model";
import {
  buildPayables,
  type PayableRow,
} from "../../payables/lib/payables-model";

/**
 * known: every balance of the side is proven (zero is a real zero). unknown: at least one balance is
 * null, so the sum is unknown (never zero). unavailable: the source tables of that side are not valid.
 */
export type SideState = "known" | "unknown" | "unavailable";
export type Direction = "receive" | "pay" | "even";

export interface Side {
  state: SideState;
  cents: number | null;
  /** Obligations attributed to the person by canonical ID. */
  count: number;
}

export interface PersonRow {
  person: PersonView;
  /** Another person has the same (projected) name: rows stay separate, keyed by ID. */
  duplicateName: boolean;
  debts: DebtRow[];
  payables: PayableRow[];
  receivable: Side;
  payable: Side;
  /** Informative only: receivable - payable, when both sides are proven. Never offsets anything. */
  netCents: number | null;
  direction: Direction | null;
}

export interface PeopleModel {
  rows: PersonRow[];
  allCount: number;
  receivablesAvailable: boolean;
  payablesAvailable: boolean;
  /** Obligations whose person link is missing or absent from the registry: outside every position. */
  unlinked: { receivables: number; payables: number };
}

const side = (
  available: boolean,
  indeterminate: boolean,
  balances: readonly (number | null)[],
): Side => {
  if (!available) return { state: "unavailable", cents: null, count: 0 };
  // Excluded records (or sources feeding the calculated balances) make any sum incomplete.
  const cents = indeterminate ? null : sumKnown(balances);
  return {
    state: cents === null ? "unknown" : "known",
    cents,
    count: balances.length,
  };
};

/**
 * Bilateral position per person, reconciled by canonical ID over the same population as the
 * Receivables and Payables models (individual debts and payables only: groups, provisional event
 * amounts and superseded plans never add up). A side whose source tables are invalid degrades to
 * "unavailable" without hiding the other one. Names are never used to match records.
 */
export function buildPeople(s: SnapshotView, today: string): PeopleModel {
  const receivablesAvailable = moduleAvailable(s, "receivables");
  const payablesAvailable = moduleAvailable(s, "payables");
  const indeterminate = (key: SheetKey) =>
    indicatorCoverage(s, key) !== "available";
  const debtsIndeterminate = indeterminate("debts");
  const payablesIndeterminate = indeterminate("payables");
  const debtsBy = new Map<string, DebtRow[]>();
  const payablesBy = new Map<string, PayableRow[]>();
  if (receivablesAvailable)
    for (const r of buildReceivables(s).rows)
      if (r.debt.personId)
        debtsBy.set(r.debt.personId, [
          ...(debtsBy.get(r.debt.personId) ?? []),
          r,
        ]);
  if (payablesAvailable)
    for (const r of buildPayables(s, today).rows)
      if (r.payable.creditorId)
        payablesBy.set(r.payable.creditorId, [
          ...(payablesBy.get(r.payable.creditorId) ?? []),
          r,
        ]);

  const known = new Set(s.people.map((p) => p.id));
  const nameCount = new Map<string, number>();
  for (const p of s.people) {
    const key = normalizeText(p.name ?? "");
    if (key) nameCount.set(key, (nameCount.get(key) ?? 0) + 1);
  }

  const rows = s.people.map<PersonRow>((person) => {
    const debts = debtsBy.get(person.id) ?? [];
    const payables = payablesBy.get(person.id) ?? [];
    const receivable = side(
      receivablesAvailable,
      debtsIndeterminate,
      debts.map((d) => d.debt.balanceCents),
    );
    const payable = side(
      payablesAvailable,
      payablesIndeterminate,
      payables.map((p) => p.payable.balanceCents),
    );
    const netCents =
      receivable.cents === null || payable.cents === null
        ? null
        : receivable.cents - payable.cents;
    return {
      person,
      duplicateName: (nameCount.get(normalizeText(person.name ?? "")) ?? 0) > 1,
      debts,
      payables,
      receivable,
      payable,
      netCents,
      direction:
        netCents === null
          ? null
          : netCents > 0
            ? "receive"
            : netCents < 0
              ? "pay"
              : "even",
    };
  });

  const unlinked = (id: string | null) => !id || !known.has(id);
  return {
    rows,
    allCount: rows.length,
    receivablesAvailable,
    payablesAvailable,
    unlinked: {
      receivables: receivablesAvailable
        ? s.debts.filter((d) => unlinked(d.personId)).length
        : 0,
      payables: payablesAvailable
        ? s.payables.filter((p) => unlinked(p.creditorId)).length
        : 0,
    },
  };
}
