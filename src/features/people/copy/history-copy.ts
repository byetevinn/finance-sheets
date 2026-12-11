import {
  indicatorCoverage,
  moduleAvailable,
  moduleCoverage,
} from "../../../domain/availability";
import { planStateOf } from "../../../domain/plan-state";
import { monthOf } from "../../../shared/lib/due-kind";
import type { Iso, SnapshotView } from "../../../shared/lib/snapshot-view";
import { buildPayables } from "../../payables/lib/payables-model";
import { planProgress } from "../../receivables/copy/plan-progress";
import { buildReceivables } from "../../receivables/lib/receivables-model";

/** Inclusive competence-month window, or the whole history. */
export type HistoryPeriod =
  { kind: "all" } | { kind: "range"; from: string; to: string };
export type HistoryDirection = "received" | "paid";
/** How a movement is placed in time: never invented. */
export type Basis = "date" | "competence" | "none";

export interface HistoryMovement {
  key: string;
  direction: HistoryDirection;
  obligationId: string;
  description: string | null;
  date: Iso;
  /** yyyy-mm competence informed by the sheet; the only placement when there is no real date. */
  referenceMonth: string | null;
  basis: Basis;
  amountCents: number;
}

export interface AgreementNote {
  id: string;
  version: number | null;
  modality: string | null;
  status: string | null;
  startDate: Iso;
  installmentCount: number | null;
}

export interface HistoryObligation {
  id: string;
  direction: HistoryDirection;
  description: string | null;
  originalCents: number | null;
  adjustmentCents: number | null;
  /** Total received/paid so far (current position, not the period). */
  settledCents: number | null;
  /** Current balance: a position at `today`, never part of the period history. */
  balanceCents: number | null;
  settled: boolean;
  agreements: AgreementNote[];
  /** Plan versions replaced by a newer one (superseded), counted from the plan rows. */
  supersededVersions: number;
  /** Proven progress of the active plan (counts from each installment); null when not provable. */
  plan: { total: number; paid: number; partial: number } | null;
  records: { id: string; date: Iso; kind: string | null }[];
}

/**
 * Agreement or history record of the person's own obligations or groups, placed by its effective
 * date only (never by competence, never inferred). Listed once by record ID; carries no amount,
 * so it can never be added to a total.
 */
export interface HistoryEvent {
  key: string;
  kind: "agreement" | "record";
  date: Iso;
  /** Obligation description, group name, or null. */
  title: string | null;
  scope: "obligation" | "group";
  version: number | null;
  modality: string | null;
  status: string | null;
  installmentCount: number | null;
  recordKind: string | null;
}

export type HistoryWarning = "side" | "unknown" | "divergent" | "records";

export interface HistoryCopy {
  personId: string;
  personName: string | null;
  period: HistoryPeriod;
  obligations: HistoryObligation[];
  /** In the period (all of them for the whole history), oldest first. */
  movements: HistoryMovement[];
  /** Agreements/records in the period by effective date (all of them for the whole history). */
  events: HistoryEvent[];
  /** Movements and events with no usable date: counted, never placed in a range. */
  undatedOutside: number;
  /** Sum of the period movements per direction; null while anything is unproven. */
  receivedCents: number | null;
  paidCents: number | null;
  settledCount: number;
  warnings: HistoryWarning[];
  copyable: boolean;
}

const planOf = (s: SnapshotView, debtId: string) => {
  const p = planProgress(s, debtId);
  return p ? { total: p.total, paid: p.paid, partial: p.partial } : null;
};

const place = (date: Iso, ref: string | null) => {
  const month = monthOf(date) ?? ref;
  return {
    month,
    basis: (date ? "date" : ref ? "competence" : "none") as Basis,
  };
};

/**
 * Each side needs every module its own builder requires (receivables also needs the history
 * sheet, which "copy" does not), so a missing source degrades that side instead of throwing.
 */
const sideOk = (s: SnapshotView, rec: boolean) =>
  rec
    ? moduleAvailable(s, "copy") &&
      moduleAvailable(s, "receivables") &&
      moduleCoverage(s, "copy") === "available" &&
      indicatorCoverage(s, "debts") === "available"
    : moduleAvailable(s, "payables") &&
      moduleCoverage(s, "payables") === "available" &&
      indicatorCoverage(s, "payables") === "available";

/** Months that carry any placed movement, for the custom-period pickers. */
export function historyMonths(s: SnapshotView, personId: string): string[] {
  const set = new Set<string>();
  const debts = new Set(
    s.debts.filter((d) => d.personId === personId).map((d) => d.id),
  );
  const pays = new Set(
    s.payables.filter((p) => p.creditorId === personId).map((p) => p.id),
  );
  for (const r of s.receipts)
    if (r.debtId && debts.has(r.debtId)) {
      const m = place(r.date, r.referenceMonth).month;
      if (m) set.add(m);
    }
  for (const x of s.payments)
    if (x.payableId && pays.has(x.payableId)) {
      const m = place(x.date, x.referenceMonth).month;
      if (m) set.add(m);
    }
  return [...set].sort();
}

/**
 * Individual financial history of one person from the Receivables/Payables rows already built
 * (canonical ID, centavos). Movements are placed by real date, else by informed competence, else
 * left undated (never given a date). Current balances stay a separate position from the period.
 * Anything unproven (unavailable/incomplete source, unknown amount, movements that do not add up
 * to the registered total, incomplete history records) raises a warning and blocks the copy.
 */
export function buildHistoryCopy(
  s: SnapshotView,
  personId: string,
  period: HistoryPeriod,
  today: string,
): HistoryCopy {
  const warnings = new Set<HistoryWarning>();
  const recOk = sideOk(s, true);
  const payOk = sideOk(s, false);
  if (!recOk || !payOk) warnings.add("side");
  if (indicatorCoverage(s, "history") !== "available") warnings.add("records");
  const obligations: HistoryObligation[] = [];
  const all: HistoryMovement[] = [];
  const facts = new Map<string, HistoryEvent>();
  const blankEvent = {
    scope: "obligation" as const,
    version: null,
    modality: null,
    status: null,
    installmentCount: null,
    recordKind: null,
  };
  const inRange = (m: string | null) =>
    period.kind === "all" || (m !== null && m >= period.from && m <= period.to);

  if (recOk)
    for (const r of buildReceivables(s).rows.filter(
      (x) => x.debt.personId === personId,
    )) {
      const d = r.debt;
      if (r.uncertain) warnings.add("unknown");
      let sum: number | null = 0;
      for (const x of r.receipts) {
        if (x.amountCents === null) {
          sum = null;
          warnings.add("unknown");
          continue;
        }
        if (sum !== null) sum += x.amountCents;
        all.push({
          key: `r:${x.id}`,
          direction: "received",
          obligationId: d.id,
          description: d.description,
          date: x.date,
          referenceMonth: x.referenceMonth,
          basis: place(x.date, x.referenceMonth).basis,
          amountCents: x.amountCents,
        });
      }
      if (d.receivedCents !== null && sum !== null && sum !== d.receivedCents)
        warnings.add("divergent");
      // original + adjustments - received must equal the registered balance (never recomputed).
      if (r.diverges) warnings.add("divergent");
      const proven = planOf(s, d.id);
      if (proven && proven.paid === proven.total && (d.balanceCents ?? 0) > 0)
        warnings.add("divergent");
      if (d.balanceCents === null || d.receivedCents === null)
        warnings.add("unknown");
      for (const a of r.agreements)
        facts.set(`a:${a.id}`, {
          ...blankEvent,
          key: `a:${a.id}`,
          kind: "agreement",
          date: a.startDate,
          title: d.description,
          version: a.version,
          modality: a.modality,
          status: a.status,
          installmentCount: a.installmentCount,
        });
      for (const h of r.history)
        facts.set(`h:${h.id}`, {
          ...blankEvent,
          key: `h:${h.id}`,
          kind: "record",
          date: h.effectiveDate,
          title: d.description,
          recordKind: h.kind,
        });
      const plans = new Set(
        r.installments
          .filter((i) => planStateOf(i) === "inactive")
          .map((i) => i.version),
      );
      obligations.push({
        id: d.id,
        direction: "received",
        description: d.description,
        originalCents: d.originalCents,
        adjustmentCents: d.adjustmentCents,
        settledCents: d.receivedCents,
        balanceCents: d.balanceCents,
        settled: d.balanceCents === 0,
        agreements: r.agreements.map((a) => ({
          id: a.id,
          version: a.version,
          modality: a.modality,
          status: a.status,
          startDate: a.startDate,
          installmentCount: a.installmentCount,
        })),
        supersededVersions: plans.size,
        plan: proven,
        records: r.history.map((h) => ({
          id: h.id,
          date: h.effectiveDate,
          kind: h.kind,
        })),
      });
    }
  if (payOk)
    for (const r of buildPayables(s, today).rows.filter(
      (x) => x.payable.creditorId === personId,
    )) {
      const p = r.payable;
      if (r.uncertain) warnings.add("unknown");
      let sum: number | null = 0;
      for (const x of r.payments) {
        if (x.amountCents === null) {
          sum = null;
          warnings.add("unknown");
          continue;
        }
        if (sum !== null) sum += x.amountCents;
        all.push({
          key: `p:${x.id}`,
          direction: "paid",
          obligationId: p.id,
          description: p.description,
          date: x.date,
          referenceMonth: x.referenceMonth,
          basis: place(x.date, x.referenceMonth).basis,
          amountCents: x.amountCents,
        });
      }
      if (p.paidCents !== null && sum !== null && sum !== p.paidCents)
        warnings.add("divergent");
      if (r.diverges) warnings.add("divergent");
      if (p.balanceCents === null || p.paidCents === null)
        warnings.add("unknown");
      obligations.push({
        id: p.id,
        direction: "paid",
        description: p.description,
        originalCents: p.originalCents,
        adjustmentCents: p.adjustmentCents,
        settledCents: p.paidCents,
        balanceCents: p.balanceCents,
        settled: p.balanceCents === 0,
        agreements: [],
        supersededVersions: 0,
        plan: null,
        records: [],
      });
    }

  if (recOk) {
    const groups = new Map(
      s.debtGroups.filter((g) => g.personId === personId).map((g) => [g.id, g]),
    );
    for (const a of s.agreements)
      if (a.scope === "Grupo" && a.obligationId && groups.has(a.obligationId))
        facts.set(`a:${a.id}`, {
          ...blankEvent,
          key: `a:${a.id}`,
          kind: "agreement",
          date: a.startDate,
          title: groups.get(a.obligationId)?.name ?? null,
          scope: "group",
          version: a.version,
          modality: a.modality,
          status: a.status,
          installmentCount: a.installmentCount,
        });
    for (const h of s.history)
      if (h.groupId && groups.has(h.groupId))
        facts.set(`h:${h.id}`, {
          ...blankEvent,
          key: `h:${h.id}`,
          kind: "record",
          date: h.effectiveDate,
          title: groups.get(h.groupId)?.name ?? null,
          scope: "group",
          recordKind: h.kind,
        });
  }
  const events = [...facts.values()]
    .filter((e) => period.kind === "all" || inRange(monthOf(e.date)))
    .sort(
      (a, b) =>
        (a.date ?? "9999").localeCompare(b.date ?? "9999") ||
        a.key.localeCompare(b.key),
    );
  const movements = all
    .filter((m) => inRange(place(m.date, m.referenceMonth).month))
    .sort(
      (a, b) =>
        (a.date ?? a.referenceMonth ?? "9999").localeCompare(
          b.date ?? b.referenceMonth ?? "9999",
        ) || a.key.localeCompare(b.key),
    );
  // Receivable and payable IDs live in different tables and may coincide: key by direction + ID.
  const inPeriod = new Set(
    movements.map((m) => `${m.direction}:${m.obligationId}`),
  );
  const listed = obligations
    .filter(
      (o) => period.kind === "all" || inPeriod.has(`${o.direction}:${o.id}`),
    )
    .sort(
      (a, b) =>
        (a.description ?? "").localeCompare(b.description ?? "") ||
        a.id.localeCompare(b.id),
    );
  const total = (dir: HistoryDirection) =>
    movements
      .filter((m) => m.direction === dir)
      .reduce((t, m) => t + m.amountCents, 0);
  const blocked = warnings.size > 0;
  return {
    personId,
    personName: s.people.find((p) => p.id === personId)?.name ?? null,
    period,
    obligations: listed,
    movements,
    events,
    undatedOutside:
      period.kind === "all"
        ? 0
        : all.filter((m) => m.basis === "none").length +
          [...facts.values()].filter((e) => !monthOf(e.date)).length,
    receivedCents: blocked ? null : total("received"),
    paidCents: blocked ? null : total("paid"),
    settledCount: listed.filter((o) => o.settled).length,
    warnings: [...warnings],
    copyable:
      !blocked &&
      (listed.length > 0 || movements.length > 0 || events.length > 0),
  };
}
